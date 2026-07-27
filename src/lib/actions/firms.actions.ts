'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createFirmSchema, updateFirmSchema } from '@/lib/validators/firms.schema'
import { createFirm, updateFirm, getFirmById } from '@/lib/db/firms.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'
import { getCurrentFinancialYear } from '@/lib/utils/financial-year'

const ENTITY = 'firms'
const SYSTEM_USER = 'system'

export type FirmActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

function isUniqueViolation(err: unknown, constraintName: string): boolean {
  return (
    typeof err === 'object' &&
    err !== null &&
    (err as { code?: string }).code === '23505' &&
    (err as { constraint?: string }).constraint === constraintName
  )
}

function parseFormData(formData: FormData) {
  return {
    name: formData.get('name') as string,
    msme_reg_no: (formData.get('msme_reg_no') as string) || null,
    address: (formData.get('address') as string) || null,
    priority_sequence: Number(formData.get('priority_sequence')),
    threshold_paise: Math.round(Number(formData.get('threshold_rupees')) * 100),
    status: formData.get('status') as 'active' | 'inactive',
  }
}

// ── Create ───────────────────────────────────────────────────────────────────

export async function createFirmAction(
  _prev: FirmActionState,
  formData: FormData
): Promise<FirmActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseFormData(formData)

  logger.info({
    ...ctx,
    action: 'createFirmAction',
    payload: raw,
    message: 'createFirmAction started',
  })

  const parsed = createFirmSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({
      ...ctx,
      action: 'createFirmAction',
      duration: Date.now() - start,
      response: { errors },
      message: 'createFirmAction — validation failed',
    })
    return { errors }
  }

  let firm
  try {
    firm = await createFirm({
      ...parsed.data,
      msme_reg_no: parsed.data.msme_reg_no ?? null,
      address: parsed.data.address ?? null,
      financial_year_turnover_paise: 0,
      turnover_financial_year: getCurrentFinancialYear(),
    })
  } catch (err) {
    if (isUniqueViolation(err, 'firms_priority_sequence_key')) {
      const errors = { priority_sequence: ['This priority number is already assigned to another firm.'] }
      logger.warn({ ...ctx, action: 'createFirmAction', duration: Date.now() - start, response: { errors }, message: 'createFirmAction — duplicate priority_sequence' })
      return { errors }
    }
    logger.error({ ...ctx, action: 'createFirmAction', duration: Date.now() - start, error: serializeError(err), message: 'createFirmAction — unhandled DB error' })
    throw err
  }

  await logAudit({
    entity_name: ENTITY,
    entity_id: firm.id,
    action: 'create',
    new_value: firm as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({
    ...ctx,
    action: 'createFirmAction',
    duration: Date.now() - start,
    response: { firmId: firm.id, name: firm.name },
    message: 'createFirmAction — firm created successfully',
  })

  revalidatePath('/firms')
  revalidatePath('/')
  redirect('/firms')
}

// ── Update ───────────────────────────────────────────────────────────────────

export async function updateFirmAction(
  id: string,
  _prev: FirmActionState,
  formData: FormData
): Promise<FirmActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseFormData(formData)

  logger.info({
    ...ctx,
    action: 'updateFirmAction',
    payload: { id, ...raw },
    message: 'updateFirmAction started',
  })

  const existing = await getFirmById(id)
  if (!existing) {
    logger.warn({ ...ctx, action: 'updateFirmAction', duration: Date.now() - start, message: `updateFirmAction — firm not found: ${id}` })
    return { message: 'Firm not found.' }
  }

  const parsed = updateFirmSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'updateFirmAction', duration: Date.now() - start, response: { errors }, message: 'updateFirmAction — validation failed' })
    return { errors }
  }

  let updated
  try {
    updated = await updateFirm(id, parsed.data)
  } catch (err) {
    if (isUniqueViolation(err, 'firms_priority_sequence_key')) {
      const errors = { priority_sequence: ['This priority number is already assigned to another firm.'] }
      logger.warn({ ...ctx, action: 'updateFirmAction', duration: Date.now() - start, response: { errors }, message: 'updateFirmAction — duplicate priority_sequence' })
      return { errors }
    }
    logger.error({ ...ctx, action: 'updateFirmAction', duration: Date.now() - start, error: serializeError(err), message: 'updateFirmAction — unhandled DB error' })
    throw err
  }

  await logAudit({
    entity_name: ENTITY,
    entity_id: id,
    action: 'update',
    old_value: existing as unknown as Record<string, unknown>,
    new_value: updated as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({
    ...ctx,
    action: 'updateFirmAction',
    duration: Date.now() - start,
    response: { firmId: id, name: updated.name },
    message: 'updateFirmAction — firm updated successfully',
  })

  revalidatePath('/firms')
  revalidatePath('/')
  redirect('/firms')
}
