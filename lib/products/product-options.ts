export const productSizeOptions = [
  'one size',
  'xs',
  's',
  'm',
  'l',
  'xl',
  'xxl',
  '37',
  '38',
  '39',
  '40',
  '41',
  '42',
] as const

export const namedSizeOptions = [
  'one size',
  'xs',
  's',
  'm',
  'l',
  'xl',
  'xxl',
] as const

export const NUMERIC_SIZE_PATTERN = /^[1-9][0-9]?(?:\.5)?$/

export function isSupportedSize(value: string): boolean {
  return (
    (namedSizeOptions as readonly string[]).includes(value) ||
    NUMERIC_SIZE_PATTERN.test(value)
  )
}

export const productColorOptions = [
  'gold',
  'black',
  'cream',
  'ivory',
  'white',
  'brown',
  'neutral',
  'sage',
  'blush',
  'rose',
  'taupe',
  'lavender',
  'slate',
] as const

export const productLabelOptions = [
  'best seller',
  'new in',
  'featured',
] as const

export const productTypeOptions = [
  { value: 'jewellery', label: 'Jewellery' },
  { value: 'clothing', label: 'Clothing' },
  { value: 'footwear', label: 'Footwear' },
  { value: 'bag', label: 'Bag' },
  { value: 'accessory', label: 'Accessory' },
  { value: 'other', label: 'Other' },
] as const

export const productAudienceOptions = [
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
  { value: 'unisex', label: 'Unisex' },
  { value: 'children', label: 'Children' },
] as const

export function formatKaratLabel(karat: string): string {
  return karat.replace(/k$/i, 'K')
}
