import { transaction } from '@/lib/db/query'
import {
  createVoucher,
  getVoucherById,
  getNextVoucherNo,
  getLastRunningBalanceForFirmTx,
  updateVoucher,
  recalculateRunningBalancesForFirm,
} from '@/lib/db/vouchers.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
import { CreateVoucherInput, UpdateVoucherFullInput, UpdateVoucherRestrictedInput } from '@/lib/validators/vouchers.schema'
import { Voucher } from '@/types'

const EDIT_WINDOW_MS = 6 * 60 * 60 * 1000 // 6 hours

export function isWithinEditWindow(createdAt: Date): boolean {
  return Date.now() - new Date(createdAt).getTime() < EDIT_WINDOW_MS
}

export async function createVoucherWithBalance(
  input: CreateVoucherInput,
  createdBy: string
): Promise<Voucher> {
  return transaction(async (client) => {
    // Lock the firm row to prevent concurrent balance writes
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])

    const financialYear = getCurrentFinancialYear()
    const voucherNo = await getNextVoucherNo(input.firm_id, financialYear, client)

    // Running balance is per firm — get the last entry's balance
    const lastBalance = await getLastRunningBalanceForFirmTx(input.firm_id, client)

    // Credit = money IN (balance increases); Debit = money OUT (balance decreases)
    const newBalance = input.entry_type === 'credit'
      ? lastBalance + input.amount_paise
      : lastBalance - input.amount_paise

    const voucher = await createVoucher(
      {
        firm_id: input.firm_id,
        party_id: input.party_id ?? null,
        voucher_no: voucherNo,
        financial_year: financialYear,
        date: new Date(input.date) as unknown as Date,
        type: input.type,
        entry_type: input.entry_type,
        amount_paise: input.amount_paise,
        running_balance_paise: newBalance,
        narration: input.narration ?? null,
        is_deleted: false,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    // Turnover is tracked via bills only — no update here

    await logAudit(
      {
        entity_name: 'vouchers',
        entity_id: voucher.id,
        action: 'create',
        new_value: voucher as unknown as Record<string, unknown>,
        user_id: createdBy,
      },
      client
    )

    return voucher
  })
}

export async function updateVoucherInWindow(
  id: string,
  input: UpdateVoucherFullInput | UpdateVoucherRestrictedInput,
  updatedBy: string
): Promise<{ voucher: Voucher; wasRestricted: boolean }> {
  const existing = await getVoucherById(id)
  if (!existing) throw new Error(`Voucher ${id} not found`)

  const withinWindow = isWithinEditWindow(existing.created_at)

  return transaction(async (client) => {
    // Lock firm to serialize balance recalculation against concurrent create/edit/delete
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [existing.firm_id])

    let updated: Voucher | null
    if (withinWindow) {
      const fullInput = input as UpdateVoucherFullInput
      updated = await updateVoucher(id, {
        date: new Date(fullInput.date) as unknown as Date,
        type: fullInput.type,
        entry_type: fullInput.entry_type,
        amount_paise: fullInput.amount_paise,
        narration: fullInput.narration,
        party_id: fullInput.party_id,
      }, updatedBy, client)
    } else {
      const restrictedInput = input as UpdateVoucherRestrictedInput
      updated = await updateVoucher(id, {
        date: new Date(restrictedInput.date) as unknown as Date,
        narration: restrictedInput.narration,
      }, updatedBy, client)
    }

    if (!updated) throw new Error('Update failed')

    // Amount, entry_type, or date may have changed (date changes can reorder the
    // ledger) — a full recompute is the only way to keep every balance correct.
    await recalculateRunningBalancesForFirm(existing.firm_id, client)
    updated = await getVoucherById(id, client)
    if (!updated) throw new Error('Voucher disappeared after recalculation')

    await logAudit(
      {
        entity_name: 'vouchers',
        entity_id: id,
        action: 'update',
        old_value: existing as unknown as Record<string, unknown>,
        new_value: updated as unknown as Record<string, unknown>,
        user_id: updatedBy,
      },
      client
    )

    return { voucher: updated, wasRestricted: !withinWindow }
  })
}

export async function softDeleteAndRecalculate(
  id: string,
  deletedBy: string
): Promise<void> {
  return transaction(async (client) => {
    // Lock firm to serialize balance updates
    const voucherRes = await client.query<Voucher>(
      'SELECT * FROM vouchers WHERE id = $1 AND is_deleted = false FOR UPDATE',
      [id]
    )
    const voucher = voucherRes.rows[0]
    if (!voucher) throw new Error('Voucher not found or already deleted')

    await client.query(
      'SELECT id FROM firms WHERE id = $1 FOR UPDATE',
      [voucher.firm_id]
    )

    // Soft delete
    await client.query(
      `UPDATE vouchers SET is_deleted = true, updated_by = $1, updated_at = NOW() WHERE id = $2`,
      [deletedBy, id]
    )

    await recalculateRunningBalancesForFirm(voucher.firm_id, client)

    await logAudit(
      {
        entity_name: 'vouchers',
        entity_id: id,
        action: 'delete',
        old_value: voucher as unknown as Record<string, unknown>,
        user_id: deletedBy,
      },
      client
    )
  })
}
