export type CartProductSnapshot = {
  id: string
  slug: string
  name: string
  category: string
  imageSrc: string
  imageAlt: string
}

export type CartItem = {
  product: CartProductSnapshot
  quantity: number
  reviewedUnitPrice?: string
  selectedVariantId?: string
  selectedSize?: string
  selectedColor?: string
  selectedKarat?: string
  selectedGoldOptionId?: string
  selectedWeight?: string
  selectedRangeWeight?: number
}
