import { z } from 'zod'

export const createVoucherSchema = z.object({
  firm_id: z.string().uuid(),
  party_id: z.string().uuid().optional().nullable(),
  date: z.coerce.date(),
  type: z.enum(['cash', 'bank', 'neft']),
  entry_type: z.enum(['debit', 'credit']),
  amount_paise: z.number().int().positive('Amount must be greater than 0'),
  narration: z.string().max(500).optional().nullable(),
})

export type CreateVoucherInput = z.infer<typeof createVoucherSchema>
