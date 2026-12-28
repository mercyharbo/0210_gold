import Image from 'next/image'
import { useFieldArray, useFormContext } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { kobo } from '@/lib/admin/sale-draft'
import { selectionKey } from '@/lib/admin/sale-selection'
import { formatServerMoney } from '@/lib/commerce/money'
import { useToast } from '@/stores/hooks/use-toast'
import type { DraftLine, SaleForm } from '@/types/admin-sales'
import { SalePicker } from './picker/sale-picker'

export function SaleLines({ initialProductId }: { initialProductId?: string }) {
  const { control, register, formState: { errors, isSubmitting } } = useFormContext<SaleForm>()
  const { fields, append, remove } = useFieldArray({ control, name: 'lines' })
  const { toast } = useToast()

  function add(line: DraftLine) {
    if (fields.some(row => selectionKey(row.item) === selectionKey(line.item))) {
      toast('Already added. Update the quantity on the existing line.', 'warning')
      return false
    }

    append(line, { shouldFocus: false })
    return true
  }

  return (
    <section className='flex min-w-0 flex-col gap-4 rounded-xl border p-4 sm:p-5'>
      <div className='flex flex-wrap items-center justify-between gap-2'>
        <h2 className='font-medium'>Products ({fields.length})</h2>
        <SalePicker
          initialProductId={initialProductId}
          disabled={isSubmitting || fields.length >= 100}
          onAdd={add}
        />
      </div>
      {!fields.length && (
        <p className='text-sm text-muted-foreground'>Add a product by name or SKU to start this sale.</p>
      )}
      {fields.map((line, index) => {
        const error = errors.lines?.[index]

        return (
          <article key={line.id} className='flex flex-col gap-4 border-t pt-4'>
            <div className='flex items-start gap-3'>
              {line.imageUrl && (
                <Image
                  src={line.imageUrl}
                  alt={line.name}
                  width={56}
                  height={56}
                  className='size-14 rounded-lg object-cover'
                />
              )}
              <div className='flex min-w-0 flex-1 flex-col gap-1 wrap-anywhere text-sm'>
                <h3 className='font-medium'>{line.name}</h3>
                <p className='text-muted-foreground'>
                  {[line.sku, line.selection, line.availability_mode === 'supplier' ? 'Supplier' : 'Owned stock']
                    .filter(Boolean).join(' · ')}
                </p>
                <p>Website price {formatServerMoney(line.websitePrice)} each</p>
              </div>
              <Button
                type='button'
                size='sm'
                variant='ghost'
                aria-label={`Remove ${line.name} ${line.selection}`}
                onClick={() => remove(index)}
              >
                Remove
              </Button>
            </div>
            <div className='grid gap-3 sm:grid-cols-2'>
              <Field>
                <FieldLabel htmlFor={`quantity-${index}`}>Quantity</FieldLabel>
                <Input
                  id={`quantity-${index}`}
                  className='h-10'
                  type='number'
                  min={1}
                  max={10000}
                  aria-invalid={!!error?.item?.quantity}
                  {...register(`lines.${index}.item.quantity`, {
                    valueAsNumber: true,
                    validate: value => (Number.isInteger(value) && value >= 1 && value <= 10000) ||
                      'Enter 1 to 10,000 whole pieces.',
                  })}
                />
                <FieldError errors={[error?.item?.quantity]} />
              </Field>
              <Field>
                <FieldLabel htmlFor={`price-${index}`}>Agreed price per piece (₦)</FieldLabel>
                <Input
                  id={`price-${index}`}
                  className='h-10'
                  inputMode='decimal'
                  aria-invalid={!!error?.unit_price}
                  {...register(`lines.${index}.unit_price`, {
                    validate: value => kobo(value) > 0 || 'Enter a positive price with up to two decimal places.',
                  })}
                />
                <FieldError errors={[error?.unit_price]} />
              </Field>
            </div>
          </article>
        )
      })}
    </section>
  )
}
