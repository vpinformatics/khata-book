import { query } from './query'
import { AuditLog, AuditAction } from '@/types'
import { PoolClient } from 'pg'

export async function logAudit(
  data: {
    entity_name: string
    entity_id: string
    action: AuditAction
    old_value?: Record<string, unknown> | null
    new_value?: Record<string, unknown> | null
    user_id: string
  },
  client?: PoolClient
): Promise<void> {
  const sql = `
    INSERT INTO audit_log
      (entity_name, entity_id, action, old_value, new_value, user_id)
    VALUES ($1, $2, $3, $4, $5, $6)`
  const params = [
    data.entity_name,
    data.entity_id,
    data.action,
    data.old_value ? JSON.stringify(data.old_value) : null,
    data.new_value ? JSON.stringify(data.new_value) : null,
    data.user_id,
  ]
  if (client) {
    await client.query(sql, params)
  } else {
    await query(sql, params)
  }
}

export async function getAuditLog(
  entityName: string,
  entityId: string
): Promise<AuditLog[]> {
  const result = await query<AuditLog>(
    `SELECT * FROM audit_log
     WHERE entity_name = $1 AND entity_id = $2
     ORDER BY created_at DESC`,
    [entityName, entityId]
  )
  return result.rows
}
