import { query } from './query'
import { Voucher } from '@/types'
import { PoolClient } from 'pg'

export async function getVouchersByFirm(
  firmId: string,
  limit = 50,
  offset = 0
): Promise<Voucher[]> {
  const result = await query<Voucher>(
    `SELECT * FROM vouchers
     WHERE firm_id = $1 AND is_deleted = false
     ORDER BY date DESC, voucher_no DESC
     LIMIT $2 OFFSET $3`,
    [firmId, limit, offset]
  )
  return result.rows
}

export async function getVouchersByParty(partyId: string): Promise<Voucher[]> {
  const result = await query<Voucher>(
    `SELECT * FROM vouchers
     WHERE party_id = $1 AND is_deleted = false
     ORDER BY date ASC, voucher_no ASC`
    , [partyId]
  )
  return result.rows
}

export async function getNextVoucherNo(
  firmId: string,
  financialYear: string,
  client: PoolClient
): Promise<string> {
  const result = await client.query<{ count: string }>(
    `SELECT COUNT(*) as count FROM vouchers
     WHERE firm_id = $1 AND financial_year = $2`,
    [firmId, financialYear]
  )
  const seq = parseInt(result.rows[0].count) + 1
  return `${financialYear}/${firmId.slice(0, 4).toUpperCase()}/${String(seq).padStart(4, '0')}`
}

export async function createVoucher(
  data: Omit<Voucher, 'id' | 'created_at' | 'updated_at'> & { financial_year: string },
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
      data.party_id,
      data.voucher_no,
      data.financial_year,
      data.date,
      data.type,
      data.entry_type,
      data.amount_paise,
      data.running_balance_paise,
      data.narration,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function softDeleteVoucher(
  id: string,
  updatedBy: string
): Promise<void> {
  await query(
    `UPDATE vouchers
     SET is_deleted = true, updated_by = $1, updated_at = NOW()
     WHERE id = $2`,
    [updatedBy, id]
  )
}
