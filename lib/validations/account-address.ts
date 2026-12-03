import type { AddressCreate, AddressPatch } from '@/types/account'
import type { components } from '@/types/api-schema'
import { z } from 'zod'

export type AccountAddress = components['schemas']['AddressData']

export const accountAddressesSchema = z.array(z.object({
  id: z.string().min(1),
  label: z.string().nullable(),
  recipient_name: z.string(),
  phone: z.string(),
  address_line_1: z.string(),
  address_line_2: z.string().nullable(),
  country: z.literal('Nigeria'),
  state: z.string(),
  local_area: z.string(),
  locality: z.string().nullable(),
  postal_code: z.string().nullable(),
  delivery_notes: z.string().nullable(),
  is_default: z.boolean(),
  created_at: z.string(),
}) satisfies z.ZodType<AccountAddress>)

// Numbers pasted from contact apps can carry invisible marks and non-standard spaces.
function cleanPhone(value: string) {
  return value.replace(/\p{Cf}/gu, '').replace(/\s/g, ' ')
}

export const accountAddressSchema = z.object({
  label: z.string().trim().max(100, 'Keep the label to 100 characters or fewer.'),
  recipient_name: z
    .string()
    .trim()
    .min(2, 'Enter the recipient’s full name.')
    .max(200, 'Keep the recipient name to 200 characters or fewer.'),
  phone: z
    .string()
    .overwrite(cleanPhone)
    .trim()
    .regex(/^\+?[0-9 ()-]{7,30}$/, 'Enter a valid phone number.'),
  address_line_1: z
    .string()
    .trim()
    .min(5, 'Enter the street address.')
    .max(1000, 'Keep the street address to 1000 characters or fewer.'),
  address_line_2: z
    .string()
    .trim()
    .max(1000, 'Keep address line 2 to 1000 characters or fewer.'),
  country: z.literal('Nigeria'),
  state: z.string().min(1, 'Choose a state or FCT.').max(100, 'Choose a valid state or FCT.'),
  local_area: z
    .string()
    .min(1, 'Choose a local government area.')
    .max(100, 'Choose a valid local government area.'),
  locality: z.string().trim().max(150, 'Keep the locality to 150 characters or fewer.'),
  postal_code: z
    .string()
    .trim()
    .max(20, 'Keep the postal code to 20 characters or fewer.'),
  delivery_notes: z
    .string()
    .trim()
    .max(1000, 'Keep delivery notes to 1000 characters or fewer.'),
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

// Blank optional text is sent as null; required fields always keep their text.
function editableFields(values: AccountAddressFormValues) {
  return {
    label: values.label || null,
    recipient_name: values.recipient_name,
    phone: values.phone,
    address_line_1: values.address_line_1,
    address_line_2: values.address_line_2 || null,
    state: values.state,
    local_area: values.local_area,
    locality: values.locality || null,
    postal_code: values.postal_code || null,
    delivery_notes: values.delivery_notes || null,
  } satisfies AddressPatch
}

export function createAddressPayload(
  values: AccountAddressFormValues,
): AddressCreate {
  return {
    ...editableFields(values),
    country: 'Nigeria',
    is_default: values.is_default,
  }
}

// PATCH forbids country and is_default, and expects a changed state with its LGA.
export function changedAddressFields(
  values: AccountAddressFormValues,
  address: AccountAddress,
): AddressPatch {
  const fields = editableFields(values)
  const changes: AddressPatch = Object.fromEntries(
    Object.entries(fields).filter(
      ([name, value]) =>
        value !== (address[name as keyof typeof fields] ?? null),
    ),
  )

  if (changes.state !== undefined) {
    changes.local_area = fields.local_area
  }

  return changes
}
