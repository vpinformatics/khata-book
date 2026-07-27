import pool from './pool'
import { QueryResult, QueryResultRow } from 'pg'
import { logger, serializeError, SLOW_QUERY_MS } from '@/lib/logger'

export async function query<T extends QueryResultRow>(
  sql: string,
  params?: unknown[]
): Promise<QueryResult<T>> {
  const start = Date.now()
  const client = await pool.connect()
  try {
    const result = await client.query<T>(sql, params)
    const duration = Date.now() - start
    if (duration > SLOW_QUERY_MS) {
      logger.warn({
        reqId: 'db',
        ip: null,
        user: null,
        duration,
        message: `Slow query detected (${duration}ms)`,
        payload: { sql: sql.trim().slice(0, 200) },
      })
    }
    return result
  } catch (err) {
    logger.error({
      reqId: 'db',
      ip: null,
      user: null,
      duration: Date.now() - start,
      error: serializeError(err),
      message: 'DB query failed',
      payload: { sql: sql.trim().slice(0, 200) },
    })
    throw err
  } finally {
    client.release()
  }
}

export async function transaction<T>(
  fn: (client: import('pg').PoolClient) => Promise<T>
): Promise<T> {
  const start = Date.now()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch (err) {
    await client.query('ROLLBACK')
    logger.error({
      reqId: 'db',
      ip: null,
      user: null,
      duration: Date.now() - start,
      error: serializeError(err),
      message: 'DB transaction failed — rolled back',
    })
    throw err
  } finally {
    client.release()
  }
}
