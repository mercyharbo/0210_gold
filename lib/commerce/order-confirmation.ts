import type { CheckoutOrder } from '@/types/commerce'
import { fulfilmentLabels } from './account-orders'
import { paymentPresentation } from './payment-status'

export function refundProgress(status: CheckoutOrder['refund_status']) {
  switch (status) {
    case 'confirmed':
      return {
        label: 'Refund sent',
        message: 'Your refund has been sent. Your bank may take time to show the credit.',
      }
    case 'processing':
    case 'submitting':
    case 'requested':
      return {
        label: 'Refund in progress',
        message: 'Your refund is in progress. Check back here for confirmation.',
      }
    case 'failed':
    case 'review':
    case 'manual':
      return {
        label: 'Refund needs follow-up',
        message: 'Your refund needs follow-up. Please contact support with your order number.',
      }
    default:
      return {
        label: 'Refund pending',
        message: 'Your refund is pending. Contact support with your order number for an update.',
      }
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
      message: refundProgress(order.refund_status).message,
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
