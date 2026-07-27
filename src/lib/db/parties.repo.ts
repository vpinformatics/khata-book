import { query } from './query'
import { Party } from '@/types'

export async function getAllParties(): Promise<Party[]> {
  const result = await query<Party>('SELECT * FROM parties ORDER BY name ASC')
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
       (name, contact, address, created_by, updated_by)
     VALUES ($1, $2, $3, $4, $4)
     RETURNING *`,
    [data.name, data.contact, data.address, data.created_by]
  )
  return result.rows[0]
}

export async function updateParty(
  id: string,
  data: Partial<Pick<Party, 'name' | 'contact' | 'address'>>,
  updatedBy: string
): Promise<Party | null> {
  const result = await query<Party>(
    `UPDATE parties
     SET name = COALESCE($1, name),
         contact = COALESCE($2, contact),
         address = COALESCE($3, address),
         updated_by = $4,
         updated_at = NOW()
     WHERE id = $5
     RETURNING *`,
    [data.name, data.contact, data.address, updatedBy, id]
  )
  return result.rows[0] ?? null
}
