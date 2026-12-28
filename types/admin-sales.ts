import type { components, operations } from './api-schema'
import type { CartLine } from './commerce'

type Schemas = components['schemas']
export type SaleBatch = Schemas['SaleBatch']
export type RecordedSale = Schemas['SaleData']
export type BalancePayment = Schemas['BalancePayment']
export type CloseSale = Schemas['CloseBody']
type SalesQuery = NonNullable<operations['listExternalSales']['parameters']['query']>
export type SaleFilters = {
  q: string
  date_from: string
  date_to: string
  channel: NonNullable<SalesQuery['channel']> | ''
  status: NonNullable<SalesQuery['status']> | ''
  outstanding_only: boolean
}
export type SaleTotals = Schemas['SaleSummary']
export type SaleSearch = Pick<NonNullable<operations['listSaleProducts']['parameters']['query']>, 'q' | 'page' | 'product_id'>

export type DraftLine = {
  item: CartLine
  availability_mode: Schemas['SaleItem']['availability_mode']
  name: string
  sku: string | null
  imageUrl: string | null
  selection: string
  websitePrice: string
  unit_price: string
}

export type SaleForm = {
  channel: SaleBatch['channel']
  receipt: string
  payment: 'full' | 'deposit'
  amount: string
  name: string
  phone: string
  email: string
  lines: DraftLine[]
}
