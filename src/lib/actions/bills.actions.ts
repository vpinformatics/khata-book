'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createBillSchema, updateBillSchema } from '@/lib/validators/bills.schema'
import { createBillWithTotals, updateBillWithTotals } from '@/lib/services/bills.service'
import { getBillById, softDeleteBill } from '@/lib/db/bills.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const SYSTEM_USER = 'system'

export type BillActionState = {
  errors?: Partial<Record<string, string[]>> & { line_items?: string[] }
  message?: string
} | null

function parseLineItems(formData: FormData) {
  const descriptions = formData.getAll('li_description') as string[]
  const quantities = formData.getAll('li_quantity') as string[]
  const rates = formData.getAll('li_rate_rupees') as string[]
  const taxPercents = formData.getAll('li_tax_rate_percent') as string[]

  return descriptions
    .map((description, i) => ({
      description,
      quantity: parseFloat(quantities[i]),
      rate_paise: Math.round((parseFloat(rates[i]) || 0) * 100),
      tax_rate_percent: parseFloat(taxPercents[i]) || 0,
    }))
    .filter((li) => li.description.trim().length > 0)
}

function parseCommonFormData(formData: FormData) {
  return {
    vendor_bill_no: (formData.get('vendor_bill_no') as string) || null,
    date: formData.get('date') as string,
    tax_type: formData.get('tax_type') as string,
    attachment_url: (formData.get('attachment_url') as string) || null,
    line_items: parseLineItems(formData),
  }
}

// ── Create ───────────────────────────────────────────────────────────────────

export async function createBillAction(
  _prev: BillActionState,
  formData: FormData
): Promise<BillActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = {
    firm_id: formData.get('firm_id') as string,
    party_id: formData.get('party_id') as string,
    ...parseCommonFormData(formData),
  }

  logger.info({ ...ctx, action: 'createBillAction', payload: raw, message: 'createBillAction started' })

  const parsed = createBillSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createBillAction', duration: Date.now() - start, response: { errors }, message: 'createBillAction — validation failed' })
    return { errors }
  }

  let bill
  try {
    bill = await createBillWithTotals(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'createBillAction', duration: Date.now() - start, error: serializeError(err), message: 'createBillAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'createBillAction', duration: Date.now() - start, response: { billId: bill.id, billNo: bill.bill_no }, message: 'createBillAction — created' })

  revalidatePath('/bills')
  redirect(`/bills/${bill.id}`)
}

// ── Update ───────────────────────────────────────────────────────────────────

export async function updateBillAction(
  id: string,
  _prev: BillActionState,
  formData: FormData
): Promise<BillActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseCommonFormData(formData)

  logger.info({ ...ctx, action: 'updateBillAction', payload: { id, ...raw }, message: 'updateBillAction started' })

  const existing = await getBillById(id)
  if (!existing) {
    return { message: 'Bill not found.' }
  }

  const parsed = updateBillSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'updateBillAction', duration: Date.now() - start, response: { errors }, message: 'updateBillAction — validation failed' })
    return { errors }
  }

  let updated
  try {
    updated = await updateBillWithTotals(id, parsed.data, existing, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'updateBillAction', duration: Date.now() - start, error: serializeError(err), message: 'updateBillAction — error' })
    throw err
  }

  if (!updated) return { message: 'Bill not found.' }

  logger.info({ ...ctx, action: 'updateBillAction', duration: Date.now() - start, response: { billId: id }, message: 'updateBillAction — updated' })

  revalidatePath('/bills')
  revalidatePath(`/bills/${id}`)
  redirect(`/bills/${id}`)
}

// ── Delete ───────────────────────────────────────────────────────────────────

export async function deleteBillAction(id: string): Promise<void> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const existing = await getBillById(id)
  if (!existing) return

  try {
    await softDeleteBill(id, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'deleteBillAction', duration: Date.now() - start, error: serializeError(err), message: 'deleteBillAction — error' })
    throw err
  }

  await logAudit({
    entity_name: 'bills',
    entity_id: id,
    action: 'delete',
    old_value: existing as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'deleteBillAction', duration: Date.now() - start, message: 'deleteBillAction — deleted' })

  revalidatePath('/bills')
}
