import { z } from 'zod'
import { GOLD_KARAT_PATTERN } from './product-gold-options'

const time = z.iso.datetime({ offset: true })
const rate = z.string().regex(/^\d{1,14}(\.\d{1,2})?$/).refine((value) => Number(value) > 0)
const decimal = z.string().regex(/^-?\d+(\.\d+)?$/)
const positive = decimal.refine((value) => Number(value) > 0)
const markup = rate.refine((value) => Number(value) <= 100)
const selection = {
  observation_id: z.uuid(),
  karat: z.string().regex(GOLD_KARAT_PATTERN),
  expected_revision: z.uuid().nullable(),
  supplier_revision: z.uuid().nullable(),
}

const choice = z.object({
  ...selection,
  rate,
  supplier_rate: rate.nullable(),
  supplier_observed_at: time.nullable(),
  selling_rate: rate.nullable(),
  selling_expires_at: time.nullable(),
  suggested_rate: rate.nullable(),
})

export const marketSchema = z.object({
  gold_at: time,
  fx_at: time,
  expires_at: time,
  usd_per_ounce: positive,
  ngn_per_usd: positive,
  reference_24k: rate,
  default_markup_percent: markup,
  choices: z.array(choice).max(24),
}).refine(({ choices }) => new Set(choices.map((row) => row.karat)).size === choices.length
  && choices.every((row) => row.observation_id === choices[0].observation_id))

export const previewSchema = z.object({
  proposal: z.object({
    ...selection,
    basis: z.enum(['supplier', 'market', 'custom']),
    markup_percent: markup.nullish(),
    custom_rate: rate.nullish(),
  }),
  selling_rate: rate,
  change: decimal.nullable(),
  change_percent: decimal.nullable(),
  gross_spread: decimal.nullable(),
  warnings: z.array(z.string().min(1)),
})

export const proposalForm = z.object({
  basis: z.enum(['', 'supplier', 'market', 'custom']),
  markup_percent: z.string().trim(),
  custom_rate: z.string().trim(),
}).superRefine((values, ctx) => {
  if (!values.basis) {
    ctx.addIssue({ code: 'custom', path: ['basis'], message: 'Choose a pricing method.' })
  } else if (values.basis === 'custom') {
    if (!rate.safeParse(values.custom_rate).success) {
      ctx.addIssue({ code: 'custom', path: ['custom_rate'], message: 'Enter a positive NGN rate with up to two decimal places.' })
    }
  } else if (!markup.safeParse(values.markup_percent).success) {
    ctx.addIssue({ code: 'custom', path: ['markup_percent'], message: 'Enter 0.01 to 100 with up to two decimal places.' })
  }
})

export type ProposalValues = z.infer<typeof proposalForm>
