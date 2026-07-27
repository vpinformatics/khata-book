import { transaction } from '@/lib/db/query'
import { getNextJobBillNo, insertJobBill, getJobBillById, softDeleteJobBill } from '@/lib/db/job-bills.repo'
import { attachItemsToBill, unlinkItemsFromBill } from '@/lib/db/job-items.repo'
import { markJobBilled, revertJobBilledStatus } from '@/lib/db/jobs.repo'
import { createVoucher, getLastRunningBalanceForFirmTx, getNextVoucherNo, recalculateRunningBalancesForFirm } from '@/lib/db/vouchers.repo'
import { updateFirmTurnover, resetFirmTurnoverIfStale } from '@/lib/db/firms.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
import { CreateJobBillInput } from '@/lib/validators/jobs.schema'
import { JobBill } from '@/types'

export async function createJobBill(
  input: CreateJobBillInput,
  createdBy: string
): Promise<JobBill> {
  return transaction(async (client) => {
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])

    const financialYear = getCurrentFinancialYear()

    // Credit voucher — money in from the customer
    const lastBalance = await getLastRunningBalanceForFirmTx(input.firm_id, client)
    const voucherNo = await getNextVoucherNo(input.firm_id, financialYear, client)
    const voucher = await createVoucher(
      {
        firm_id: input.firm_id,
        party_id: input.party_id,
        voucher_no: voucherNo,
        financial_year: financialYear,
        date: new Date(input.date) as unknown as Date,
        type: 'cash',
        entry_type: 'credit',
        amount_paise: input.amount_paise,
        running_balance_paise: lastBalance + input.amount_paise,
        narration: `Job bill ${input.bill_type === 'gst' ? 'INV' : 'INVC'} for job`,
        is_deleted: false,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    const billNo = await getNextJobBillNo(input.firm_id, financialYear, input.bill_type, client)

    const bill = await insertJobBill(
      {
        job_id: input.job_id,
        firm_id: input.firm_id,
        bill_type: input.bill_type,
        bill_no: billNo,
        financial_year: financialYear,
        date: new Date(input.date) as unknown as Date,
        amount_paise: input.amount_paise,
        voucher_id: voucher.id,
        notes: input.notes ?? null,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    if (input.selectedItemIds.length > 0) {
      await attachItemsToBill(input.selectedItemIds, bill.id, client)
    }

    await markJobBilled(input.job_id, client)

    // Turnover = gross sales, tax-inclusive — every job bill counts at full value
    // toward the firm's ₹20L threshold (see CLAUDE.md Resolved Decisions)
    await resetFirmTurnoverIfStale(input.firm_id, financialYear, client)
    await updateFirmTurnover(input.firm_id, input.amount_paise, client)

    await logAudit(
      {
        entity_name: 'job_bills',
        entity_id: bill.id,
        action: 'create',
        new_value: bill as unknown as Record<string, unknown>,
        user_id: createdBy,
      },
      client
    )

    return bill
  })
}

// Reverses everything createJobBill did: unbills its items, soft-deletes the
// linked credit voucher (recalculating the day book), and rolls back the
// firm's turnover — so a mis-issued bill leaves no residue in balances or
// turnover tracking. Job status drops back to 'in_progress' for reassessment.
export async function deleteJobBillWithReversal(
  billId: string,
  jobId: string,
  deletedBy: string
): Promise<void> {
  return transaction(async (client) => {
    const bill = await getJobBillById(billId, client)
    if (!bill) throw new Error('Bill not found or already deleted')

    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [bill.firm_id])

    await softDeleteJobBill(billId, deletedBy, client)
    await unlinkItemsFromBill(billId, client)
    await revertJobBilledStatus(jobId, client)

    await client.query(
      `UPDATE vouchers SET is_deleted = true, updated_by = $1, updated_at = NOW() WHERE id = $2`,
      [deletedBy, bill.voucher_id]
    )
    await recalculateRunningBalancesForFirm(bill.firm_id, client)

    const financialYear = getCurrentFinancialYear()
    await resetFirmTurnoverIfStale(bill.firm_id, financialYear, client)
    await updateFirmTurnover(bill.firm_id, -bill.amount_paise, client)

    await logAudit(
      {
        entity_name: 'job_bills',
        entity_id: billId,
        action: 'delete',
        old_value: bill as unknown as Record<string, unknown>,
        user_id: deletedBy,
      },
      client
    )
  })
}
