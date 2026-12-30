import { z } from 'zod'

export const orderTrackingSchema = z.object({
  order_reference: z.string().trim().toLowerCase().pipe(z.uuid('Enter a valid order reference.')),
  checkout_type: z.enum(['signed_in', 'guest']),
})

export type OrderTrackingValues = z.infer<typeof orderTrackingSchema>

export function trackingTarget(reference: string, checkoutType: string) {
  const result = orderTrackingSchema.safeParse({ order_reference: reference, checkout_type: checkoutType })
  return result.success ? result.data : null
}
