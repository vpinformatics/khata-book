import { query, transaction } from './query'
import { Firm } from '@/types'
import { PoolClient } from 'pg'

export async function getAllFirms(): Promise<Firm[]> {
  const result = await query<Firm>(
    'SELECT * FROM firms ORDER BY priority_sequence ASC'
  )
  return result.rows
}

export async function getFirmById(id: string): Promise<Firm | null> {
  const result = await query<Firm>('SELECT * FROM firms WHERE id = $1', [id])
  return result.rows[0] ?? null
}

export async function getActiveFirm(): Promise<Firm | null> {
  const result = await query<Firm>(
    `SELECT * FROM firms
     WHERE status = 'active'
       AND financial_year_turnover_paise < threshold_paise
     ORDER BY priority_sequence ASC
     LIMIT 1`
  )
  return result.rows[0] ?? null
}

export async function createFirm(
  data: Omit<Firm, 'id' | 'created_at' | 'updated_at'>
): Promise<Firm> {
  const result = await query<Firm>(
    `INSERT INTO firms
       (name, msme_reg_no, address, priority_sequence,
        financial_year_turnover_paise, threshold_paise, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING *`,
    [
      data.name,
      data.msme_reg_no,
      data.address,
      data.priority_sequence,
      data.financial_year_turnover_paise,
      data.threshold_paise,
      data.status,
    ]
  )
  return result.rows[0]
}

export async function updateFirmTurnover(
  id: string,
  amountPaise: number,
  client?: PoolClient
): Promise<void> {
  const sql = `
    UPDATE firms
    SET financial_year_turnover_paise = financial_year_turnover_paise + $1,
        updated_at = NOW()
    WHERE id = $2`
  if (client) {
    await client.query(sql, [amountPaise, id])
  } else {
    await query(sql, [amountPaise, id])
  }
}
