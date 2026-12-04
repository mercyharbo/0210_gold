import type { components, operations } from './api-schema'

export type AdminOrder = components['schemas']['AdminOrderData']
export type AdminOrderPage = components['schemas']['AdminOrderPage']
export type AdminOrderQuery = NonNullable<operations['listAdminOrders']['parameters']['query']>
