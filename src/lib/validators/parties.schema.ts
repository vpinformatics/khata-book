import { z } from 'zod'

export const createPartySchema = z.object({
  firm_id: z.string().uuid(),
  name: z.string().min(1, 'Party name is required').max(200),
  contact: z.string().max(100).optional().nullable(),
  opening_balance_paise: z.number().int().default(0),
})

export const updatePartySchema = createPartySchema.omit({ firm_id: true }).partial()

export type CreatePartyInput = z.infer<typeof createPartySchema>
export type UpdatePartyInput = z.infer<typeof updatePartySchema>
