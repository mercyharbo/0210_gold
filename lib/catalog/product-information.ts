import type { CatalogGuide, CatalogProduct } from '@/types/catalog'

export type ProductSpecification = {
  label: string
  value: string
}

const POSITIVE_DECIMAL_PATTERN = /^\d+(?:\.\d+)?$/

function trimmedText(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : ''
}

export function productSummary(product: Pick<CatalogProduct, 'short_description' | 'description'>): string {
  return trimmedText(product.short_description) || trimmedText(product.description)
}

export function productHighlights(highlights: string[] | null | undefined): string[] {
  if (!Array.isArray(highlights)) return []

  return highlights
    .map((item) => trimmedText(item))
    .filter(Boolean)
}

export function formatMeasurement(
  value: string | number | null | undefined,
  unit: 'g' | 'mm',
): string | null {
  if (value === null || value === undefined) return null

  const raw = typeof value === 'number'
    ? (Number.isFinite(value) && value > 0 ? String(value) : '')
    : value.trim()

  if (!raw || !POSITIVE_DECIMAL_PATTERN.test(raw)) return null

  const [integerPart, fractionalPart = ''] = raw.split('.')
  const normalizedInteger = integerPart.replace(/^0+(?=\d)/, '')
  const normalizedFraction = fractionalPart.replace(/0+$/, '')
  const normalized = normalizedFraction
    ? `${normalizedInteger}.${normalizedFraction}`
    : normalizedInteger

  if (normalized === '0') return null

  return `${normalized} ${unit}`
}

export function productSpecifications(product: CatalogProduct): ProductSpecification[] {
  const rows: Array<[string, string | null]> = [
    ['Product code', trimmedText(product.sku) || null],
    ['Material', trimmedText(product.material) || null],
    ['Weight', formatMeasurement(product.gold_weight_grams, 'g')],
    ['Length', formatMeasurement(product.length_mm, 'mm')],
    ['Width', formatMeasurement(product.width_mm, 'mm')],
    ['Height', formatMeasurement(product.height_mm, 'mm')],
  ]

  return rows
    .filter((entry): entry is [string, string] => Boolean(entry[1]))
    .map(([label, value]) => ({ label, value }))
}

export function productLegacyDetails(details: string[] | null | undefined): string[] {
  if (!Array.isArray(details)) return []

  return details
    .map((item) => trimmedText(item))
    .filter(Boolean)
}

export function productExtendedDescription(product: Pick<CatalogProduct, 'extended_description_markdown'>): string {
  return trimmedText(product.extended_description_markdown)
}

export function productAuthenticity(product: Pick<CatalogProduct, 'authenticity_information'>): string {
  return trimmedText(product.authenticity_information)
}

export function activeProductGuide(
  guide: CatalogGuide | null | undefined,
  expectedKind?: CatalogGuide['kind'],
): CatalogGuide | null {
  if (!guide || !guide.is_active) return null
  if (expectedKind && guide.kind !== expectedKind) return null
  if (!trimmedText(guide.content_markdown)) return null

  return guide
}

export function hasProductDetails(product: CatalogProduct): boolean {
  return (
    productSpecifications(product).length > 0 ||
    productLegacyDetails(product.details).length > 0 ||
    Boolean(trimmedText(product.note))
  )
}
