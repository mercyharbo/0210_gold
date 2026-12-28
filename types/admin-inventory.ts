import type { components, operations } from './api-schema'

export type StockAdjustment = components['schemas']['Adjustment']
export type InventoryPage = components['schemas']['InventoryPage']
export type InventoryItem = components['schemas']['InventoryItem']
export type InventoryOption = components['schemas']['InventoryOption']
export type InventoryQuery = NonNullable<operations['listInventoryStock']['parameters']['query']>
export type InventoryFilters = {
  [Key in 'q' | 'category' | 'availability_mode' | 'availability']: NonNullable<InventoryQuery[Key]> | ''
}
