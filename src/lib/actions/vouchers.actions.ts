'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import {
  createVoucherSchema,
  updateVoucherFullSchema,
  updateVoucherRestrictedSchema,
} from '@/lib/validators/vouchers.schema'
import {
  createVoucherWithBalance,
  updateVoucherInWindow,
  softDeleteAndRecalculate,
  isWithinEditWindow,
} from '@/lib/services/vouchers.service'
import { getVoucherById } from '@/lib/db/vouchers.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const SYSTEM_USER = 'system'

export type VoucherActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

function parseCreateFormData(formData: FormData) {
  const amountRupees = parseFloat(formData.get('amount_rupees') as string)
  return {
    firm_id: formData.get('firm_id') as string,
    party_id: (formData.get('party_id') as string) || null,
    date: formData.get('date') as string,
    type: formData.get('type') as string,
    entry_type: formData.get('entry_type') as string,
    amount_paise: isNaN(amountRupees) ? 0 : Math.round(amountRupees * 100),
    narration: (formData.get('narration') as string) || null,
  }
}

// ── Create ────────────────────────────────────────────────────────────────────

export async function createVoucherAction(
  _prev: VoucherActionState,
  formData: FormData
): Promise<VoucherActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseCreateFormData(formData)

  logger.info({ ...ctx, action: 'createVoucherAction', payload: raw, message: 'createVoucherAction started' })

  const parsed = createVoucherSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createVoucherAction', duration: Date.now() - start, response: { errors }, message: 'createVoucherAction — validation failed' })
    return { errors }
  }

  let voucher
  try {
    voucher = await createVoucherWithBalance(parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'createVoucherAction', duration: Date.now() - start, error: serializeError(err), message: 'createVoucherAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'createVoucherAction', duration: Date.now() - start, response: { voucherId: voucher.id, voucherNo: voucher.voucher_no }, message: 'createVoucherAction — created' })

  revalidatePath('/vouchers')
  redirect('/vouchers')
}

// ── Update ────────────────────────────────────────────────────────────────────

export async function updateVoucherAction(
  id: string,
  _prev: VoucherActionState,
  formData: FormData
): Promise<VoucherActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  logger.info({ ...ctx, action: 'updateVoucherAction', payload: { id }, message: 'updateVoucherAction started' })

  const existing = await getVoucherById(id)
  if (!existing) {
    return { message: 'Voucher not found.' }
  }

  const withinWindow = isWithinEditWindow(existing.created_at)

  let result
  try {
    if (withinWindow) {
      const amountRupees = parseFloat(formData.get('amount_rupees') as string)
      const raw = {
        date: formData.get('date') as string,
        type: formData.get('type') as string,
        entry_type: formData.get('entry_type') as string,
        amount_paise: isNaN(amountRupees) ? 0 : Math.round(amountRupees * 100),
        narration: (formData.get('narration') as string) || null,
        party_id: (formData.get('party_id') as string) || null,
      }
      const parsed = updateVoucherFullSchema.safeParse(raw)
      if (!parsed.success) {
        return { errors: parsed.error.flatten().fieldErrors }
      }
      result = await updateVoucherInWindow(id, parsed.data, SYSTEM_USER)
    } else {
      const raw = {
        date: formData.get('date') as string,
        narration: (formData.get('narration') as string) || null,
      }
      const parsed = updateVoucherRestrictedSchema.safeParse(raw)
      if (!parsed.success) {
        return { errors: parsed.error.flatten().fieldErrors }
      }
      result = await updateVoucherInWindow(id, parsed.data, SYSTEM_USER)
    }
  } catch (err) {
    logger.error({ ...ctx, action: 'updateVoucherAction', duration: Date.now() - start, error: serializeError(err), message: 'updateVoucherAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'updateVoucherAction', duration: Date.now() - start, response: { voucherId: id, wasRestricted: result.wasRestricted }, message: 'updateVoucherAction — updated' })

  revalidatePath('/vouchers')
  redirect('/vouchers')
}

// ── Delete ────────────────────────────────────────────────────────────────────

export async function deleteVoucherAction(id: string): Promise<void> {
  const ctx = await getRequestContext()
  const start = Date.now()

  logger.info({ ...ctx, action: 'deleteVoucherAction', payload: { id }, message: 'deleteVoucherAction started' })

  try {
    await softDeleteAndRecalculate(id, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'deleteVoucherAction', duration: Date.now() - start, error: serializeError(err), message: 'deleteVoucherAction — error' })
    throw err
  }

  logger.info({ ...ctx, action: 'deleteVoucherAction', duration: Date.now() - start, message: 'deleteVoucherAction — deleted, balances recalculated' })

  revalidatePath('/vouchers')
}
