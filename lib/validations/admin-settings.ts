import { z } from 'zod'
import type { AdminSettings, DeliveryExample } from '@/types/admin-settings'
import type { CatalogSettings } from '@/types/catalog'

const amount = z.string().regex(/^\d+(\.\d{1,2})?$/)
const mode = z.enum(['included', 'flat', 'threshold'])
const dayType = z.enum(['calendar', 'business'])
const days = z.number().int().min(1).max(365).nullish()
const stamp = z.object({
  actor_id: z.string(),
  actor_name: z.string().nullable(),
  revision: z.string().uuid(),
  updated_at: z.string().datetime({ offset: true }),
}).nullable()

export const storeSettingsSchema = z.object({
  store_name: z.string(),
  support_email: z.string(),
  support_phone: z.string(),
  whatsapp_number: z.string(),
  store_address: z.string(),
  business_hours: z.string(),
  primary_currency: z.literal('NGN'),
  gbp_rate: amount,
  usd_rate: amount,
  local_shipping_fee: amount,
  uk_shipping_rate_per_kg: amount,
  free_shipping_threshold: amount,
  delivery_coverage: z.string(),
  delivery_min_days: days,
  delivery_max_days: days,
  delivery_day_type: dayType.nullish(),
}) satisfies z.ZodType<CatalogSettings>

export const adminSettingsSchema = storeSettingsSchema.extend({
  general_edit: stamp,
  delivery_edit: stamp,
  delivery_mode: mode,
}) satisfies z.ZodType<AdminSettings>

export const deliveryExampleSchema = z.object({
  currency: z.literal('NGN'), subtotal: amount, delivery: amount, total: amount,
}) satisfies z.ZodType<DeliveryExample>

const phone = z.string().trim().max(40).refine((value) =>
  !value || (/^\+?[0-9][0-9 ()-]*$/.test(value) && /^\d{7,15}$/.test(value.replace(/\D/g, ''))),
'Use a phone number with 7 to 15 digits.')

const expected_revision = z.string().uuid().nullable()
export const generalSettingsSchema = z.object({
  section: z.literal('general'),
  expected_revision,
  store_name: z.string().trim().min(1, 'Enter the store name.').max(200, 'Use 200 characters or fewer.'),
  support_email: z.string().trim().max(320, 'Use 320 characters or fewer.')
    .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid email address.'),
  support_phone: phone,
  whatsapp_number: phone,
  store_address: z.string().trim().max(1000, 'Use 1,000 characters or fewer.'),
  business_hours: z.string().trim().max(300, 'Use 300 characters or fewer.'),
})

export const positiveAmount = z.string().regex(/^\d{1,14}(\.\d{1,2})?$/, 'Use up to 14 digits and two decimals.')
  .refine((value) => Number(value) > 0, 'Enter an amount above zero.')

export const deliveryTermsSchema = z.object({
  delivery_mode: mode,
  local_shipping_fee: z.string(),
  free_shipping_threshold: z.string(),
}).superRefine((values, ctx) => {
  function check(key: 'local_shipping_fee' | 'free_shipping_threshold') {
    const result = positiveAmount.safeParse(values[key])
    if (!result.success) ctx.addIssue({ code: 'custom', path: [key], message: result.error.issues[0].message })
  }
  if (values.delivery_mode !== 'included') check('local_shipping_fee')
  if (values.delivery_mode === 'threshold') check('free_shipping_threshold')
})

export const deliverySettingsSchema = deliveryTermsSchema.safeExtend({
  section: z.literal('delivery'),
  expected_revision,
  delivery_coverage: z.string().trim().max(300, 'Use 300 characters or fewer.'),
  delivery_min_days: z.string(),
  delivery_max_days: z.string(),
  delivery_day_type: z.enum(['', 'business', 'calendar']),
}).superRefine((values, ctx) => {
  const { delivery_min_days: min, delivery_max_days: max, delivery_day_type: unit } = values
  if (!min && !max && !unit) return
  for (const key of ['delivery_min_days', 'delivery_max_days'] as const) {
    if (!/^[1-9]\d{0,2}$/.test(values[key]) || Number(values[key]) > 365) {
      ctx.addIssue({ code: 'custom', path: [key], message: 'Use a whole number from 1 to 365.' })
    }
  }
  if (max && Number(min) > Number(max)) {
    ctx.addIssue({ code: 'custom', path: ['delivery_max_days'], message: 'Use at least the minimum number of days.' })
  }
  if (!unit) ctx.addIssue({ code: 'custom', path: ['delivery_day_type'], message: 'Choose how to count days.' })
})

export const settingsSchema = z.discriminatedUnion('section', [generalSettingsSchema, deliverySettingsSchema])
export type SettingsValues = z.infer<typeof settingsSchema>
export type SettingsSection = SettingsValues['section']
export type DeliveryTerms = z.infer<typeof deliveryTermsSchema>
