export type BachsEvent = { type: string; data?: unknown }

export type BachsBrowser = {
  Initialize: (options: { baseUrl?: string }) => void
  Checkout: {
    open: (options: {
      checkoutUrl: string
      onEvent: (event: BachsEvent) => void
      options?: { autoCloseOnComplete: boolean }
    }) => Promise<unknown>
    close: () => void
  }
}

export type BachsPaymentSession = {
  checkoutUrl: string
  orderId: string
  checkoutType: 'guest' | 'signed_in'
}

declare global {
  interface Window {
    Bachs?: BachsBrowser
  }
}
