import { query } from './query'
import { JobBill, JobBillType } from '@/types'
import { PoolClient } from 'pg'
import { getFinancialYearShortCode } from '@/lib/utils/financial-year'

export interface JobBillWithDetails extends JobBill {
  job_no: string
  party_name: string
  firm_name: string
  firm_priority: number
}

export async function getBillsByJob(jobId: string): Promise<JobBill[]> {
  const result = await query<JobBill>(
    'SELECT * FROM job_bills WHERE job_id = $1 AND is_deleted = false ORDER BY date DESC, created_at DESC',
    [jobId]
  )
  return result.rows
}

export async function getAllJobBillsWithDetails(filters?: {
  firmId?: string
  billType?: JobBillType
}): Promise<JobBillWithDetails[]> {
  const conditions = ['jb.is_deleted = false']
  const values: unknown[] = []
  let idx = 1

  if (filters?.firmId) { conditions.push(`jb.firm_id = $${idx++}`); values.push(filters.firmId) }
  if (filters?.billType) { conditions.push(`jb.bill_type = $${idx++}`); values.push(filters.billType) }

  const result = await query<JobBillWithDetails>(
    `SELECT jb.*, j.job_no, p.name AS party_name, f.name AS firm_name, f.priority_sequence AS firm_priority
     FROM job_bills jb
     JOIN jobs j ON jb.job_id = j.id
     JOIN parties p ON j.party_id = p.id
     JOIN firms f ON jb.firm_id = f.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY jb.date DESC, jb.created_at DESC`,
    values
  )
  return result.rows
}

export async function getJobBillById(id: string, client?: PoolClient): Promise<JobBill | null> {
  const sql = 'SELECT * FROM job_bills WHERE id = $1 AND is_deleted = false'
  const result = client ? await client.query<JobBill>(sql, [id]) : await query<JobBill>(sql, [id])
  return result.rows[0] ?? null
}

export async function softDeleteJobBill(
  id: string,
  deletedBy: string,
  client: PoolClient
): Promise<void> {
  await client.query(
    `UPDATE job_bills SET is_deleted = true, updated_by = $1, updated_at = NOW() WHERE id = $2`,
    [deletedBy, id]
  )
}

export async function getBilledTotalForJob(jobId: string): Promise<number> {
  const result = await query<{ total: string | null }>(
    'SELECT SUM(amount_paise) AS total FROM job_bills WHERE job_id = $1 AND is_deleted = false',
    [jobId]
  )
  return result.rows[0]?.total ? parseInt(result.rows[0].total) : 0
}

export async function getNextJobBillNo(
  firmId: string,
  financialYear: string,
  billType: JobBillType,
  client: PoolClient
): Promise<string> {
  const result = await client.query<{ max_seq: string | null }>(
    `SELECT MAX(CAST(SPLIT_PART(bill_no, '/', 3) AS INTEGER)) AS max_seq
     FROM job_bills
     WHERE firm_id = $1 AND financial_year = $2 AND bill_type = $3`,
    [firmId, financialYear, billType]
  )
  const maxSeq = result.rows[0].max_seq ? parseInt(result.rows[0].max_seq) : 0
  const prefix = billType === 'gst' ? 'INV' : 'INVC'
  const fyShort = getFinancialYearShortCode(financialYear)
  return `${prefix}/${fyShort}/${String(maxSeq + 1).padStart(3, '0')}`
}

export async function insertJobBill(
  data: Omit<JobBill, 'id' | 'created_at' | 'updated_at' | 'is_deleted'>,
  client: PoolClient
): Promise<JobBill> {
  const result = await client.query<JobBill>(
    `INSERT INTO job_bills
       (job_id, firm_id, bill_type, bill_no, financial_year, date, amount_paise,
        voucher_id, notes, is_deleted, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,false,$10,$10)
     RETURNING *`,
    [
      data.job_id,
      data.firm_id,
      data.bill_type,
      data.bill_no,
      data.financial_year,
      data.date,
      data.amount_paise,
      data.voucher_id,
      data.notes ?? null,
      data.created_by,
    ]
  )
  return result.rows[0]
}
