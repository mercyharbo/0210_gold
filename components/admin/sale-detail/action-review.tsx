import { kobo, naira } from '@/lib/admin/sale-draft'
import type { ActionFields, SaleAction } from '@/lib/admin/sale-detail'
import { formatServerMoney } from '@/lib/commerce/money'

export type Review = {
  action: SaleAction
  values: ActionFields
  key: string
  due: string
  collected: string
  owned: number
}

export function ActionReview({ review }: { review: Review }) {
  const { action, values, collected, due, owned } = review

  if (action === 'payment') {
    const remaining = kobo(due) - kobo(values.amount)

    return (
      <div className='grid gap-3 text-sm wrap-anywhere'>
        <p>Receipt · {values.receipt}</p>
        <p>Received now · {formatServerMoney(values.amount)}</p>
        <p className='font-medium'>New balance · {formatServerMoney(naira(remaining))}</p>
        <p>{remaining === BigInt(0) ? 'This completes payment.' : 'This sale will remain open.'} Stock stays unchanged.</p>
      </div>
    )
  }

  return (
    <div className='grid gap-3 text-sm wrap-anywhere'>
      <p>Previously collected · {formatServerMoney(collected)}</p>
      <p>Reason · {values.reason}</p>
      <p className='font-medium'>
        {owned && values.restock === 'yes' ? `Owned pieces to restore · ${owned}` : 'Stock stays unchanged.'}
      </p>
      <p>This closes the whole sale. Handle any repayment separately and keep proof.</p>
    </div>
  )
}
