import { query } from './query'
import { Job, JobStatus } from '@/types'
import { PoolClient } from 'pg'
import { getFinancialYearShortCode } from '@/lib/utils/financial-year'

export interface JobWithParty extends Job {
  party_name: string
  party_address: string | null
  party_contact: string | null
  firm_name: string
  firm_priority: number
  firm_address: string | null
  firm_msme_reg_no: string | null
}

export async function getAllJobs(filters?: {
  firmId?: string
  status?: JobStatus
  partyId?: string
}): Promise<JobWithParty[]> {
  const conditions = ['j.is_deleted = false']
  const values: unknown[] = []
  let idx = 1

  if (filters?.firmId) { conditions.push(`j.firm_id = $${idx++}`); values.push(filters.firmId) }
  if (filters?.status) { conditions.push(`j.status = $${idx++}`); values.push(filters.status) }
  if (filters?.partyId) { conditions.push(`j.party_id = $${idx++}`); values.push(filters.partyId) }

  const result = await query<JobWithParty>(
    `SELECT j.*, p.name AS party_name, f.name AS firm_name, f.priority_sequence AS firm_priority
     FROM jobs j
     JOIN parties p ON j.party_id = p.id
     JOIN firms f ON j.firm_id = f.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY j.date_received DESC, j.created_at DESC`,
    values
  )
  return result.rows
}

export async function getJobById(id: string): Promise<JobWithParty | null> {
  const result = await query<JobWithParty>(
    `SELECT j.*, p.name AS party_name, p.address AS party_address, p.contact AS party_contact,
            f.name AS firm_name, f.priority_sequence AS firm_priority, f.address AS firm_address,
            f.msme_reg_no AS firm_msme_reg_no
     FROM jobs j
     JOIN parties p ON j.party_id = p.id
     JOIN firms f ON j.firm_id = f.id
     WHERE j.id = $1`,
    [id]
  )
  return result.rows[0] ?? null
}

export async function getNextJobNo(
  firmId: string,
  financialYear: string,
  client: PoolClient
): Promise<string> {
  const firmResult = await client.query<{ priority_sequence: number }>(
    'SELECT priority_sequence FROM firms WHERE id = $1',
    [firmId]
  )
  const prioritySequence = firmResult.rows[0]?.priority_sequence ?? 1
  // A/B/C/D per firm's priority_sequence — lets anyone spot which firm a job
  // belongs to just from the number, e.g. 2627A/001, 2627B/006.
  const firmLetter = String.fromCharCode(64 + prioritySequence)

  const result = await client.query<{ max_seq: string | null }>(
    `SELECT MAX(CAST(SPLIT_PART(job_no, '/', 2) AS INTEGER)) AS max_seq
     FROM jobs
     WHERE firm_id = $1 AND financial_year = $2`,
    [firmId, financialYear]
  )
  const maxSeq = result.rows[0].max_seq ? parseInt(result.rows[0].max_seq) : 0
  const fyShort = getFinancialYearShortCode(financialYear)
  return `${fyShort}${firmLetter}/${String(maxSeq + 1).padStart(3, '0')}`
}

export async function createJob(
  data: Omit<Job, 'id' | 'created_at' | 'updated_at' | 'is_deleted' | 'status'>,
  client: PoolClient
): Promise<Job> {
  const result = await client.query<Job>(
    `INSERT INTO jobs
       (firm_id, party_id, job_no, financial_year, date_received, site_location,
        quoted_amount_paise, is_deleted, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,false,$8,$8)
     RETURNING *`,
    [
      data.firm_id,
      data.party_id,
      data.job_no,
      data.financial_year,
      data.date_received,
      data.site_location ?? null,
      data.quoted_amount_paise ?? null,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function updateJob(
  id: string,
  data: Partial<Pick<Job, 'date_received' | 'site_location' | 'quoted_amount_paise'>>,
  updatedBy: string
): Promise<Job | null> {
  const fields: string[] = []
  const values: unknown[] = []
  let idx = 1

  if (data.date_received !== undefined) { fields.push(`date_received = $${idx++}`); values.push(data.date_received) }
  if (data.site_location !== undefined) { fields.push(`site_location = $${idx++}`); values.push(data.site_location) }
  if (data.quoted_amount_paise !== undefined) { fields.push(`quoted_amount_paise = $${idx++}`); values.push(data.quoted_amount_paise) }

  fields.push(`updated_by = $${idx++}`, `updated_at = NOW()`)
  values.push(updatedBy, id)

  const result = await query<Job>(
    `UPDATE jobs SET ${fields.join(', ')} WHERE id = $${idx} AND is_deleted = false RETURNING *`,
    values
  )
  return result.rows[0] ?? null
}

export async function updateJobStatus(
  id: string,
  status: JobStatus,
  updatedBy: string
): Promise<Job | null> {
  const result = await query<Job>(
    `UPDATE jobs SET status = $1, updated_by = $2, updated_at = NOW()
     WHERE id = $3 AND is_deleted = false
     RETURNING *`,
    [status, updatedBy, id]
  )
  return result.rows[0] ?? null
}

export async function markJobBilled(id: string, client: PoolClient): Promise<void> {
  await client.query(
    `UPDATE jobs SET status = 'billed', updated_at = NOW()
     WHERE id = $1 AND status IN ('received', 'in_progress')`,
    [id]
  )
}

// Used when a bill is deleted — a job marked 'billed' no longer has that
// guarantee once one of its bills is removed, so it goes back to 'in_progress'
// for the user to reassess (only if it's still sitting at 'billed').
export async function revertJobBilledStatus(id: string, client: PoolClient): Promise<void> {
  await client.query(
    `UPDATE jobs SET status = 'in_progress', updated_at = NOW()
     WHERE id = $1 AND status = 'billed'`,
    [id]
  )
}
