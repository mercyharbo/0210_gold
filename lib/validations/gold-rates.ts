import { z } from 'zod'

const rate = z.string().trim().refine((value) => value === '' || (/^\d{1,14}(\.\d{1,2})?$/.test(value) && Number(value) > 0), 'Enter a positive NGN amount with up to 2 decimal places.')
export const goldRatesFormSchema = z.object({ '18k': rate, '22k': rate, '24k': rate })
export type GoldRatesFormValues = z.infer<typeof goldRatesFormSchema>
export const goldRatesSchema = z.array(z.object({
  karat: z.enum(['18k', '22k', '24k']), rate: z.string().regex(/^\d+(\.\d{1,2})?$/),
  updated_at: z.iso.datetime({ offset: true }),
  basis: z.enum(['supplier', 'selling']).default('supplier'),
  source_label: z.string().default('manual'),
  revision: z.string().nullable().optional(),
  observed_at: z.string().nullable().optional(),
  expires_at: z.string().nullable().optional(),
}))
