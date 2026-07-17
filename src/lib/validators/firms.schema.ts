import { z } from 'zod'

export const createFirmSchema = z.object({
  name: z.string().min(1, 'Firm name is required').max(200),
  msme_reg_no: z.string().max(50).optional().nullable(),
  address: z.string().max(500).optional().nullable(),
  priority_sequence: z.number().int().min(1),
  threshold_paise: z.number().int().min(1).default(2000000 * 100), // ₹20L default
  status: z.enum(['active', 'inactive']).default('active'),
})

export const updateFirmSchema = createFirmSchema.partial()

export type CreateFirmInput = z.infer<typeof createFirmSchema>
export type UpdateFirmInput = z.infer<typeof updateFirmSchema>
