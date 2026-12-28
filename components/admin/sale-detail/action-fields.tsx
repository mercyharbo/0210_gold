import { Controller, useFormContext } from 'react-hook-form'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import type { ActionFields } from '@/lib/admin/sale-detail'
import { kobo } from '@/lib/admin/sale-draft'
import { formatServerMoney } from '@/lib/commerce/money'

export function PaymentFields({ due }: { due: string }) {
  const { register, formState: { errors } } = useFormContext<ActionFields>()

  return (
    <>
      <p className='text-sm'>Balance due · {formatServerMoney(due)}</p>
      <Field>
        <FieldLabel htmlFor='amount'>Amount received (₦)</FieldLabel>
        <Input
          className='h-10'
          id='amount'
          inputMode='decimal'
          aria-invalid={!!errors.amount}
          {...register('amount', {
            validate: value => {
              if (kobo(value) <= 0) return 'Enter a positive amount with up to two decimal places.'
              return kobo(value) <= kobo(due) || 'The amount exceeds the outstanding balance.'
            },
          })}
        />
        <FieldError errors={[errors.amount]} />
      </Field>
      <Field>
        <FieldLabel htmlFor='receipt'>Receipt reference</FieldLabel>
        <Input
          className='h-10'
          id='receipt'
          aria-invalid={!!errors.receipt}
          {...register('receipt', {
            validate: value => /^[A-Za-z0-9_.:-]{1,100}$/.test(value.trim()) ||
              'Use 1–100 letters, digits, dots, underscores, colons or hyphens.',
          })}
        />
        <FieldError errors={[errors.receipt]} />
        <p className='text-xs text-muted-foreground'>Use a unique receipt. Leave out customer and bank details.</p>
      </Field>
    </>
  )
}

export function CloseFields({ owned }: { owned: number }) {
  const { control, register, formState: { errors } } = useFormContext<ActionFields>()

  return (
    <>
      <Field>
        <FieldLabel htmlFor='reason'>Reason</FieldLabel>
        <Textarea
          id='reason'
          maxLength={500}
          aria-invalid={!!errors.reason}
          {...register('reason', { validate: value => !!value.trim() || 'Enter a reason for closing this sale.' })}
        />
        <FieldError errors={[errors.reason]} />
      </Field>
      {owned > 0 && (
        <Field>
          <FieldLabel htmlFor='restock'>Restore owned stock?</FieldLabel>
          <Controller
            name='restock'
            control={control}
            rules={{ required: 'Choose what to do with the owned pieces.' }}
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id='restock'
                  ref={field.ref}
                  size='md'
                  className='w-full'
                  aria-invalid={!!errors.restock}
                >
                  <SelectValue placeholder='Choose a stock action' />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value='no'>Keep stock unchanged</SelectItem>
                  <SelectItem value='yes'>Restore all owned pieces ({owned})</SelectItem>
                </SelectContent>
              </Select>
            )}
          />
          <FieldError errors={[errors.restock]} />
          <p className='text-sm text-muted-foreground'>
            Only restore stock if all owned pieces are back with you and fit for sale.
          </p>
        </Field>
      )}
      <p className='text-sm text-muted-foreground'>Supplier items never change owned stock.</p>
    </>
  )
}
