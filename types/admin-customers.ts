import type { components, operations } from './api-schema'

type DirectoryQuery = NonNullable<operations['listAdminCustomers']['parameters']['query']>
export type CustomerControls = Required<Pick<DirectoryQuery, 'buyer' | 'sort' | 'direction'>>
export type CustomerMetrics = components['schemas']['CustomerMetrics']

export type AdminCustomer = components['schemas']['CustomerData']
export type AdminCustomerPage = components['schemas']['Page_CustomerData_']
export type CustomerOrderRow = Pick<components['schemas']['AdminOrderData'], 'id' | 'created_at' | 'status' | 'fulfilment_status' | 'total' | 'items'>
