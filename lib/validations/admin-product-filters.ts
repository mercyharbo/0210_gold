import type { ProductListFilters } from '@/stores/admin-products-ui'

const MONEY_PATTERN = /^\d{1,14}(?:\.\d{1,2})?$/
const NON_NEGATIVE_INT_PATTERN = /^\d+$/

export type RangeValidationResult = {
  min: string
  max: string
  minError: string | null
  maxError: string | null
}

export type ProductRangeValidation = {
  price: RangeValidationResult
  stock: RangeValidationResult
  hasErrors: boolean
}

function validatePriceBound(raw: string): { value: string; error: string | null } {
  const trimmed = raw.trim()

  if (!trimmed) return { value: '', error: null }

  if (!MONEY_PATTERN.test(trimmed)) {
    return {
      value: '',
      error: 'Enter a non-negative amount with up to 2 decimal places.',
    }
  }

  return { value: trimmed, error: null }
}

function validateStockBound(raw: string): { value: string; error: string | null } {
  const trimmed = raw.trim()

  if (!trimmed) return { value: '', error: null }

  if (!NON_NEGATIVE_INT_PATTERN.test(trimmed)) {
    return {
      value: '',
      error: 'Enter a non-negative whole number.',
    }
  }

  const parsed = Number(trimmed)

  if (!Number.isSafeInteger(parsed)) {
    return {
      value: '',
      error: 'Enter a smaller whole number.',
    }
  }

  return { value: String(parsed), error: null }
}

function compareDecimalStrings(left: string, right: string): number {
  const [leftInt, leftFrac = ''] = left.split('.')
  const [rightInt, rightFrac = ''] = right.split('.')
  const normalizedLeftInt = leftInt.replace(/^0+(?=\d)/, '')
  const normalizedRightInt = rightInt.replace(/^0+(?=\d)/, '')

  if (normalizedLeftInt.length !== normalizedRightInt.length) {
    return normalizedLeftInt.length < normalizedRightInt.length ? -1 : 1
  }

  if (normalizedLeftInt !== normalizedRightInt) {
    return normalizedLeftInt < normalizedRightInt ? -1 : 1
  }

  const maxFracLength = Math.max(leftFrac.length, rightFrac.length)
  const paddedLeftFrac = leftFrac.padEnd(maxFracLength, '0')
  const paddedRightFrac = rightFrac.padEnd(maxFracLength, '0')

  if (paddedLeftFrac === paddedRightFrac) return 0

  return paddedLeftFrac < paddedRightFrac ? -1 : 1
}

export function validateProductRangeFilters(
  filters: Pick<ProductListFilters, 'minPrice' | 'maxPrice' | 'stockMin' | 'stockMax'>,
): ProductRangeValidation {
  const minPrice = validatePriceBound(filters.minPrice)
  const maxPrice = validatePriceBound(filters.maxPrice)
  const minStock = validateStockBound(filters.stockMin)
  const maxStock = validateStockBound(filters.stockMax)

  let priceMaxError = maxPrice.error

  if (
    !minPrice.error &&
    !maxPrice.error &&
    minPrice.value !== '' &&
    maxPrice.value !== '' &&
    compareDecimalStrings(minPrice.value, maxPrice.value) > 0
  ) {
    priceMaxError = 'Maximum price must be greater than or equal to minimum price.'
  }

  let stockMaxError = maxStock.error

  if (
    !minStock.error &&
    !maxStock.error &&
    minStock.value !== '' &&
    maxStock.value !== '' &&
    Number(minStock.value) > Number(maxStock.value)
  ) {
    stockMaxError = 'Maximum stock must be greater than or equal to minimum stock.'
  }

  const hasErrors = Boolean(minPrice.error || priceMaxError || minStock.error || stockMaxError)

  return {
    price: {
      min: minPrice.error || priceMaxError ? '' : minPrice.value,
      max: minPrice.error || priceMaxError ? '' : maxPrice.value,
      minError: minPrice.error,
      maxError: priceMaxError,
    },
    stock: {
      min: minStock.error || stockMaxError ? '' : minStock.value,
      max: minStock.error || stockMaxError ? '' : maxStock.value,
      minError: minStock.error,
      maxError: stockMaxError,
    },
    hasErrors,
  }
}

export function countActiveProductFilters(filters: ProductListFilters): number {
  const hasPriceRange = Boolean(filters.minPrice.trim() || filters.maxPrice.trim())
  const hasStockRange = Boolean(filters.stockMin.trim() || filters.stockMax.trim())

  return [
    Boolean(filters.category),
    Boolean(filters.status),
    Boolean(filters.label),
    Boolean(filters.availability),
    hasPriceRange,
    hasStockRange,
    filters.sort !== 'newest',
  ].filter(Boolean).length
}

export function hasActiveProductFilters(filters: ProductListFilters): boolean {
  return Boolean(filters.search.trim()) || countActiveProductFilters(filters) > 0
}
