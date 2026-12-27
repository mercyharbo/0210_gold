import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { formatServerMoney } from '@/lib/commerce/money'
import { wat } from '@/lib/pricing/gold-pricing'
import { actorLabel, changeLabel, methodLabels, versionPrice } from '@/lib/pricing/history'
import { difference } from '@/lib/pricing/market'
import { formatKaratLabel } from '@/lib/products/product-options'
import { useStorePricingHistory } from '@/stores/hooks/use-pricing-history'
import type { RateVersion } from '@/types/pricing-history'

function Section({ title, rows }: { title: string; rows: [string, string][] }) {
  return (
    <section className='grid gap-3 border-t p-4'>
      <h3 className='font-semibold'>{title}</h3>
      <dl className='grid min-w-0 gap-3 text-sm'>
        {rows.map(([name, value]) => (
          <div key={name} className='grid gap-1 wrap-anywhere'>
            <dt className='text-gray-600'>{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

export function HistoryDetails({ item, owner }: { item: RateVersion; owner: boolean }) {
  const { select } = useStorePricingHistory()
  const calculation: [string, string][] = []
  const activity: [string, string][] = [
    ['Administrator', actorLabel(item.actor_name, item.actor_id)],
    ['Recorded', wat(item.recorded_at)],
    ['Observed', wat(item.observed_at)],
    ['Revision ID', item.id],
  ]

  if (item.expires_at) activity.push(['Approval expiry', wat(item.expires_at)])
  if (owner && item.source_label) activity.push(['Source', item.source_label])
  if (owner && item.market_reference) {
    calculation.push(
      ['Market reference', formatServerMoney(item.market_reference)],
      ['Supplier cost', item.supplier_cost ? formatServerMoney(item.supplier_cost) : 'Not recorded'],
      ['Calculation method', methodLabels[item.method]],
      ['Markup', item.markup_percent ? item.markup_percent + '%' : 'Not applied'],
      ['Gross spread before expenses', difference(item.gross_spread)],
    )
  }

  return (
    <Sheet open onOpenChange={(open) => { if (!open) select(null) }}>
      <SheetContent className='overflow-y-auto'>
        <SheetHeader>
          <SheetTitle>{formatKaratLabel(item.karat)} {item.basis} rate</SheetTitle>
          <SheetDescription>{methodLabels[item.method]} · NGN per gram</SheetDescription>
        </SheetHeader>
        <Section
          title='Price change'
          rows={[
            ['Previous rate', item.previous_rate ? formatServerMoney(item.previous_rate) : 'Not recorded'],
            ['New rate', versionPrice(item)],
            ['Amount change', difference(item.change)],
            ['Percentage change', changeLabel(item)],
          ]}
        />
        {calculation.length > 0 && <Section title='Pricing calculation' rows={calculation} />}
        <Section title='Activity' rows={activity} />
      </SheetContent>
    </Sheet>
  )
}
