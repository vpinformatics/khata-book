'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  createJobSchema,
  updateJobSchema,
  updateJobStatusSchema,
  createJobItemSchema,
  updateJobItemSchema,
  createJobCommentSchema,
  updateJobCommentSchema,
} from '@/lib/validators/jobs.schema'
import { createJobWithNumber, addJobItem } from '@/lib/services/jobs.service'
import { updateJob, updateJobStatus } from '@/lib/db/jobs.repo'
import { updateJobItem, deleteJobItem, getJobItemById } from '@/lib/db/job-items.repo'
import { createJobComment, updateJobComment } from '@/lib/db/job-comments.repo'
import { findOrCreateUnit } from '@/lib/services/job-units.service'
import { logAudit } from '@/lib/db/audit.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const SYSTEM_USER = 'system'

export type JobActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

// ── Create job ───────────────────────────────────────────────────────────────

function parseCreateJobFormData(formData: FormData) {
  const quotedRupees = formData.get('quoted_amount_rupees') as string
  return {
    firm_id: formData.get('firm_id') as string,
    party_id: formData.get('party_id') as string,
    date_received: formData.get('date_received') as string,
    site_location: (formData.get('site_location') as string) || null,
    quoted_amount_paise: quotedRupees ? Math.round(parseFloat(quotedRupees) * 100) : null,
  }
}

export async function createJobAction(
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseCreateJobFormData(formData)

  logger.info({ ...ctx, action: 'createJobAction', payload: raw, message: 'createJobAction started' })

  const parsed = createJobSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createJobAction', duration: Date.now() - start, response: { errors }, message: 'createJobAction — validation failed' })
    return { errors }
  }

  let job
  try {
    job = await createJobWithNumber(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'createJobAction', duration: Date.now() - start, error: serializeError(err), message: 'createJobAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'createJobAction', duration: Date.now() - start, response: { jobId: job.id, jobNo: job.job_no }, message: 'createJobAction — created' })

  revalidatePath('/jobs')
  redirect(`/jobs/${job.id}`)
}

// ── Update job details ──────────────────────────────────────────────────────

export async function updateJobAction(
  id: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const quotedRupees = formData.get('quoted_amount_rupees') as string
  const raw = {
    date_received: formData.get('date_received') as string,
    site_location: (formData.get('site_location') as string) || null,
    quoted_amount_paise: quotedRupees ? Math.round(parseFloat(quotedRupees) * 100) : null,
  }

  logger.info({ ...ctx, action: 'updateJobAction', payload: { id, ...raw }, message: 'updateJobAction started' })

  const parsed = updateJobSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'updateJobAction', duration: Date.now() - start, response: { errors }, message: 'updateJobAction — validation failed' })
    return { errors }
  }

  let updated
  try {
    updated = await updateJob(id, {
      date_received: new Date(parsed.data.date_received) as unknown as Date,
      site_location: parsed.data.site_location ?? null,
      quoted_amount_paise: parsed.data.quoted_amount_paise ?? null,
    }, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'updateJobAction', duration: Date.now() - start, error: serializeError(err), message: 'updateJobAction — error' })
    throw err
  }

  if (!updated) return { message: 'Job not found.' }

  await logAudit({
    entity_name: 'jobs',
    entity_id: id,
    action: 'update',
    new_value: updated as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'updateJobAction', duration: Date.now() - start, response: { jobId: id }, message: 'updateJobAction — updated' })

  revalidatePath(`/jobs/${id}`)
  redirect(`/jobs/${id}`)
}

// ── Update status ────────────────────────────────────────────────────────────

export async function updateJobStatusAction(
  id: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = { status: formData.get('status') as string }

  const parsed = updateJobStatusSchema.safeParse(raw)
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors }
  }

  let updated
  try {
    updated = await updateJobStatus(id, parsed.data.status, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'updateJobStatusAction', duration: Date.now() - start, error: serializeError(err), message: 'updateJobStatusAction — error' })
    throw err
  }

  if (!updated) return { message: 'Job not found.' }

  await logAudit({
    entity_name: 'jobs',
    entity_id: id,
    action: 'update',
    new_value: { status: updated.status },
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'updateJobStatusAction', duration: Date.now() - start, response: { jobId: id, status: updated.status }, message: 'updateJobStatusAction — updated' })

  revalidatePath(`/jobs/${id}`)
  return { message: undefined }
}

// ── Add item ─────────────────────────────────────────────────────────────────

export async function addJobItemAction(
  jobId: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const rateRupees = formData.get('rate_rupees') as string
  const amountRupees = formData.get('amount_rupees') as string
  const quantity = formData.get('quantity') as string

  const raw = {
    job_id: jobId,
    item: formData.get('item') as string,
    unit_label: (formData.get('unit_label') as string) || null,
    quantity: quantity ? parseFloat(quantity) : 1,
    rate_paise: rateRupees ? Math.round(parseFloat(rateRupees) * 100) : null,
    amount_paise: amountRupees ? Math.round(parseFloat(amountRupees) * 100) : NaN,
  }

  logger.info({ ...ctx, action: 'addJobItemAction', payload: raw, message: 'addJobItemAction started' })

  const parsed = createJobItemSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'addJobItemAction', duration: Date.now() - start, response: { errors }, message: 'addJobItemAction — validation failed' })
    return { errors }
  }

  try {
    await addJobItem(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'addJobItemAction', duration: Date.now() - start, error: serializeError(err), message: 'addJobItemAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'addJobItemAction', duration: Date.now() - start, message: 'addJobItemAction — item added' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}

// ── Update item ──────────────────────────────────────────────────────────────

export async function updateJobItemAction(
  jobId: string,
  itemId: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const rateRupees = formData.get('rate_rupees') as string
  const amountRupees = formData.get('amount_rupees') as string
  const quantity = formData.get('quantity') as string
  const unitLabel = (formData.get('unit_label') as string) || null

  const raw = {
    item: formData.get('item') as string,
    unit_label: unitLabel,
    quantity: quantity ? parseFloat(quantity) : NaN,
    rate_paise: rateRupees ? Math.round(parseFloat(rateRupees) * 100) : null,
    amount_paise: amountRupees ? Math.round(parseFloat(amountRupees) * 100) : NaN,
  }

  logger.info({ ...ctx, action: 'updateJobItemAction', payload: { itemId, ...raw }, message: 'updateJobItemAction started' })

  const parsed = updateJobItemSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'updateJobItemAction', duration: Date.now() - start, response: { errors }, message: 'updateJobItemAction — validation failed' })
    return { errors }
  }

  const existing = await getJobItemById(itemId)
  if (!existing) return { message: 'Item not found.' }
  if (existing.bill_id) return { message: 'This item has already been billed and can no longer be edited.' }

  const unit = parsed.data.unit_label?.trim() ? await findOrCreateUnit(parsed.data.unit_label.trim()) : null

  let updated
  try {
    updated = await updateJobItem(itemId, {
      item: parsed.data.item,
      unit_id: unit?.id ?? null,
      quantity: parsed.data.quantity,
      rate_paise: parsed.data.rate_paise ?? null,
      amount_paise: parsed.data.amount_paise,
    })
  } catch (err) {
    logger.error({ ...ctx, action: 'updateJobItemAction', duration: Date.now() - start, error: serializeError(err), message: 'updateJobItemAction — error' })
    throw err
  }

  if (!updated) return { message: 'Item could not be updated — it may have just been billed.' }

  await logAudit({
    entity_name: 'job_items',
    entity_id: itemId,
    action: 'update',
    old_value: existing as unknown as Record<string, unknown>,
    new_value: updated as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'updateJobItemAction', duration: Date.now() - start, message: 'updateJobItemAction — updated' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}

// ── Delete item ──────────────────────────────────────────────────────────────

export async function deleteJobItemAction(jobId: string, itemId: string): Promise<void> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const existing = await getJobItemById(itemId)
  if (!existing || existing.bill_id) {
    logger.warn({ ...ctx, action: 'deleteJobItemAction', duration: Date.now() - start, message: 'deleteJobItemAction — item not found or already billed' })
    return
  }

  try {
    await deleteJobItem(itemId)
  } catch (err) {
    logger.error({ ...ctx, action: 'deleteJobItemAction', duration: Date.now() - start, error: serializeError(err), message: 'deleteJobItemAction — error' })
    throw err
  }

  await logAudit({
    entity_name: 'job_items',
    entity_id: itemId,
    action: 'delete',
    old_value: existing as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'deleteJobItemAction', duration: Date.now() - start, message: 'deleteJobItemAction — deleted' })

  revalidatePath(`/jobs/${jobId}`)
}

// ── Add comment ──────────────────────────────────────────────────────────────

export async function addJobCommentAction(
  jobId: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = { job_id: jobId, comment: formData.get('comment') as string }

  const parsed = createJobCommentSchema.safeParse(raw)
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors }
  }

  try {
    await createJobComment({ ...parsed.data, created_by: SYSTEM_USER })
  } catch (err) {
    logger.error({ ...ctx, action: 'addJobCommentAction', duration: Date.now() - start, error: serializeError(err), message: 'addJobCommentAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'addJobCommentAction', duration: Date.now() - start, message: 'addJobCommentAction — comment added' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}

// ── Update comment ───────────────────────────────────────────────────────────

export async function updateJobCommentAction(
  jobId: string,
  commentId: string,
  _prev: JobActionState,
  formData: FormData
): Promise<JobActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = { comment: formData.get('comment') as string }

  const parsed = updateJobCommentSchema.safeParse(raw)
  if (!parsed.success) {
    return { errors: parsed.error.flatten().fieldErrors }
  }

  let updated
  try {
    updated = await updateJobComment(commentId, parsed.data.comment)
  } catch (err) {
    logger.error({ ...ctx, action: 'updateJobCommentAction', duration: Date.now() - start, error: serializeError(err), message: 'updateJobCommentAction — error' })
    throw err
  }

  if (!updated) return { message: 'Comment not found.' }

  await logAudit({
    entity_name: 'job_comments',
    entity_id: commentId,
    action: 'update',
    new_value: updated as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'updateJobCommentAction', duration: Date.now() - start, message: 'updateJobCommentAction — updated' })

  revalidatePath(`/jobs/${jobId}`)
  return { message: undefined }
}
