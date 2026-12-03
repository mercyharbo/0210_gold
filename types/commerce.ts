import type { components } from './api-schema'

type Schemas = components['schemas']

export type CartQuoteBody = Schemas['CartQuoteBody']
export type CartQuote = Schemas['CartQuoteData']
export type CartLine = CartQuoteBody['items'][number]
export type PricedCartLine = CartQuote['items'][number]
export type CheckoutQuoteBody = Schemas['QuoteBody']
export type CheckoutQuote = Schemas['QuoteData']
export type CheckoutType = NonNullable<Schemas['QuoteBody']['checkout_type']>
export type CheckoutOrder = Schemas['OrderData']
export type CreateOrderBody = Schemas['OrderBody']
export type PaymentAttempt = Schemas['AttemptData']
export type GuestCheckoutSession = Schemas['GuestSessionData']
