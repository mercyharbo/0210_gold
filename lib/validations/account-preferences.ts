import { z } from 'zod'
import type { PreferencesBody } from '@/types/account'

const categoryIds = z
  .array(z.guid('Choose collections from the list.'))
  .max(100, 'Choose no more than 100 collections.')
  .refine(
    (ids) => new Set(ids).size === ids.length,
    'Each collection can only be chosen once.',
  )

// Validate the server read before the form is initialized from it.
export const accountPreferencesSchema: z.ZodType<PreferencesBody> = z.object({
  category_ids: categoryIds,
})

export const preferencesFormSchema = z.object({
  categoryIds,
})

export type PreferencesFormValues = z.infer<typeof preferencesFormSchema>

export function samePreferences(selected: string[], saved: string[]) {
  const membership = new Set(saved)
  return selected.length === saved.length && selected.every((id) => membership.has(id))
}
