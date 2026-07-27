import { Pool, types } from 'pg'

if (!process.env.DATABASE_URL) {
  throw new Error('DATABASE_URL environment variable is not set')
}

// pg returns BIGINT (OID 20) columns as strings by default to avoid precision
// loss above 2^53. All our _paise columns are BIGINT but well within that
// range, and JS-side code (e.g. summing amount_paise across line items)
// expects numbers — a string here silently turns "+" into concatenation.
types.setTypeParser(20, (val: string) => parseInt(val, 10))

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 10,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000,
})

export default pool
