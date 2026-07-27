'use server'

import { revalidatePath } from 'next/cache'
import { createJobAdvanceSchema, updateJobAdvanceSchema } from '@/lib/validators/jobs.schema'
import { createJobAdvance } from '@/lib/services/job-advances.service'
import { updateJobAdvanceDetails } from '@/lib/db/job-advances.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const SYSTEM_USER = 'system'

export type JobAdvanceActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

export async function createJobAdvanceAction(
  jobId: string,
  firmId: string,
  partyId: string,
  _prev: JobAdvanceActionState,
  formData: FormData
): Promise<JobAdvanceActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const amountRupees = formData.get('amount_rupees') as string
  const raw = {
    job_id: jobId,
    firm_id: firmId,
    party_id: partyId,
    date: formData.get('date') as string,
    amount_paise: amountRupees ? Math.round(parseFloat(amountRupees) * 100) : NaN,
    transaction_mode: (formData.get('transaction_mode') as string) || null,
    transaction_details: (formData.get('transaction_details') as string) || null,
    comments: (formData.get('comments') as string) || null,
  }

  logger.info({ ...ctx, action: 'createJobAdvanceAction', payload: raw, message: 'createJobAdvanceAction started' })

  const parsed = createJobAdvanceSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createJobAdvanceAction', duration: Date.now() - start, response: { errors }, message: 'createJobAdvanceAction — validation failed' })
    return { errors }
  }

  try {
    await createJobAdvance(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'createJobAdvanceAction', duration: Date.now() - start, error: serializeError(err), message: 'createJobAdvanceAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'createJobAdvanceAction', duration: Date.now() - start, message: 'createJobAdvanceAction — created' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}

// ── Update advance details (transaction mode/details/comments only — amount and
// date stay fixed since they're already reflected in a posted voucher) ────────

export async function updateJobAdvanceAction(
  jobId: string,
  advanceId: string,
  _prev: JobAdvanceActionState,
  formData: FormData
): Promise<JobAdvanceActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const raw = {
    transaction_mode: (formData.get('transaction_mode') as string) || null,
    transaction_details: (formData.get('transaction_details') as string) || null,
    comments: (formData.get('comments') as string) || null,
  }

  const parsed = updateJobAdvanceSchema.safeParse(raw)
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors }
  }

  let updated
  try {
    updated = await updateJobAdvanceDetails(advanceId, {
      transaction_mode: parsed.data.transaction_mode ?? null,
      transaction_details: parsed.data.transaction_details ?? null,
      comments: parsed.data.comments ?? null,
    }, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'updateJobAdvanceAction', duration: Date.now() - start, error: serializeError(err), message: 'updateJobAdvanceAction — error' })
    throw err
  }

  if (!updated) return { message: 'Advance not found.' }

  await logAudit({
    entity_name: 'job_advances',
    entity_id: advanceId,
    action: 'update',
    new_value: updated as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'updateJobAdvanceAction', duration: Date.now() - start, message: 'updateJobAdvanceAction — updated' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}
