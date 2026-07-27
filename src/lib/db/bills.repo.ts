import { query } from './query'
import { Bill } from '@/types'
import { PoolClient } from 'pg'

export interface BillWithParty extends Bill {
  party_name: string
  firm_name: string
  firm_priority: number
}

export async function getAllBillsWithParty(firmId?: string): Promise<BillWithParty[]> {
  const conditions = ['b.is_deleted = false']
  const values: unknown[] = []
  if (firmId) { conditions.push('b.firm_id = $1'); values.push(firmId) }

  const result = await query<BillWithParty>(
    `SELECT b.*, p.name AS party_name, f.name AS firm_name, f.priority_sequence AS firm_priority
     FROM bills b
     JOIN parties p ON b.party_id = p.id
     JOIN firms f ON b.firm_id = f.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY b.date DESC, b.created_at DESC`,
    values
  )
  return result.rows
}

export async function getBillById(id: string): Promise<BillWithParty | null> {
  const result = await query<BillWithParty>(
    `SELECT b.*, p.name AS party_name, f.name AS firm_name, f.priority_sequence AS firm_priority
     FROM bills b
     JOIN parties p ON b.party_id = p.id
     JOIN firms f ON b.firm_id = f.id
     WHERE b.id = $1`,
    [id]
  )
  return result.rows[0] ?? null
}

export async function getNextBillNo(firmId: string, client: PoolClient): Promise<string> {
  const result = await client.query<{ max_seq: string | null }>(
    `SELECT MAX(CAST(SPLIT_PART(bill_no, '/', 2) AS INTEGER)) AS max_seq
     FROM bills
     WHERE firm_id = $1`,
    [firmId]
  )
  const maxSeq = result.rows[0].max_seq ? parseInt(result.rows[0].max_seq) : 0
  return `BILL/${String(maxSeq + 1).padStart(4, '0')}`
}

export async function createBill(
  data: Omit<Bill, 'id' | 'created_at' | 'updated_at' | 'is_deleted'>,
  client: PoolClient
): Promise<Bill> {
  const result = await client.query<Bill>(
    `INSERT INTO bills
       (firm_id, party_id, bill_no, vendor_bill_no, date, subtotal_paise, tax_paise,
        total_paise, tax_type, tax_details, line_items, attachment_url,
        is_deleted, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,false,$13,$13)
     RETURNING *`,
    [
      data.firm_id,
      data.party_id,
      data.bill_no,
      data.vendor_bill_no ?? null,
      data.date,
      data.subtotal_paise,
      data.tax_paise,
      data.total_paise,
      data.tax_type,
      JSON.stringify(data.tax_details),
      JSON.stringify(data.line_items),
      data.attachment_url ?? null,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function updateBill(
  id: string,
  data: Partial<Pick<Bill,
    'vendor_bill_no' | 'date' | 'subtotal_paise' | 'tax_paise' | 'total_paise' |
    'tax_type' | 'tax_details' | 'line_items' | 'attachment_url'
  >>,
  updatedBy: string
): Promise<Bill | null> {
  const fields: string[] = []
  const values: unknown[] = []
  let idx = 1

  if (data.vendor_bill_no !== undefined) { fields.push(`vendor_bill_no = $${idx++}`); values.push(data.vendor_bill_no) }
  if (data.date !== undefined) { fields.push(`date = $${idx++}`); values.push(data.date) }
  if (data.subtotal_paise !== undefined) { fields.push(`subtotal_paise = $${idx++}`); values.push(data.subtotal_paise) }
  if (data.tax_paise !== undefined) { fields.push(`tax_paise = $${idx++}`); values.push(data.tax_paise) }
  if (data.total_paise !== undefined) { fields.push(`total_paise = $${idx++}`); values.push(data.total_paise) }
  if (data.tax_type !== undefined) { fields.push(`tax_type = $${idx++}`); values.push(data.tax_type) }
  if (data.tax_details !== undefined) { fields.push(`tax_details = $${idx++}`); values.push(JSON.stringify(data.tax_details)) }
  if (data.line_items !== undefined) { fields.push(`line_items = $${idx++}`); values.push(JSON.stringify(data.line_items)) }
  if (data.attachment_url !== undefined) { fields.push(`attachment_url = $${idx++}`); values.push(data.attachment_url) }

  fields.push(`updated_by = $${idx++}`, `updated_at = NOW()`)
  values.push(updatedBy, id)

  const result = await query<Bill>(
    `UPDATE bills SET ${fields.join(', ')} WHERE id = $${idx} AND is_deleted = false RETURNING *`,
    values
  )
  return result.rows[0] ?? null
}

export async function softDeleteBill(id: string, updatedBy: string): Promise<Bill | null> {
  const result = await query<Bill>(
    `UPDATE bills SET is_deleted = true, updated_by = $1, updated_at = NOW()
     WHERE id = $2 AND is_deleted = false
     RETURNING *`,
    [updatedBy, id]
  )
  return result.rows[0] ?? null
}
