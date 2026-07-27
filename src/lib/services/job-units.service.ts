import { getUnitByNormalizedKey, createUnit, searchUnits } from '@/lib/db/job-units.repo'
import { JobUnit } from '@/types'

export function normalizeUnit(input: string): string {
  return input.trim().toLowerCase().replace(/[._-]+/g, ' ').replace(/\s+/g, ' ')
}

export async function findOrCreateUnit(displayLabel: string): Promise<JobUnit> {
  const normalizedKey = normalizeUnit(displayLabel)
  const existing = await getUnitByNormalizedKey(normalizedKey)
  if (existing) return existing
  return createUnit(displayLabel.trim(), normalizedKey)
}

export async function suggestUnits(query: string): Promise<JobUnit[]> {
  return searchUnits(normalizeUnit(query))
}
