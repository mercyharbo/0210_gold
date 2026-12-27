import type { components } from './api-schema'

type Schemas = components['schemas']
export type AdminSettings = Schemas['AdminSettings']
export type SettingsPatch = Schemas['GeneralEdit'] | Schemas['DeliveryEdit']
export type DeliveryPreview = Schemas['DeliveryPreview']
export type DeliveryExample = Schemas['DeliveryExample']
