import { z } from 'zod'

export const createVoucherSchema = z.object({
  firm_id: z.string().uuid('Please select a firm'),
  party_id: z.string().uuid().optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  type: z.enum(['cash', 'bank', 'neft'], { message: 'Select a valid type' }),
  entry_type: z.enum(['debit', 'credit'], { message: 'Select debit or credit' }),
  amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
  narration: z.string().max(500, 'Narration must be 500 characters or less').optional().nullable(),
})

export const updateVoucherFullSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  type: z.enum(['cash', 'bank', 'neft'], { message: 'Select a valid type' }),
  entry_type: z.enum(['debit', 'credit'], { message: 'Select debit or credit' }),
  amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
  narration: z.string().max(500).optional().nullable(),
  party_id: z.string().uuid().optional().nullable(),
})

export const updateVoucherRestrictedSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  narration: z.string().max(500).optional().nullable(),
})

export type CreateVoucherInput = z.infer<typeof createVoucherSchema>
export type UpdateVoucherFullInput = z.infer<typeof updateVoucherFullSchema>
export type UpdateVoucherRestrictedInput = z.infer<typeof updateVoucherRestrictedSchema>
