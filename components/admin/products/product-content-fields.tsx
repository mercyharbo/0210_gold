import { ProductDescriptions } from './product-descriptions'
import { ProductHighlights } from './product-highlights'
import { ProductSpecifications } from './product-specifications'

export function ProductContentFields() {
  return (
    <>
      <ProductDescriptions />
      <ProductHighlights />
      <ProductSpecifications />
    </>
  )
}
