import type { CatalogProduct } from '@/types/catalog'

export function formatRecordedStock(
  product: Pick<CatalogProduct, 'availability_mode' | 'stock'>,
): string {
  if (product.availability_mode === 'supplier' && product.stock <= 0) {
    return '—'
  }

  return `${product.stock} ${product.stock === 1 ? 'piece' : 'pieces'}`
}

export function ProductAvailability({
  product,
}: {
  product: Pick<CatalogProduct, 'availability_mode' | 'supplier_available'>
}) {
  if (product.availability_mode === 'supplier') {
    return (
      <div className='flex flex-col gap-0.5 text-xs'>
        <span className='font-medium text-foreground'>Supplier-backed</span>
        <span className={product.supplier_available ? 'text-success' : 'text-gray-600'}>
          {product.supplier_available ? 'Available' : 'Unavailable'}
        </span>
      </div>
    )
  }

  return (
    <span className='text-xs font-medium text-foreground'>Owned stock</span>
  )
}
