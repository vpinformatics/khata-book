import { query } from './query'
import { TaxRate } from '@/types'

export async function getAllActiveTaxRates(): Promise<TaxRate[]> {
  const result = await query<TaxRate>(
    'SELECT * FROM tax_rates WHERE is_active = true ORDER BY type ASC, rate_percent ASC'
  )
  return result.rows
}
