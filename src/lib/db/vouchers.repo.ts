import { query, transaction } from './query'
import { Voucher } from '@/types'
import { PoolClient } from 'pg'

export interface VoucherWithParty extends Voucher {
  party_name: string | null
  firm_name: string
}

export async function getVouchersByFirm(
  firmId: string,
  financialYear?: string,
  limit = 100,
  offset = 0
): Promise<VoucherWithParty[]> {
  const conditions = ['v.firm_id = $1', 'v.is_deleted = false']
  const values: unknown[] = [firmId]
  let idx = 2

  if (financialYear) {
    conditions.push(`v.financial_year = $${idx++}`)
    values.push(financialYear)
  }

  values.push(limit, offset)

  const result = await query<VoucherWithParty>(
    `SELECT v.*, p.name AS party_name, f.name AS firm_name
     FROM vouchers v
     LEFT JOIN parties p ON v.party_id = p.id
     JOIN firms f ON v.firm_id = f.id
     WHERE ${conditions.join(' AND ')}
     ORDER BY v.date DESC, v.created_at DESC
     LIMIT $${idx} OFFSET $${idx + 1}`,
    values
  )
  return result.rows
}

export async function getVoucherById(id: string, client?: PoolClient): Promise<VoucherWithParty | null> {
  const sql = `SELECT v.*, p.name AS party_name, f.name AS firm_name
     FROM vouchers v
     LEFT JOIN parties p ON v.party_id = p.id
     JOIN firms f ON v.firm_id = f.id
     WHERE v.id = $1`
  const result = client
    ? await client.query<VoucherWithParty>(sql, [id])
    : await query<VoucherWithParty>(sql, [id])
  return result.rows[0] ?? null
}

export async function getNextVoucherNo(
  firmId: string,
  financialYear: string,
  client: PoolClient
): Promise<string> {
  const result = await client.query<{ max_seq: string | null }>(
    `SELECT MAX(CAST(SPLIT_PART(voucher_no, '/', 2) AS INTEGER)) AS max_seq
     FROM vouchers
     WHERE firm_id = $1 AND financial_year = $2`,
    [firmId, financialYear]
  )
  const maxSeq = result.rows[0].max_seq ? parseInt(result.rows[0].max_seq) : 0
  return `${financialYear}/${String(maxSeq + 1).padStart(4, '0')}`
}

export async function getLastRunningBalanceForFirm(
  firmId: string,
  client: PoolClient
): Promise<number> {
  const result = await client.query<{ running_balance_paise: string }>(
    `SELECT running_balance_paise FROM vouchers
     WHERE firm_id = $1 AND is_deleted = false
     ORDER BY date ASC, created_at ASC
     LIMIT 1
     OFFSET (
       SELECT COUNT(*) - 1 FROM vouchers WHERE firm_id = $1 AND is_deleted = false
     )`,
    [firmId]
  )
  if (result.rows.length === 0) return 0
  return parseInt(result.rows[0].running_balance_paise)
}

export async function getLastRunningBalanceForFirmTx(
  firmId: string,
  client: PoolClient
): Promise<number> {
  const result = await client.query<{ running_balance_paise: string }>(
    `SELECT running_balance_paise FROM vouchers
     WHERE firm_id = $1 AND is_deleted = false
     ORDER BY date DESC, created_at DESC
     LIMIT 1`,
    [firmId]
  )
  if (result.rows.length === 0) return 0
  return parseInt(result.rows[0].running_balance_paise)
}

export async function createVoucher(
  data: Omit<Voucher, 'id' | 'created_at' | 'updated_at'>,
  client: PoolClient
): Promise<Voucher> {
  const result = await client.query<Voucher>(
    `INSERT INTO vouchers
       (firm_id, party_id, voucher_no, financial_year, date, type,
        entry_type, amount_paise, running_balance_paise, narration,
        is_deleted, created_by, updated_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,false,$11,$11)
     RETURNING *`,
    [
      data.firm_id,
      data.party_id ?? null,
      data.voucher_no,
      data.financial_year,
      data.date,
      data.type,
      data.entry_type,
      data.amount_paise,
      data.running_balance_paise,
      data.narration ?? null,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function updateVoucher(
  id: string,
  data: Partial<Pick<Voucher, 'date' | 'type' | 'entry_type' | 'amount_paise' | 'narration' | 'party_id'>>,
  updatedBy: string,
  client?: PoolClient
): Promise<Voucher | null> {
  const fields: string[] = []
  const values: unknown[] = []
  let idx = 1

  if (data.date !== undefined)       { fields.push(`date = $${idx++}`);        values.push(data.date) }
  if (data.type !== undefined)       { fields.push(`type = $${idx++}`);        values.push(data.type) }
  if (data.entry_type !== undefined) { fields.push(`entry_type = $${idx++}`);  values.push(data.entry_type) }
  if (data.amount_paise !== undefined) { fields.push(`amount_paise = $${idx++}`); values.push(data.amount_paise) }
  if (data.narration !== undefined)  { fields.push(`narration = $${idx++}`);   values.push(data.narration) }
  if (data.party_id !== undefined)   { fields.push(`party_id = $${idx++}`);    values.push(data.party_id) }

  fields.push(`updated_by = $${idx++}`, `updated_at = NOW()`)
  values.push(updatedBy, id)

  const sql = `UPDATE vouchers SET ${fields.join(', ')} WHERE id = $${idx} AND is_deleted = false RETURNING *`
  const result = client
    ? await client.query<Voucher>(sql, values)
    : await query<Voucher>(sql, values)
  return result.rows[0] ?? null
}

export async function softDeleteVoucher(
  id: string,
  updatedBy: string
): Promise<Voucher | null> {
  const result = await query<Voucher>(
    `UPDATE vouchers SET is_deleted = true, updated_by = $1, updated_at = NOW()
     WHERE id = $2 AND is_deleted = false
     RETURNING *`,
    [updatedBy, id]
  )
  return result.rows[0] ?? null
}

// Recomputes every active voucher's running_balance_paise for a firm from scratch,
// in (date, created_at) order. Used after any edit/delete that could change amount,
// entry_type, or date — a delta-shift can't handle date changes (reordering) correctly,
// so a full recompute is the only approach that stays correct in every case.
export async function recalculateRunningBalancesForFirm(
  firmId: string,
  client: PoolClient
): Promise<void> {
  await client.query(
    `WITH ordered AS (
       SELECT id,
              SUM(CASE WHEN entry_type = 'credit' THEN amount_paise ELSE -amount_paise END)
                OVER (ORDER BY date ASC, created_at ASC) AS balance
       FROM vouchers
       WHERE firm_id = $1 AND is_deleted = false
     )
     UPDATE vouchers v
     SET running_balance_paise = ordered.balance
     FROM ordered
     WHERE v.id = ordered.id`,
    [firmId]
  )
}

export async function countVouchersByFirm(
  firmId: string,
  financialYear?: string
): Promise<number> {
  const conditions = ['firm_id = $1', 'is_deleted = false']
  const values: unknown[] = [firmId]
  if (financialYear) {
    conditions.push(`financial_year = $2`)
    values.push(financialYear)
  }
  const result = await query<{ count: string }>(
    `SELECT COUNT(*) as count FROM vouchers WHERE ${conditions.join(' AND ')}`,
    values
  )
  return parseInt(result.rows[0].count)
}

export { transaction }
