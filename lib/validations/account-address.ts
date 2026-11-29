import type { components } from '@/types/api-schema'
import { z } from 'zod'

export type AccountAddress = components['schemas']['AddressData']

export const accountAddressSchema = z.object({
  label: z.string().trim().max(80, 'Keep the label under 80 characters.'),
  recipient_name: z
    .string()
    .trim()
    .min(2, 'Enter the recipient’s full name.')
    .max(200, 'Keep the recipient name under 200 characters.'),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{7,30}$/, 'Enter a valid phone number.'),
  address_line_1: z
    .string()
    .trim()
    .min(5, 'Enter the street address.')
    .max(1000, 'Keep the street address under 1000 characters.'),
  address_line_2: z
    .string()
    .trim()
    .max(500, 'Keep address line 2 under 500 characters.'),
  country: z.literal('Nigeria'),
  state: z.string().min(1, 'Choose a state or FCT.'),
  local_area: z.string().min(1, 'Choose a local government area.'),
  locality: z.string().trim().max(150, 'Keep the locality under 150 characters.'),
  postal_code: z
    .string()
    .trim()
    .max(32, 'Keep the postal code under 32 characters.'),
  delivery_notes: z
    .string()
    .trim()
    .max(500, 'Keep delivery notes under 500 characters.'),
  is_default: z.boolean(),
})

export type AccountAddressFormValues = z.infer<typeof accountAddressSchema>

export function defaultAddressFormValues(
  address?: AccountAddress | null,
): AccountAddressFormValues {
  return {
    label: address?.label ?? '',
    recipient_name: address?.recipient_name ?? '',
    phone: address?.phone ?? '',
    address_line_1: address?.address_line_1 ?? '',
    address_line_2: address?.address_line_2 ?? '',
    country: 'Nigeria',
    state: address?.state ?? '',
    local_area: address?.local_area ?? '',
    locality: address?.locality ?? '',
    postal_code: address?.postal_code ?? '',
    delivery_notes: address?.delivery_notes ?? '',
    is_default: address?.is_default ?? false,
  }
}
