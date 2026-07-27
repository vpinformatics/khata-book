import { z } from 'zod'

export const createPartySchema = z.object({
  name: z.string().min(1, 'Party name is required').max(200),
  contact: z.string().max(100).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
})

export const updatePartySchema = createPartySchema.partial()

export const setOpeningBalanceSchema = z.object({
  party_id: z.string().uuid(),
  firm_id: z.string().uuid(),
  opening_balance_paise: z.number().int(),
})

export type CreatePartyInput = z.infer<typeof createPartySchema>
export type UpdatePartyInput = z.infer<typeof updatePartySchema>
export type SetOpeningBalanceInput = z.infer<typeof setOpeningBalanceSchema>
