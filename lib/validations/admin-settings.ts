import { z } from 'zod'

const amount = /^\d+(\.\d{1,2})?$/
const money = z.string().trim().regex(amount, 'Enter a non-negative amount with up to two decimal places.')

/** The complete store settings object returned by GET /api/catalog/settings and sent to PUT /api/admin/settings. */
export const storeSettingsSchema = z.object({
  store_name: z.string(),
  support_email: z.string(),
  support_phone: z.string(),
  store_address: z.string(),
  business_hours: z.string(),
  primary_currency: z.string(),
  gbp_rate: z.string(),
  usd_rate: z.string(),
  local_shipping_fee: z.string(),
  uk_shipping_rate_per_kg: z.string(),
  free_shipping_threshold: z.string(),
})

export type StoreSettings = z.infer<typeof storeSettingsSchema>

// Limits mirror backend/app/schemas/catalog_settings.py.
export const generalSettingsSchema = z.object({
  store_name: z.string().trim().min(1, 'Enter the store name.').max(200, 'Use 200 characters or fewer.'),
  support_email: z.string().trim().max(320, 'Use 320 characters or fewer.')
    .refine((value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), 'Enter a valid email address.'),
  support_phone: z.string().trim().max(40, 'Use 40 characters or fewer.'),
  store_address: z.string().trim().max(1000, 'Use 1,000 characters or fewer.'),
  business_hours: z.string().trim().max(300, 'Use 300 characters or fewer.'),
})

export const deliverySettingsSchema = z.object({
  local_shipping_fee: money,
  free_shipping_threshold: money,
})

export type GeneralSettingsValues = z.infer<typeof generalSettingsSchema>
export type DeliverySettingsValues = z.infer<typeof deliverySettingsSchema>
export type SettingsSection = 'general' | 'delivery'
export type SettingsValues = GeneralSettingsValues | DeliverySettingsValues

export const settingsFields = {
  general: ['store_name', 'support_email', 'support_phone', 'store_address', 'business_hours'],
  delivery: ['local_shipping_fee', 'free_shipping_threshold'],
} as const satisfies Record<SettingsSection, readonly (keyof StoreSettings)[]>

/** Copy exactly the 11 API fields, never the response envelope or any extra property. */
export function pickStoreSettings(settings: StoreSettings): StoreSettings {
  return storeSettingsSchema.parse(settings)
}

export function sectionValues(section: SettingsSection, settings: StoreSettings) {
  return Object.fromEntries(settingsFields[section].map((name) => [name, settings[name]])) as SettingsValues
}
