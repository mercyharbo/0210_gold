'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatServerMoney } from '@/lib/commerce/money'
import type { AdminOverview } from '@/types/admin-overview'

function shortDate(value: string) {
  return new Intl.DateTimeFormat('en-NG', { day: 'numeric', month: 'short', timeZone: 'Africa/Lagos' }).format(new Date(value))
}

export function OverviewTrend({ data }: { data: AdminOverview }) {
  // Numeric conversion is only for chart coordinates; display values retain exact decimal strings.
  const points = data.trend.map((day) => ({ ...day, chartAmount: Number(day.payment_received) }))
  const hasPayments = data.metrics.paid_orders > 0

  return (
    <section aria-labelledby='payment-trend-title' className='flex h-full min-w-0 flex-col gap-6 rounded-xl border border-border bg-background p-5 sm:p-6'>
      <div className='flex flex-col gap-2'>
        <h2 id='payment-trend-title' className='text-base font-semibold'>Payment trend</h2>
        <p className='text-2xl font-semibold tabular-nums wrap-anywhere'>{formatServerMoney(data.metrics.payment_received)}</p>
        <p className='text-sm'>Gross website payments include delivery and declined orders, before refunds.</p>
      </div>
      {hasPayments ? (
        <div className='h-64 min-w-0' aria-hidden='true'>
          <ResponsiveContainer width='100%' height='100%'>
            <BarChart data={points} accessibilityLayer={false}>
              <CartesianGrid vertical={false} stroke='var(--border)' />
              <XAxis dataKey='date' tickFormatter={shortDate} tickLine={false} axisLine={false} minTickGap={35} fontSize={12} />
              <YAxis tickFormatter={(value: number) => new Intl.NumberFormat('en-NG', { notation: 'compact' }).format(value)} tickLine={false} axisLine={false} fontSize={12} />
              <Tooltip
                labelFormatter={(value) => shortDate(String(value))}
                formatter={(_value, _name, item) => [formatServerMoney(item.payload.payment_received), 'Payment received']}
                cursor={{ fill: 'var(--muted)' }}
              />
              <Bar dataKey='chartAmount' fill='var(--primary)' radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <div className='flex h-64 items-center justify-center rounded-lg bg-gray-50 p-6 text-center text-sm'>
          No verified payments in this period.
        </div>
      )}
      <details className='text-sm'>
        <summary className='w-fit cursor-pointer rounded-sm underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-primary'>View daily payment figures</summary>
        <div className='max-h-64 overflow-auto py-3'>
          <table className='w-full text-left'>
            <caption className='sr-only'>Daily verified payment amounts and paid order counts</caption>
            <thead><tr><th scope='col' className='p-2'>Date</th><th scope='col' className='p-2'>Payment received</th><th scope='col' className='p-2'>Paid orders</th></tr></thead>
            <tbody>{data.trend.map((day) => (
              <tr key={day.date} className='border-t border-border'>
                <th scope='row' className='p-2 font-medium'>{shortDate(day.date)}</th>
                <td className='p-2 tabular-nums'>{formatServerMoney(day.payment_received)}</td>
                <td className='p-2 tabular-nums'>{day.paid_orders}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </section>
  )
}
