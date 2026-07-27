import { z } from 'zod'

export const createJobSchema = z.object({
  firm_id: z.string().uuid('Please select a firm'),
  party_id: z.string().uuid('Please select a party'),
  date_received: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  site_location: z.string().max(500).optional().nullable(),
  quoted_amount_paise: z.number().int().min(0).optional().nullable(),
})

export const updateJobSchema = z.object({
  date_received: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  site_location: z.string().max(500).optional().nullable(),
  quoted_amount_paise: z.number().int().min(0).optional().nullable(),
})

export const updateJobStatusSchema = z.object({
  status: z.enum(['received', 'in_progress', 'billed', 'closed', 'cancelled']),
})

export const createJobItemSchema = z.object({
  job_id: z.string().uuid(),
  item: z.string().min(1, 'Item description is required').max(500),
  unit_label: z.string().max(50).optional().nullable(),
  quantity: z.number().positive('Quantity must be greater than 0').default(1),
  rate_paise: z.number().int().min(0).optional().nullable(),
  amount_paise: z.number().int().min(0, 'Amount is required'),
})

export const updateJobItemSchema = z.object({
  item: z.string().min(1, 'Item description is required').max(500),
  unit_label: z.string().max(50).optional().nullable(),
  quantity: z.number().positive('Quantity must be greater than 0'),
  rate_paise: z.number().int().min(0).optional().nullable(),
  amount_paise: z.number().int().min(0, 'Amount is required'),
})

export const createJobBillSchema = z.object({
  job_id: z.string().uuid(),
  firm_id: z.string().uuid(),
  party_id: z.string().uuid(),
  bill_type: z.enum(['gst', 'cash'], { message: 'Select a bill type' }),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
  notes: z.string().max(500).optional().nullable(),
  selectedItemIds: z.array(z.string().uuid()).default([]),
})

export const createJobAdvanceSchema = z.object({
  job_id: z.string().uuid(),
  firm_id: z.string().uuid(),
  party_id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Invalid date'),
  amount_paise: z.number().int().positive('Amount must be greater than ₹0'),
  transaction_mode: z.enum(['upi', 'cash', 'cheque', 'online']).optional().nullable(),
  transaction_details: z.string().max(200).optional().nullable(),
  comments: z.string().max(1000).optional().nullable(),
})

export const updateJobAdvanceSchema = z.object({
  transaction_mode: z.enum(['upi', 'cash', 'cheque', 'online']).optional().nullable(),
  transaction_details: z.string().max(200).optional().nullable(),
  comments: z.string().max(1000).optional().nullable(),
})

export const createJobCommentSchema = z.object({
  job_id: z.string().uuid(),
  comment: z.string().min(1, 'Comment cannot be empty').max(2000),
})

export const updateJobCommentSchema = z.object({
  comment: z.string().min(1, 'Comment cannot be empty').max(2000),
})

export type CreateJobInput = z.infer<typeof createJobSchema>
export type UpdateJobInput = z.infer<typeof updateJobSchema>
export type UpdateJobStatusInput = z.infer<typeof updateJobStatusSchema>
export type CreateJobItemInput = z.infer<typeof createJobItemSchema>
export type UpdateJobItemInput = z.infer<typeof updateJobItemSchema>
export type CreateJobBillInput = z.infer<typeof createJobBillSchema>
export type CreateJobAdvanceInput = z.infer<typeof createJobAdvanceSchema>
export type UpdateJobAdvanceInput = z.infer<typeof updateJobAdvanceSchema>
export type CreateJobCommentInput = z.infer<typeof createJobCommentSchema>
export type UpdateJobCommentInput = z.infer<typeof updateJobCommentSchema>
