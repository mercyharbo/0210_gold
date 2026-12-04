import { z } from 'zod'

export const adminDispatchSchema = z.object({
  carrier: z.string().trim().min(1, 'Enter the carrier name.').max(100, 'Use no more than 100 characters.'),
  tracking_reference: z.string().trim().min(1, 'Enter the tracking reference.').max(200, 'Use no more than 200 characters.'),
})

export type AdminDispatchValues = z.infer<typeof adminDispatchSchema>
