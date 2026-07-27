import { query } from './query'
import { JobItem } from '@/types'
import { PoolClient } from 'pg'

export interface JobItemWithUnit extends JobItem {
  unit_label: string | null
}

export async function getItemsByJob(jobId: string): Promise<JobItemWithUnit[]> {
  const result = await query<JobItemWithUnit>(
    `SELECT ji.*, u.display_label AS unit_label
     FROM job_items ji
     LEFT JOIN job_units u ON ji.unit_id = u.id
     WHERE ji.job_id = $1
     ORDER BY ji.created_at ASC`,
    [jobId]
  )
  return result.rows
}

export async function getUnbilledItemsByJob(jobId: string): Promise<JobItemWithUnit[]> {
  const result = await query<JobItemWithUnit>(
    `SELECT ji.*, u.display_label AS unit_label
     FROM job_items ji
     LEFT JOIN job_units u ON ji.unit_id = u.id
     WHERE ji.job_id = $1 AND ji.bill_id IS NULL
     ORDER BY ji.created_at ASC`,
    [jobId]
  )
  return result.rows
}

export async function getJobItemById(id: string): Promise<JobItem | null> {
  const result = await query<JobItem>('SELECT * FROM job_items WHERE id = $1', [id])
  return result.rows[0] ?? null
}

export async function createJobItem(
  data: Omit<JobItem, 'id' | 'created_at' | 'bill_id'>
): Promise<JobItem> {
  const result = await query<JobItem>(
    `INSERT INTO job_items (job_id, item, unit_id, quantity, rate_paise, amount_paise, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING *`,
    [
      data.job_id,
      data.item,
      data.unit_id ?? null,
      data.quantity,
      data.rate_paise ?? null,
      data.amount_paise,
      data.created_by,
    ]
  )
  return result.rows[0]
}

// Only unbilled items may be edited or deleted — once attached to a bill,
// the item is part of a financial record and must stay as-is.
export async function updateJobItem(
  id: string,
  data: { item: string; unit_id: string | null; quantity: number; rate_paise: number | null; amount_paise: number }
): Promise<JobItem | null> {
  const result = await query<JobItem>(
    `UPDATE job_items
     SET item = $1, unit_id = $2, quantity = $3, rate_paise = $4, amount_paise = $5
     WHERE id = $6 AND bill_id IS NULL
     RETURNING *`,
    [data.item, data.unit_id, data.quantity, data.rate_paise, data.amount_paise, id]
  )
  return result.rows[0] ?? null
}

export async function deleteJobItem(id: string): Promise<boolean> {
  const result = await query('DELETE FROM job_items WHERE id = $1 AND bill_id IS NULL', [id])
  return (result.rowCount ?? 0) > 0
}

export async function attachItemsToBill(
  itemIds: string[],
  billId: string,
  client: PoolClient
): Promise<void> {
  await client.query(
    `UPDATE job_items SET bill_id = $1 WHERE id = ANY($2::uuid[]) AND bill_id IS NULL`,
    [billId, itemIds]
  )
}

export async function getItemsByBillId(billId: string): Promise<JobItemWithUnit[]> {
  const result = await query<JobItemWithUnit>(
    `SELECT ji.*, u.display_label AS unit_label
     FROM job_items ji
     LEFT JOIN job_units u ON ji.unit_id = u.id
     WHERE ji.bill_id = $1
     ORDER BY ji.created_at ASC`,
    [billId]
  )
  return result.rows
}

// Reverses attachItemsToBill — used when a bill is deleted, so its items
// become unbilled again and can be re-included in a future bill.
export async function unlinkItemsFromBill(billId: string, client: PoolClient): Promise<void> {
  await client.query(`UPDATE job_items SET bill_id = NULL WHERE bill_id = $1`, [billId])
}

export async function getJobTotals(jobId: string): Promise<{
  unbilledTotalPaise: number
  billedTotalPaise: number
}> {
  const result = await query<{ unbilled: string | null; billed: string | null }>(
    `SELECT
       SUM(CASE WHEN bill_id IS NULL THEN amount_paise ELSE 0 END) AS unbilled,
       SUM(CASE WHEN bill_id IS NOT NULL THEN amount_paise ELSE 0 END) AS billed
     FROM job_items WHERE job_id = $1`,
    [jobId]
  )
  return {
    unbilledTotalPaise: result.rows[0]?.unbilled ? parseInt(result.rows[0].unbilled) : 0,
    billedTotalPaise: result.rows[0]?.billed ? parseInt(result.rows[0].billed) : 0,
  }
}
