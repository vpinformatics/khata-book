import { transaction } from '@/lib/db/query'
import { insertJobAdvance } from '@/lib/db/job-advances.repo'
import { createVoucher, getLastRunningBalanceForFirmTx, getNextVoucherNo } from '@/lib/db/vouchers.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
import { CreateJobAdvanceInput } from '@/lib/validators/jobs.schema'
import { JobAdvance } from '@/types'

export async function createJobAdvance(
  input: CreateJobAdvanceInput,
  createdBy: string
): Promise<JobAdvance> {
  return transaction(async (client) => {
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])

    const financialYear = getCurrentFinancialYear()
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
        narration: 'Advance received for job',
        is_deleted: false,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    const advance = await insertJobAdvance(
      {
        job_id: input.job_id,
        amount_paise: input.amount_paise,
        date: new Date(input.date) as unknown as Date,
        voucher_id: voucher.id,
        transaction_mode: input.transaction_mode ?? null,
        transaction_details: input.transaction_details ?? null,
        comments: input.comments ?? null,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    await logAudit(
      {
        entity_name: 'job_advances',
        entity_id: advance.id,
        action: 'create',
        new_value: advance as unknown as Record<string, unknown>,
        user_id: createdBy,
      },
      client
    )

    return advance
  })
}
