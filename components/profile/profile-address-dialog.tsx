'use client'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { NIGERIA_STATES } from '@/lib/data/nigeria-states'
import {
  accountAddressSchema,
  defaultAddressFormValues,
  type AccountAddress,
  type AccountAddressFormValues,
} from '@/lib/validations/account-address'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'

interface ProfileAddressDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  address?: AccountAddress | null
}

export function ProfileAddressDialog({
  open,
  onOpenChange,
  address,
}: ProfileAddressDialogProps) {
  const form = useForm<AccountAddressFormValues>({
    resolver: zodResolver(accountAddressSchema),
    defaultValues: defaultAddressFormValues(address),
  })

  const selectedState = useWatch({ control: form.control, name: 'state' })
  // The bundled dataset calls these entries “cities”; they are local government areas.
  const localAreas =
    NIGERIA_STATES.find((entry) => entry.state === selectedState)?.cities ?? []
  const { errors } = form.formState

  useEffect(() => {
    if (open) {
      form.reset(defaultAddressFormValues(address))
    }
  }, [open, address, form])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90vh] scrollbar-hide overflow-y-auto rounded-none bg-background text-foreground sm:max-w-xl'>
        <DialogHeader className='gap-1.5 text-left'>
          <DialogTitle className='text-xl font-semibold text-foreground'>
            {address ? 'Edit address' : 'Add address'}
          </DialogTitle>
          <DialogDescription className='text-sm text-gray-600'>
            Enter a Nigerian delivery address for your account.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(() => {})}
          noValidate
          className='flex flex-col gap-5'
        >
          <FieldGroup className='gap-4'>
            <div className='grid gap-4 sm:grid-cols-2'>
              <Field className='gap-2' data-invalid={Boolean(errors.label)}>
                <FieldLabel htmlFor='address-label'>Label (optional)</FieldLabel>
                <Input
                  id='address-label'
                  placeholder='Home, Office'
                  aria-invalid={Boolean(errors.label)}
                  className='h-11 rounded-none border-gray-300 bg-background'
                  {...form.register('label')}
                />
                <FieldError errors={[errors.label]} />
              </Field>

              <Field
                className='gap-2'
                data-invalid={Boolean(errors.recipient_name)}
              >
                <FieldLabel htmlFor='address-recipient'>
                  Recipient name
                </FieldLabel>
                <Input
                  id='address-recipient'
                  autoComplete='name'
                  aria-invalid={Boolean(errors.recipient_name)}
                  className='h-11 rounded-none border-gray-300 bg-background'
                  {...form.register('recipient_name')}
                />
                <FieldError errors={[errors.recipient_name]} />
              </Field>
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <Field className='gap-2' data-invalid={Boolean(errors.phone)}>
                <FieldLabel htmlFor='address-phone'>Phone number</FieldLabel>
                <Input
                  id='address-phone'
                  type='tel'
                  autoComplete='tel'
                  aria-invalid={Boolean(errors.phone)}
                  className='h-11 rounded-none border-gray-300 bg-background'
                  {...form.register('phone')}
                />
                <FieldError errors={[errors.phone]} />
              </Field>

              <Field className='gap-2'>
                <FieldLabel htmlFor='address-country'>Country</FieldLabel>
                <Input
                  id='address-country'
                  value='Nigeria'
                  readOnly
                  className='h-11 rounded-none border-gray-200 bg-gray-50 text-gray-700'
                />
              </Field>
            </div>

            <Field
              className='gap-2'
              data-invalid={Boolean(errors.address_line_1)}
            >
              <FieldLabel htmlFor='address-line-1'>Address line 1</FieldLabel>
              <Input
                id='address-line-1'
                autoComplete='address-line1'
                aria-invalid={Boolean(errors.address_line_1)}
                className='h-11 rounded-none border-gray-300 bg-background'
                {...form.register('address_line_1')}
              />
              <FieldError errors={[errors.address_line_1]} />
            </Field>

            <Field
              className='gap-2'
              data-invalid={Boolean(errors.address_line_2)}
            >
              <FieldLabel htmlFor='address-line-2'>
                Address line 2 (optional)
              </FieldLabel>
              <Input
                id='address-line-2'
                autoComplete='address-line2'
                aria-invalid={Boolean(errors.address_line_2)}
                className='h-11 rounded-none border-gray-300 bg-background'
                {...form.register('address_line_2')}
              />
              <FieldError errors={[errors.address_line_2]} />
            </Field>

            <div className='grid min-w-0 gap-4 sm:grid-cols-2'>
              <Controller
                control={form.control}
                name='state'
                render={({ field, fieldState }) => (
                  <Field
                    className='gap-2'
                    data-invalid={Boolean(fieldState.error)}
                  >
                    <FieldLabel htmlFor='address-state'>State / FCT</FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={(value) => {
                        field.onChange(value)
                        form.setValue('local_area', '', { shouldDirty: true })
                      }}
                    >
                      <SelectTrigger
                        id='address-state'
                        ref={field.ref}
                        onBlur={field.onBlur}
                        aria-invalid={Boolean(fieldState.error)}
                        className='h-11 w-full rounded-none border-gray-300 bg-background data-[size=default]:h-11'
                      >
                        <SelectValue placeholder='Choose a state' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {NIGERIA_STATES.map((entry) => (
                            <SelectItem key={entry.state} value={entry.state}>
                              {entry.state}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />

              <Controller
                control={form.control}
                name='local_area'
                render={({ field, fieldState }) => (
                  <Field
                    className='gap-2'
                    data-invalid={Boolean(fieldState.error)}
                  >
                    <FieldLabel htmlFor='address-local-area'>
                      Local government area
                    </FieldLabel>
                    <Select
                      value={field.value}
                      onValueChange={field.onChange}
                      disabled={!selectedState}
                    >
                      <SelectTrigger
                        id='address-local-area'
                        ref={field.ref}
                        onBlur={field.onBlur}
                        aria-invalid={Boolean(fieldState.error)}
                        className='h-11 w-full rounded-none border-gray-300 bg-background data-[size=default]:h-11'
                      >
                        <SelectValue placeholder='Choose a local government area' />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {localAreas.map((area) => (
                            <SelectItem key={area} value={area}>
                              {area}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>

            <div className='grid gap-4 sm:grid-cols-2'>
              <Field className='gap-2' data-invalid={Boolean(errors.locality)}>
                <FieldLabel htmlFor='address-locality'>
                  Locality / Area (optional)
                </FieldLabel>
                <Input
                  id='address-locality'
                  aria-invalid={Boolean(errors.locality)}
                  className='h-11 rounded-none border-gray-300 bg-background'
                  {...form.register('locality')}
                />
                <FieldError errors={[errors.locality]} />
              </Field>

              <Field
                className='gap-2'
                data-invalid={Boolean(errors.postal_code)}
              >
                <FieldLabel htmlFor='address-postal-code'>
                  Postal code (optional)
                </FieldLabel>
                <Input
                  id='address-postal-code'
                  autoComplete='postal-code'
                  aria-invalid={Boolean(errors.postal_code)}
                  className='h-11 rounded-none border-gray-300 bg-background'
                  {...form.register('postal_code')}
                />
                <FieldError errors={[errors.postal_code]} />
              </Field>
            </div>

            <Field
              className='gap-2'
              data-invalid={Boolean(errors.delivery_notes)}
            >
              <FieldLabel htmlFor='address-delivery-notes'>
                Delivery notes (optional)
              </FieldLabel>
              <Textarea
                id='address-delivery-notes'
                rows={2}
                aria-invalid={Boolean(errors.delivery_notes)}
                className='rounded-none border-gray-300 bg-background'
                {...form.register('delivery_notes')}
              />
              <FieldError errors={[errors.delivery_notes]} />
            </Field>

            <Controller
              control={form.control}
              name='is_default'
              render={({ field }) => (
                <label
                  htmlFor='address-is-default'
                  className='flex cursor-pointer items-center gap-3 text-sm text-foreground'
                >
                  <Checkbox
                    id='address-is-default'
                    checked={field.value}
                    onCheckedChange={(checked) =>
                      field.onChange(checked === true)
                    }
                    className='rounded-none border-gray-400 data-[state=checked]:border-foreground data-[state=checked]:bg-secondary data-[state=checked]:text-primary-foreground'
                  />
                  <span>Set as default delivery address</span>
                </label>
              )}
            />
          </FieldGroup>

          <p className='text-xs text-gray-600'>
            Saving addresses is currently unavailable while account services are
            being connected.
          </p>

          <DialogFooter className='gap-2 bg-transparent sm:justify-end'>
            <Button
              type='button'
              variant='outline'
              onClick={() => onOpenChange(false)}
              className='rounded-none border-gray-300'
            >
              Cancel
            </Button>
            <Button type='submit' disabled className='rounded-none'>
              Save address
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
