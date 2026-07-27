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
        financial_year_turnover_paise, turnover_financial_year, threshold_paise, status)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      data.name,
      data.msme_reg_no,
      data.address,
      data.priority_sequence,
      data.financial_year_turnover_paise,
      data.turnover_financial_year,
      data.threshold_paise,
      data.status,
    ]
  )
  return result.rows[0]
}

export async function updateFirm(
  id: string,
  data: Partial<Omit<Firm, 'id' | 'created_at' | 'updated_at' | 'financial_year_turnover_paise'>>
): Promise<Firm> {
  const fields: string[] = []
  const values: unknown[] = []
  let idx = 1

  if (data.name !== undefined) { fields.push(`name = $${idx++}`); values.push(data.name) }
  if (data.msme_reg_no !== undefined) { fields.push(`msme_reg_no = $${idx++}`); values.push(data.msme_reg_no) }
  if (data.address !== undefined) { fields.push(`address = $${idx++}`); values.push(data.address) }
  if (data.priority_sequence !== undefined) { fields.push(`priority_sequence = $${idx++}`); values.push(data.priority_sequence) }
  if (data.threshold_paise !== undefined) { fields.push(`threshold_paise = $${idx++}`); values.push(data.threshold_paise) }
  if (data.status !== undefined) { fields.push(`status = $${idx++}`); values.push(data.status) }

  fields.push('updated_at = NOW()')
  values.push(id)

  const result = await query<Firm>(
    `UPDATE firms SET ${fields.join(', ')} WHERE id = $${idx} RETURNING *`,
    values
  )
  return result.rows[0]
}

// Self-healing financial-year rollover: any firm still tagged with a prior FY
// gets its turnover zeroed and re-tagged with the current FY. Called from
// read paths (getFirmsWithStatus, resolveTargetFirm) so it "just happens" the
// next time anyone uses the app on or after April 1 — no external scheduler needed.
export async function resetStaleFirmTurnovers(currentFY: string): Promise<Firm[]> {
  const result = await query<Firm>(
    `UPDATE firms
     SET financial_year_turnover_paise = 0, turnover_financial_year = $1, updated_at = NOW()
     WHERE turnover_financial_year != $1
     RETURNING *`,
    [currentFY]
  )
  return result.rows
}

// Same rollover, scoped to one firm and running inside an existing transaction —
// used right before updateFirmTurnover so a job bill created just after the FY
// rolls over still lands on a freshly-zeroed total.
export async function resetFirmTurnoverIfStale(
  firmId: string,
  currentFY: string,
  client: PoolClient
): Promise<void> {
  await client.query(
    `UPDATE firms
     SET financial_year_turnover_paise = 0, turnover_financial_year = $1, updated_at = NOW()
     WHERE id = $2 AND turnover_financial_year != $1`,
    [currentFY, firmId]
  )
}

export async function updateFirmTurnover(
  id: string,
  amountPaise: number,
  client?: PoolClient
): Promise<void> {
  const sql = `
    UPDATE firms
    SET financial_year_turnover_paise = GREATEST(0, financial_year_turnover_paise + $1),
        updated_at = NOW()
    WHERE id = $2`
  if (client) {
    await client.query(sql, [amountPaise, id])
  } else {
    await query(sql, [amountPaise, id])
  }
}
