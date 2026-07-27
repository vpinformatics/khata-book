import { query } from './query'
import { JobUnit } from '@/types'

export async function getAllUnits(): Promise<JobUnit[]> {
  const result = await query<JobUnit>('SELECT * FROM job_units ORDER BY display_label ASC')
  return result.rows
}

export async function searchUnits(normalizedKeyPrefix: string): Promise<JobUnit[]> {
  const result = await query<JobUnit>(
    'SELECT * FROM job_units WHERE normalized_key LIKE $1 ORDER BY display_label ASC LIMIT 20',
    [`${normalizedKeyPrefix}%`]
  )
  return result.rows
}

export async function getUnitByNormalizedKey(normalizedKey: string): Promise<JobUnit | null> {
  const result = await query<JobUnit>(
    'SELECT * FROM job_units WHERE normalized_key = $1',
    [normalizedKey]
  )
  return result.rows[0] ?? null
}

export async function createUnit(displayLabel: string, normalizedKey: string): Promise<JobUnit> {
  const result = await query<JobUnit>(
    `INSERT INTO job_units (display_label, normalized_key)
     VALUES ($1, $2)
     ON CONFLICT (normalized_key) DO UPDATE SET display_label = job_units.display_label
     RETURNING *`,
    [displayLabel, normalizedKey]
  )
  return result.rows[0]
}
