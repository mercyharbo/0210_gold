import type { components } from './api-schema'

export type AdminCustomer = components['schemas']['CustomerData']
export type AdminCustomerPage = components['schemas']['Page_CustomerData_']
export type CustomerOrderRow = Pick<components['schemas']['AdminOrderData'], 'id' | 'created_at' | 'status' | 'fulfilment_status' | 'total'>
