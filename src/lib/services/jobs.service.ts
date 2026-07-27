import { transaction } from '@/lib/db/query'
import { createJob as insertJob, getNextJobNo } from '@/lib/db/jobs.repo'
import { createJobItem, getJobTotals } from '@/lib/db/job-items.repo'
import { getBilledTotalForJob } from '@/lib/db/job-bills.repo'
import { getAdvanceTotalForJob } from '@/lib/db/job-advances.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { findOrCreateUnit } from '@/lib/services/job-units.service'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'
import { CreateJobInput, CreateJobItemInput } from '@/lib/validators/jobs.schema'
import { Job, JobItem } from '@/types'

export async function createJobWithNumber(
  input: CreateJobInput,
  createdBy: string
): Promise<Job> {
  return transaction(async (client) => {
    await client.query('SELECT id FROM firms WHERE id = $1 FOR UPDATE', [input.firm_id])

    const financialYear = getCurrentFinancialYear()
    const jobNo = await getNextJobNo(input.firm_id, financialYear, client)

    const job = await insertJob(
      {
        firm_id: input.firm_id,
        party_id: input.party_id,
        job_no: jobNo,
        financial_year: financialYear,
        date_received: new Date(input.date_received) as unknown as Date,
        site_location: input.site_location ?? null,
        quoted_amount_paise: input.quoted_amount_paise ?? null,
        created_by: createdBy,
        updated_by: createdBy,
      },
      client
    )

    await logAudit(
      {
        entity_name: 'jobs',
        entity_id: job.id,
        action: 'create',
        new_value: job as unknown as Record<string, unknown>,
        user_id: createdBy,
      },
      client
    )

    return job
  })
}

export async function addJobItem(input: CreateJobItemInput, createdBy: string): Promise<JobItem> {
  const unit = input.unit_label?.trim() ? await findOrCreateUnit(input.unit_label.trim()) : null

  const item = await createJobItem({
    job_id: input.job_id,
    item: input.item,
    unit_id: unit?.id ?? null,
    quantity: input.quantity,
    rate_paise: input.rate_paise ?? null,
    amount_paise: input.amount_paise,
    created_by: createdBy,
  })

  await logAudit({
    entity_name: 'job_items',
    entity_id: item.id,
    action: 'create',
    new_value: item as unknown as Record<string, unknown>,
    user_id: createdBy,
  })

  return item
}

export interface JobTotals {
  unbilledItemsTotalPaise: number
  billedItemsTotalPaise: number
  billedTotalPaise: number
  advanceTotalPaise: number
  pendingPaise: number | null // null if no quoted amount set
}

export async function computeJobTotals(jobId: string, quotedAmountPaise: number | null): Promise<JobTotals> {
  const [itemTotals, billedTotalPaise, advanceTotalPaise] = await Promise.all([
    getJobTotals(jobId),
    getBilledTotalForJob(jobId),
    getAdvanceTotalForJob(jobId),
  ])

  return {
    unbilledItemsTotalPaise: itemTotals.unbilledTotalPaise,
    billedItemsTotalPaise: itemTotals.billedTotalPaise,
    billedTotalPaise,
    advanceTotalPaise,
    pendingPaise: quotedAmountPaise === null
      ? null
      : quotedAmountPaise - advanceTotalPaise - billedTotalPaise,
  }
}
