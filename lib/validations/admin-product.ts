import type { components } from '@/types/api-schema'

export type ProductWrite = components['schemas']['ProductBody']
export { productFormSchema, type ProductFormValues } from './admin-product-schema'
export { rangeFormOptions } from './product-gold-options'
export { productFormValues } from '@/lib/products/product-form-values'
export { productPayload } from '@/lib/products/product-payload'
