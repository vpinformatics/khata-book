'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createJobBillSchema } from '@/lib/validators/jobs.schema'
import { createJobBill, deleteJobBillWithReversal } from '@/lib/services/job-bills.service'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const SYSTEM_USER = 'system'

export type JobBillActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

export async function createJobBillAction(
  jobId: string,
  firmId: string,
  partyId: string,
  _prev: JobBillActionState,
  formData: FormData
): Promise<JobBillActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const amountRupees = formData.get('amount_rupees') as string
  const raw = {
    job_id: jobId,
    firm_id: firmId,
    party_id: partyId,
    bill_type: formData.get('bill_type') as string,
    date: formData.get('date') as string,
    amount_paise: amountRupees ? Math.round(parseFloat(amountRupees) * 100) : NaN,
    notes: (formData.get('notes') as string) || null,
    selectedItemIds: formData.getAll('item_ids') as string[],
  }

  logger.info({ ...ctx, action: 'createJobBillAction', payload: raw, message: 'createJobBillAction started' })

  const parsed = createJobBillSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createJobBillAction', duration: Date.now() - start, response: { errors }, message: 'createJobBillAction — validation failed' })
    return { errors }
  }

  let bill
  try {
    bill = await createJobBill(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'createJobBillAction', duration: Date.now() - start, error: serializeError(err), message: 'createJobBillAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'createJobBillAction', duration: Date.now() - start, response: { billId: bill.id, billNo: bill.bill_no }, message: 'createJobBillAction — created' })

  revalidatePath(`/jobs/${jobId}`)
  revalidatePath('/invoices')
  redirect(`/jobs/${jobId}`)
}

export async function deleteJobBillAction(jobId: string, billId: string): Promise<void> {
  const ctx = await getRequestContext()
  const start = Date.now()

  logger.info({ ...ctx, action: 'deleteJobBillAction', payload: { jobId, billId }, message: 'deleteJobBillAction started' })

  try {
    await deleteJobBillWithReversal(billId, jobId, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'deleteJobBillAction', duration: Date.now() - start, error: serializeError(err), message: 'deleteJobBillAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'deleteJobBillAction', duration: Date.now() - start, message: 'deleteJobBillAction — deleted' })

  revalidatePath(`/jobs/${jobId}`)
  revalidatePath('/invoices')
}
