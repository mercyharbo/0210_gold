import { Button } from '@/components/ui/button'
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from '@/components/ui/dialog'
import { amounts } from '@/lib/admin/sale-draft'
import { formatServerMoney } from '@/lib/commerce/money'
import type { SaleBatch, SaleForm } from '@/types/admin-sales'
import { channels } from '@/lib/admin/sale-history'
import { SaleSummary } from './sale-summary'

export type Review = {
  form: SaleForm
  payload: SaleBatch
  key: string
  uncertain?: boolean
}

type Props = {
  review: Review
  saving: boolean
  edit: () => void
  confirm: () => void
}

export function SaleReview({ review, saving, edit, confirm }: Props) {
  const { form, payload, uncertain } = review
  const contact = [form.name, form.phone, form.email].filter(Boolean).join(' · ')

  if (uncertain) {
    return (
      <section className='flex flex-col gap-3 rounded-xl border p-4 text-sm'>
        <p role='alert' className='wrap-anywhere'>
          We couldn’t confirm sale {payload.reference}. Retry this same sale to check it safely.
          If this continues, verify the reference before entering another sale.
        </p>
        <Button className='self-start' disabled={saving} onClick={confirm}>
          {saving ? 'Checking…' : 'Retry same sale'}
        </Button>
      </section>
    )
  }

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !saving) edit() }}>
      <DialogContent className='max-h-[90dvh] overflow-y-auto' showCloseButton={!saving}>
        <DialogHeader>
          <DialogTitle>Review sale</DialogTitle>
          <DialogDescription>
            Confirm payment was received outside the website. Owned pieces leave available stock now, even for deposits.
            Supplier items leave stock counts unchanged.
          </DialogDescription>
        </DialogHeader>
        <div className='grid gap-1 wrap-anywhere text-sm'>
          <p>{channels[form.channel]} · {payload.reference}</p>
          <p>Receipt {payload.receipt}</p>
          {contact && <p>{contact}</p>}
        </div>
        <ul className='divide-y border-y text-sm'>
          {form.lines.map((line, index) => (
            <li key={index} className='grid gap-1 wrap-anywhere py-3'>
              <p className='font-medium'>{line.name} · {line.item.quantity} × {formatServerMoney(line.unit_price)}</p>
              <p className='text-muted-foreground'>
                {[line.sku, line.selection, line.availability_mode === 'supplier' ? 'Supplier' : 'Owned stock']
                  .filter(Boolean).join(' · ')}
              </p>
              <p>Current website price {formatServerMoney(line.websitePrice)} each</p>
            </li>
          ))}
        </ul>
        <SaleSummary values={amounts(form)} />
        <DialogFooter>
          <Button variant='outline' disabled={saving} onClick={edit}>Edit sale</Button>
          <Button disabled={saving} onClick={confirm}>
            {saving ? 'Saving…' : 'Confirm sale'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
