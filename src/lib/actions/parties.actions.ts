'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'
import { createPartySchema, updatePartySchema, setOpeningBalanceSchema } from '@/lib/validators/parties.schema'
import { createParty, updateParty, getPartyById } from '@/lib/db/parties.repo'
import { upsertOpeningBalance } from '@/lib/db/party-firm-balances.repo'
import { logAudit } from '@/lib/db/audit.repo'
import { logger, serializeError } from '@/lib/logger'
import { getRequestContext } from '@/lib/logger/request-context'

const ENTITY = 'parties'
const SYSTEM_USER = 'system'

export type PartyActionState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

function parseFormData(formData: FormData) {
  return {
    name: formData.get('name') as string,
    contact: (formData.get('contact') as string) || null,
    address: (formData.get('address') as string) || null,
  }
}

// ── Create ───────────────────────────────────────────────────────────────────

export async function createPartyAction(
  _prev: PartyActionState,
  formData: FormData
): Promise<PartyActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseFormData(formData)

  logger.info({ ...ctx, action: 'createPartyAction', payload: raw, message: 'createPartyAction started' })

  const parsed = createPartySchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'createPartyAction', duration: Date.now() - start, response: { errors }, message: 'createPartyAction — validation failed' })
    return { errors }
  }

  let party
  try {
    party = await createParty({
      ...parsed.data,
      contact: parsed.data.contact ?? null,
      address: parsed.data.address ?? null,
      created_by: SYSTEM_USER,
      updated_by: SYSTEM_USER,
    })
  } catch (err) {
    logger.error({ ...ctx, action: 'createPartyAction', duration: Date.now() - start, error: serializeError(err), message: 'createPartyAction — DB error' })
    throw err
  }

  await logAudit({
    entity_name: ENTITY,
    entity_id: party.id,
    action: 'create',
    new_value: party as unknown as Record<string, unknown>,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'createPartyAction', duration: Date.now() - start, response: { partyId: party.id, name: party.name }, message: 'createPartyAction — party created' })

  revalidatePath('/parties')
  redirect('/parties')
}

// ── Update ───────────────────────────────────────────────────────────────────

export async function updatePartyAction(
  id: string,
  _prev: PartyActionState,
  formData: FormData
): Promise<PartyActionState> {
  const ctx = await getRequestContext()
  const start = Date.now()
  const raw = parseFormData(formData)

  logger.info({ ...ctx, action: 'updatePartyAction', payload: { id, ...raw }, message: 'updatePartyAction started' })

  const existing = await getPartyById(id)
  if (!existing) {
    logger.warn({ ...ctx, action: 'updatePartyAction', duration: Date.now() - start, message: `updatePartyAction — party not found: ${id}` })
    return { message: 'Party not found.' }
  }

  const parsed = updatePartySchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'updatePartyAction', duration: Date.now() - start, response: { errors }, message: 'updatePartyAction — validation failed' })
    return { errors }
  }

  let updated
  try {
    updated = await updateParty(id, parsed.data, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'updatePartyAction', duration: Date.now() - start, error: serializeError(err), message: 'updatePartyAction — DB error' })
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

  logger.info({ ...ctx, action: 'updatePartyAction', duration: Date.now() - start, response: { partyId: id }, message: 'updatePartyAction — party updated' })

  revalidatePath('/parties')
  redirect('/parties')
}

// ── Set opening balance (per firm) ──────────────────────────────────────────

export type SetOpeningBalanceState = {
  errors?: Partial<Record<string, string[]>>
  message?: string
} | null

export async function setPartyOpeningBalanceAction(
  partyId: string,
  _prev: SetOpeningBalanceState,
  formData: FormData
): Promise<SetOpeningBalanceState> {
  const ctx = await getRequestContext()
  const start = Date.now()

  const firmId = formData.get('firm_id') as string
  const openingRupees = formData.get('opening_balance_rupees')
  const raw = {
    party_id: partyId,
    firm_id: firmId,
    opening_balance_paise: openingRupees ? Math.round(Number(openingRupees) * 100) : 0,
  }

  logger.info({ ...ctx, action: 'setPartyOpeningBalanceAction', payload: raw, message: 'setPartyOpeningBalanceAction started' })

  const parsed = setOpeningBalanceSchema.safeParse(raw)
  if (!parsed.success) {
    const errors = parsed.error.flatten().fieldErrors
    logger.warn({ ...ctx, action: 'setPartyOpeningBalanceAction', duration: Date.now() - start, response: { errors }, message: 'setPartyOpeningBalanceAction — validation failed' })
    return { errors }
  }

  try {
    await upsertOpeningBalance(parsed.data.party_id, parsed.data.firm_id, parsed.data.opening_balance_paise, SYSTEM_USER)
  } catch (err) {
    logger.error({ ...ctx, action: 'setPartyOpeningBalanceAction', duration: Date.now() - start, error: serializeError(err), message: 'setPartyOpeningBalanceAction — DB error' })
    throw err
  }

  await logAudit({
    entity_name: 'party_firm_balances',
    entity_id: `${parsed.data.party_id}:${parsed.data.firm_id}`,
    action: 'update',
    new_value: parsed.data,
    user_id: SYSTEM_USER,
  })

  logger.info({ ...ctx, action: 'setPartyOpeningBalanceAction', duration: Date.now() - start, message: 'setPartyOpeningBalanceAction — balance set' })

  revalidatePath(`/parties/${partyId}/edit`)
  return { message: undefined }
}
