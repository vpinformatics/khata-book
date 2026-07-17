import { transaction } from '@/lib/db/query'
import { createVoucher, getNextVoucherNo, getVouchersByParty } from '@/lib/db/vouchers.repo'
import { updateFirmTurnover } from '@/lib/db/firms.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { resolveTargetFirm, getCurrentFinancialYear } from './firms.service'
import { CreateVoucherInput } from '@/lib/validators/vouchers.schema'
import { Voucher } from '@/types'

export async function createVoucherWithBalance(
  input: CreateVoucherInput,
  createdBy: string
): Promise<Voucher> {
  return transaction(async (client) => {
    // Lock the firm row to prevent concurrent balance updates
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])

    const financialYear = getCurrentFinancialYear()
    const voucherNo = await getNextVoucherNo(input.firm_id, financialYear, client)

    // Calculate running balance from last voucher for this party
    let runningBalancePaise = 0
    if (input.party_id) {
      const prior = await getVouchersByParty(input.party_id)
      if (prior.length > 0) {
        runningBalancePaise = prior[prior.length - 1].running_balance_paise
      }
    }

    if (input.entry_type === 'debit') {
      runningBalancePaise += input.amount_paise
    } else {
      runningBalancePaise -= input.amount_paise
    }

    const voucher = await createVoucher(
      {
        firm_id: input.firm_id,
        party_id: input.party_id ?? null,
        voucher_no: voucherNo,
        financial_year: financialYear,
        date: input.date,
        type: input.type,
        entry_type: input.entry_type,
        amount_paise: input.amount_paise,
        running_balance_paise: runningBalancePaise,
        narration: input.narration ?? null,
        is_deleted: false,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    // Update firm turnover for debit (sales/income) entries
    if (input.entry_type === 'debit') {
      await updateFirmTurnover(input.firm_id, input.amount_paise, client)
    }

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
