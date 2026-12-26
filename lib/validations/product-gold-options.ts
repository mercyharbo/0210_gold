import { z } from 'zod'

export const GOLD_KARAT_PATTERN = /^(?:[1-9]|1[0-9]|2[0-4])k$/
export const GOLD_WEIGHT_PATTERN = /^\d{1,9}(?:\.\d{1,3})?$/

export const goldOptionRowSchema = z.object({
  id: z.string().uuid().optional(),
  karat: z.string().regex(GOLD_KARAT_PATTERN, 'Choose a valid enabled karat (1K–24K).'),
  weight_grams: z
    .string()
    .regex(GOLD_WEIGHT_PATTERN, 'Use up to 3 decimal places.')
    .refine((value) => Number(value) > 0, 'Enter a positive weight.'),
  stock: z.number().int('Enter a whole piece count.').nonnegative('Stock cannot be negative.'),
  expected_stock: z.number().int().nonnegative().optional(),
  max_weight_grams: z.number().int('Enter a whole gram value.').min(1).max(999999999).optional(),
})

export type GoldOptionFormRow = z.infer<typeof goldOptionRowSchema>

export function validateGoldOptions(
  rows: GoldOptionFormRow[],
  weightSetup: 'exact' | 'range',
  addIssue: (path: (string | number)[], message: string) => void,
) {
  if (!rows.length) {
    addIssue(['gold_options'], 'Add at least one gold option.')
    return
  }

  if (rows.reduce((sum, row) => sum + row.stock, 0) > 2147483647) {
    addIssue(['gold_options'], 'Combined stock exceeds the supported piece count.')
  }

  const pairs = rows.map((row) => `${row.karat}:${Number(row.weight_grams)}`)

  if (weightSetup === 'exact' && rows.some((row) => row.max_weight_grams != null)) {
    addIssue(['gold_options'], 'Exact weights cannot be combined with ranges.')
  }

  if (weightSetup === 'exact' && new Set(pairs).size !== pairs.length) {
    addIssue(['gold_options'], 'Each karat and weight combination must be unique.')
  }

  if (weightSetup === 'range') {
    const karats = rows.map((row) => row.karat)

    if (new Set(karats).size !== karats.length) {
      addIssue(['gold_options'], 'Use one weight range per karat.')
    }

    rows.forEach((row, index) => {
      if (Number(row.weight_grams) !== 1) {
        addIssue(['gold_options', index, 'max_weight_grams'], 'Weight ranges must start at one gram.')
      }
      if (row.max_weight_grams === undefined || !Number.isInteger(row.max_weight_grams)) {
        addIssue(['gold_options', index, 'max_weight_grams'], 'Enter a maximum whole weight in grams.')
      }
    })
  }
}

export function rangeFormOptions(rows: GoldOptionFormRow[]): GoldOptionFormRow[] {
  return [...new Set(rows.map((row) => row.karat))].map((karat) => {
    const oneGram = rows.find((row) => row.karat === karat && Number(row.weight_grams) === 1)

    return {
      id: oneGram?.id,
      expected_stock: oneGram?.expected_stock,
      karat,
      weight_grams: '1',
      max_weight_grams: 1,
      stock: 0,
    }
  })
}
