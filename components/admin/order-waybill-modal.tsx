'use client'

import type { OrderReceiptData } from '@/types/order-receipt'
import { createOrderReceiptHtml } from './order-receipt'

export type { OrderReceiptData } from '@/types/order-receipt'

export function printOrderWaybill(order: OrderReceiptData) {
  const printWindow = window.open('', '_blank', 'width=900,height=1100')

  if (!printWindow) {
    window.alert('Please allow pop-ups for this site, then try printing the waybill again.')
    return
  }

  printWindow.opener = null
  printWindow.document.open()
  printWindow.document.write(createOrderReceiptHtml(order))
  printWindow.addEventListener('load', () => {
    printWindow.focus()
    printWindow.print()
  }, { once: true })
  printWindow.document.close()
}
