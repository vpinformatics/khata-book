import pool from './pool'
import { QueryResult, QueryResultRow } from 'pg'

export async function query<T extends QueryResultRow>(
  sql: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const client = await pool.connect()
  try {
    return await client.query<T>(sql, params)
  } finally {
    client.release()
  }
}

export async function transaction<T>(
  fn: (client: import('pg').PoolClient) => Promise<T>
): Promise<T> {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }
}
