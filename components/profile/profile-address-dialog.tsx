'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'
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
import { useApiRequest } from '@/hooks/use-api-request'
import { useNigeriaLocalAreas, useNigeriaStates } from '@/hooks/use-location-options'
import { ApiError } from '@/lib/api/client'
import {
  accountAddressSchema,
  changedAddressFields,
  createAddressPayload,
  defaultAddressFormValues,
  type AccountAddress,
  type AccountAddressFormValues,
} from '@/lib/validations/account-address'
import { useToast } from '@/stores/hooks/use-toast'
import type { AddressCreate, AddressPatch } from '@/types/account'
import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'

// Visual order, used to focus the first invalid field.
const fieldOrder = [
  'label',
  'recipient_name',
  'phone',
  'address_line_1',
  'address_line_2',
  'state',
  'local_area',
  'locality',
  'postal_code',
  'delivery_notes',
] as const

interface ProfileAddressDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  address?: AccountAddress | null
  onSaved: () => Promise<void>
}

export function ProfileAddressDialog({
  open,
  onOpenChange,
  address,
  onSaved,
}: ProfileAddressDialogProps) {
  const { toast } = useToast()
  const { execute, loading } = useApiRequest<
    AccountAddress,
    AddressCreate | AddressPatch
  >()
  const form = useForm<AccountAddressFormValues>({
    resolver: zodResolver(accountAddressSchema),
    defaultValues: defaultAddressFormValues(address),
    shouldFocusError: false,
  })

  const selectedState = useWatch({ control: form.control, name: 'state' })
  const statesRead = useNigeriaStates(open)
  const areasRead = useNigeriaLocalAreas(selectedState, open)
  const states = statesRead.data?.data ?? []
  const localAreas = areasRead.data?.data ?? []
  const { errors } = form.formState
  const locationsReady = Boolean(
    statesRead.data?.data &&
    areasRead.data?.data &&
    !statesRead.error &&
    !areasRead.error &&
    !statesRead.isLoading &&
    !areasRead.isLoading,
  )

  useEffect(() => {
    if (open) {
      form.reset(defaultAddressFormValues(address))
    }
  }, [open, address, form])

  function focusFirstInvalid(invalidFields: object) {
    const firstInvalid = fieldOrder.find((name) => name in invalidFields)
    if (firstInvalid) {
      form.setFocus(firstInvalid)
    }
  }

  function handleInvalidFields(invalidFields: object) {
    focusFirstInvalid(invalidFields)
    toast('Check the highlighted fields.', 'failure')
  }

  function handleCreateAddress(values: AccountAddressFormValues) {
    return execute('post', '/account/addresses', createAddressPayload(values))
  }

  function handleUpdateAddress(id: string, changes: AddressPatch) {
    return execute('patch', `/account/addresses/${id}`, changes)
  }

  async function onSubmit(values: AccountAddressFormValues) {
    if (loading) {
      return
    }

    if (!locationsReady) {
      toast('Choose a state and local government area after the options load.', 'failure')
      return
    }

    // The backend also validates the state/LGA pair.
    if (
      statesRead.data?.data &&
      !states.some((option) => option.value === values.state)
    ) {
      form.setError('state', { message: 'Choose a state or FCT from the list.' })
      handleInvalidFields({ state: true })
      return
    }

    if (
      areasRead.data?.data &&
      !localAreas.some((option) => option.value === values.local_area)
    ) {
      form.setError('local_area', {
        message: 'Choose a local government area in the selected state.',
      })
      handleInvalidFields({ local_area: true })
      return
    }

    const changes = address ? changedAddressFields(values, address) : null

    if (changes && !Object.keys(changes).length) {
      toast('There are no changes to save.', 'info')
      return
    }

    try {
      const response =
        address && changes
          ? await handleUpdateAddress(address.id, changes)
          : await handleCreateAddress(values)

      toast(response.message || 'Address saved.', 'success')
    } catch (failure: unknown) {
      if (failure instanceof ApiError && failure.fieldErrors) {
        for (const name of fieldOrder) {
          const message = failure.fieldErrors[name]?.[0]
          if (message) form.setError(name, { message })
        }

        focusFirstInvalid(failure.fieldErrors)
      }

      toast(
        failure instanceof Error
          ? failure.message
          : 'Unable to save this address. Try again.',
        'failure',
      )
      return
    }

    form.reset(defaultAddressFormValues())
    onOpenChange(false)
    await onSaved()
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!loading && !form.formState.isSubmitting) {
          onOpenChange(nextOpen)
        }
      }}
    >
      <DialogContent
        showCloseButton={!loading}
        className='max-h-[90vh] scrollbar-hide overflow-y-auto rounded-none bg-white text-black sm:max-w-xl'
      >
        <DialogHeader className='gap-1.5 text-left'>
          <DialogTitle className='text-xl font-semibold text-black'>
            {address ? 'Edit address' : 'Add address'}
          </DialogTitle>
          <DialogDescription className='text-sm'>
            Enter a Nigerian delivery address for your account.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={form.handleSubmit(onSubmit, handleInvalidFields)}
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
                  className='h-11 rounded-none border-gray-300 bg-white'
                  readOnly={loading}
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
                  className='h-11 rounded-none border-gray-300 bg-white'
                  readOnly={loading}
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
                  className='h-11 rounded-none border-gray-300 bg-white'
                  readOnly={loading}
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
                className='h-11 rounded-none border-gray-300 bg-white'
                readOnly={loading}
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
                className='h-11 rounded-none border-gray-300 bg-white'
                readOnly={loading}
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
                      disabled={
                        loading || statesRead.isLoading ||
                        Boolean(statesRead.error) || !statesRead.data?.data
                      }
                      onValueChange={(value) => {
                        // Radix can emit an empty value while its options load.
                        if (loading || !value || value === field.value) return

                        field.onChange(value)
                        form.setValue('local_area', '', {
                          shouldDirty: true,
                          shouldValidate: form.formState.isSubmitted,
                        })
                      }}
                    >
                      <SelectTrigger
                        id='address-state'
                        ref={field.ref}
                        onBlur={field.onBlur}
                        aria-invalid={Boolean(fieldState.error)}
                        className='h-11 w-full rounded-none border-gray-300 bg-white data-[size=default]:h-11'
                      >
                        <SelectValue placeholder='Choose a state'>
                          {field.value}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {states.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />

                    {statesRead.isLoading && !statesRead.error && (
                      <p role='status' className='text-xs'>
                        Loading states...
                      </p>
                    )}
                    {statesRead.error && (
                      <ApiFeedback
                        error
                        message={statesRead.error.message}
                        onRetry={() => void statesRead.mutate()}
                        isRetrying={statesRead.isValidating}
                      />
                    )}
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
                      onValueChange={(value) => {
                        if (!loading && value) field.onChange(value)
                      }}
                      disabled={
                        loading || !selectedState || areasRead.isLoading ||
                        Boolean(areasRead.error) || !areasRead.data?.data
                      }
                    >
                      <SelectTrigger
                        id='address-local-area'
                        ref={field.ref}
                        onBlur={field.onBlur}
                        aria-invalid={Boolean(fieldState.error)}
                        className='h-11 w-full rounded-none border-gray-300 bg-white data-[size=default]:h-11'
                      >
                        <SelectValue placeholder='Choose a local government area'>
                          {field.value}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        <SelectGroup>
                          {localAreas.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              {option.label}
                            </SelectItem>
                          ))}
                        </SelectGroup>
                      </SelectContent>
                    </Select>
                    <FieldError errors={[fieldState.error]} />

                    {areasRead.isLoading && !areasRead.error && (
                      <p role='status' className='text-xs'>
                        Loading local government areas...
                      </p>
                    )}
                    {areasRead.error && (
                      <ApiFeedback
                        error
                        message={areasRead.error.message}
                        onRetry={() => void areasRead.mutate()}
                        isRetrying={areasRead.isValidating}
                      />
                    )}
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
                  className='h-11 rounded-none border-gray-300 bg-white'
                  readOnly={loading}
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
                  className='h-11 rounded-none border-gray-300 bg-white'
                  readOnly={loading}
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
                className='rounded-none border-gray-300 bg-white'
                readOnly={loading}
                {...form.register('delivery_notes')}
              />
              <FieldError errors={[errors.delivery_notes]} />
            </Field>

            <Controller
              control={form.control}
              name='is_default'
              render={({ field }) => (
                <div className='flex flex-col gap-2'>
                  <label
                    htmlFor='address-is-default'
                    className='flex cursor-pointer items-center gap-3 text-sm text-black has-disabled:cursor-not-allowed'
                  >
                    <Checkbox
                      id='address-is-default'
                      ref={field.ref}
                      checked={field.value}
                      disabled={loading || Boolean(address)}
                      aria-describedby={
                        address ? 'address-is-default-help' : undefined
                      }
                      onCheckedChange={(checked) => {
                        if (!loading) field.onChange(checked === true)
                      }}
                      className='rounded-none border-gray-400 data-[state=checked]:border-black data-[state=checked]:bg-black data-[state=checked]:text-white'
                    />
                    <span>Set as default delivery address</span>
                  </label>
                  {address && (
                    <p
                      id='address-is-default-help'
                      className='text-xs'
                    >
                      To change your default, use “Set as default” on an address
                      card.
                    </p>
                  )}
                </div>
              )}
            />
          </FieldGroup>

          <DialogFooter className='gap-2 bg-transparent sm:justify-end'>
            <Button
              type='button'
              variant='outline'
              disabled={loading || form.formState.isSubmitting}
              onClick={() => onOpenChange(false)}
              className='rounded-none border-gray-300'
            >
              Cancel
            </Button>
            <Button
              type='submit'
              disabled={loading || form.formState.isSubmitting || !locationsReady}
              aria-busy={loading}
              className='rounded-none'
            >
              {loading ? 'Saving...' : 'Save address'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
