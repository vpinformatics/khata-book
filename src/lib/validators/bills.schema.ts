import { z } from 'zod'

export const lineItemInputSchema = z.object({
  description: z.string().min(1, 'Description is required').max(500),
  quantity: z.number().positive('Quantity must be greater than 0'),
  rate_paise: z.number().int().min(0),
  tax_rate_percent: z.number().min(0).max(100).default(0),
})

export const createBillSchema = z.object({
  firm_id: z.string().uuid('Please select a firm'),
  party_id: z.string().uuid('Please select a party'),
  vendor_bill_no: z.string().max(50).optional().nullable(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  tax_type: z.enum(['CGST_SGST', 'IGST', 'none']),
  attachment_url: z.string().max(500).optional().nullable(),
  line_items: z.array(lineItemInputSchema).min(1, 'Add at least one line item'),
})

export const updateBillSchema = createBillSchema.omit({ firm_id: true, party_id: true })

export type LineItemInput = z.infer<typeof lineItemInputSchema>
export type CreateBillInput = z.infer<typeof createBillSchema>
export type UpdateBillInput = z.infer<typeof updateBillSchema>
