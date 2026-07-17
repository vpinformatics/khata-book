import { query } from './query'
import { Party } from '@/types'

export async function getPartiesByFirm(firmId: string): Promise<Party[]> {
  const result = await query<Party>(
    'SELECT * FROM parties WHERE firm_id = $1 ORDER BY name ASC',
    [firmId]
  )
  return result.rows
}

export async function getPartyById(id: string): Promise<Party | null> {
  const result = await query<Party>('SELECT * FROM parties WHERE id = $1', [id])
  return result.rows[0] ?? null
}

export async function createParty(
  data: Omit<Party, 'id' | 'created_at' | 'updated_at'>
): Promise<Party> {
  const result = await query<Party>(
    `INSERT INTO parties
       (firm_id, name, contact, opening_balance_paise, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $5, $5)
     RETURNING *`,
    [
      data.firm_id,
      data.name,
      data.contact,
      data.opening_balance_paise,
      data.created_by,
    ]
  )
  return result.rows[0]
}

export async function updateParty(
  id: string,
  data: Partial<Pick<Party, 'name' | 'contact' | 'opening_balance_paise'>>,
  updatedBy: string
): Promise<Party | null> {
  const result = await query<Party>(
    `UPDATE parties
     SET name = COALESCE($1, name),
         contact = COALESCE($2, contact),
         opening_balance_paise = COALESCE($3, opening_balance_paise),
         updated_by = $4,
         updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [data.name, data.contact, data.opening_balance_paise, updatedBy, id]
  )
  return result.rows[0] ?? null
}
