import { z } from 'zod'
import { GOLD_KARAT_PATTERN } from './product-gold-options'

const karat = z.string().regex(GOLD_KARAT_PATTERN)
const timestamp = z.iso.datetime({ offset: true }).nullish()
const rate = z.string().trim().regex(/^\d{1,14}(\.\d{1,2})?$/, 'Enter up to 14 digits and two decimal places.')
  .refine((value) => Number(value) > 0, 'Enter a positive rate.')

export const goldRateSchema = z.object({
  karat,
  basis: z.enum(['supplier', 'selling']),
  rate,
  source_label: z.string().trim().min(1).max(200),
  revision: z.uuid().nullish(),
  observed_at: timestamp,
  updated_at: z.iso.datetime({ offset: true }),
  expires_at: timestamp,
})

export const goldRatesSchema = z.array(goldRateSchema).max(48).refine((rows) =>
  new Set(rows.map((row) => row.karat + row.basis)).size === rows.length)

export const puritySchema = z.object({ karat, is_active: z.boolean() })
export const adminPuritiesSchema = z.array(puritySchema).max(24).refine((rows) =>
  new Set(rows.map((row) => row.karat)).size === rows.length)

export const rateFormSchema = z.object({
  rate,
  source_label: z.string().trim().min(1, 'Enter the source.').max(200),
  observed_at: z.iso.datetime({ local: true, precision: -1 })
    .refine((value) => Date.parse(value + ':00+01:00') <= Date.now(), 'Enter a valid time in the past or present.'),
})

export type RateValues = z.infer<typeof rateFormSchema>
