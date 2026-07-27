import { query } from './query'
import { JobAdvance } from '@/types'
import { PoolClient } from 'pg'

export async function getAdvancesByJob(jobId: string): Promise<JobAdvance[]> {
  const result = await query<JobAdvance>(
    'SELECT * FROM job_advances WHERE job_id = $1 ORDER BY date DESC, created_at DESC',
    [jobId]
  )
  return result.rows
}

export async function getAdvanceTotalForJob(jobId: string): Promise<number> {
  const result = await query<{ total: string | null }>(
    'SELECT SUM(amount_paise) AS total FROM job_advances WHERE job_id = $1',
    [jobId]
  )
  return result.rows[0]?.total ? parseInt(result.rows[0].total) : 0
}

export async function insertJobAdvance(
  data: Omit<JobAdvance, 'id' | 'created_at' | 'updated_at'>,
  client: PoolClient
): Promise<JobAdvance> {
  const result = await client.query<JobAdvance>(
    `INSERT INTO job_advances
       (job_id, amount_paise, date, voucher_id, transaction_mode, transaction_details, comments, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$8)
     RETURNING *`,
    [
      data.job_id,
      data.amount_paise,
      data.date,
      data.voucher_id,
      data.transaction_mode ?? null,
      data.transaction_details ?? null,
      data.comments ?? null,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function updateJobAdvanceDetails(
  id: string,
  data: { transaction_mode: string | null; transaction_details: string | null; comments: string | null },
  updatedBy: string
): Promise<JobAdvance | null> {
  const result = await query<JobAdvance>(
    `UPDATE job_advances
     SET transaction_mode = $1, transaction_details = $2, comments = $3, updated_by = $4, updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [data.transaction_mode, data.transaction_details, data.comments, updatedBy, id]
  )
  return result.rows[0] ?? null
}
