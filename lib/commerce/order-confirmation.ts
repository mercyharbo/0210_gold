import type { CheckoutOrder } from '@/types/commerce'
import { fulfilmentLabels } from './account-orders'
import { paymentPresentation } from './payment-status'

function refundMessage(status: CheckoutOrder['refund_status']) {
  switch (status) {
    case 'confirmed':
      return 'Your refund has been sent. Your bank may take time to show the credit.'
    case 'processing':
    case 'submitting':
    case 'requested':
      return 'Your refund is in progress. Check back here for confirmation.'
    case 'failed':
    case 'review':
    case 'manual':
      return 'Your refund needs follow-up. Please contact support with your order number.'
    default:
      return 'Your refund is pending. Contact support with your order number for an update.'
  }
}

export function orderConfirmation(order: CheckoutOrder) {
  if (order.status !== 'paid') {
    const { title, message } = paymentPresentation(order, false)
    return { title, message, canTrack: false }
  }

  if (order.acceptance_status === 'declined') {
    return {
      title: 'We couldn’t accept your order',
      message: refundMessage(order.refund_status),
      canTrack: false,
    }
  }

  if (order.acceptance_status === 'pending') {
    return {
      title: 'Payment confirmed',
      message: 'Your order is pending acceptance. We’re checking availability. Refresh this page for updates. You don’t need to pay again.',
      canTrack: false,
    }
  }

  const accepted = order.acceptance_status === 'accepted'
  const legacy = order.acceptance_status === 'not_required'

  return {
    title: accepted ? 'Order accepted' : 'Payment confirmed',
    message: accepted || legacy ? fulfilmentLabels[order.fulfilment_status] : 'Refresh for an order update.',
    canTrack: accepted || legacy,
  }
}
