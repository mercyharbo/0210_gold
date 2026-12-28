import { z } from 'zod'

const amount = z.string().regex(/^\d+\.\d{2}$/)
const count = z.number().int().nonnegative()

export const adminOverviewSchema = z.object({
  period: z.enum(['7d', '30d', '90d']),
  start_date: z.iso.date(),
  end_date: z.iso.date(),
  timezone: z.literal('Africa/Lagos'),
  generated_at: z.iso.datetime({ offset: true }),
  currency: z.literal('NGN'),
  payment_environment: z.literal('sandbox'),
  metrics: z.object({
    accepted_sales: amount, accepted_orders: count,
    payment_received: amount, paid_orders: count, average_order_value: amount, orders_placed: count,
  }),
  trend: z.array(z.object({ date: z.iso.date(), payment_received: amount, paid_orders: count })).max(90),
  top_products: z.array(z.object({
    product_id: z.string().nullable(), name: z.string(), quantity: count.positive(), amount,
  })).max(5),
  recent_orders: z.array(z.object({
    id: z.string(), recipient_name: z.string(), checkout_type: z.enum(['guest', 'signed_in']),
    created_at: z.iso.datetime({ offset: true }), total: amount,
    status: z.enum(['awaiting_payment', 'paid', 'cancelled', 'expired', 'payment_review']),
    acceptance_status: z.enum(['not_required', 'pending', 'accepted', 'declined']),
    fulfilment_status: z.enum(['unfulfilled', 'processing', 'shipped', 'delivered']),
  })).max(5),
  attention: z.object({
    pending_decisions: count,
    awaiting_preparation: count,
    ready_to_dispatch: count,
    inspection_holds: count,
    payment_reviews: count,
    refund_follow_up: count,
    available_units: count,
    low_stock_products: count,
    out_of_stock_products: count,
  }),
})
