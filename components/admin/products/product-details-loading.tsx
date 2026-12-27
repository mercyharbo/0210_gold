import { Skeleton } from '@/components/ui/skeleton'
import { ProductDetailLayout } from '@/components/catalog/product-detail-layout'

export function ProductDetailsLoading() {
  return (
    <div className='flex min-w-0 flex-col gap-8' role='status' aria-label='Loading product details'>
      <Skeleton className='h-8 w-full max-w-xs' />
      <ProductDetailLayout gallery={<Skeleton className='aspect-4/5 w-full' />}>
        <Skeleton className='h-10 w-3/4' />
        <Skeleton className='h-6 w-1/3' />
        <Skeleton className='h-28 w-full' />
        <Skeleton className='h-11 w-full' />
        <Skeleton className='h-48 w-full' />
      </ProductDetailLayout>
    </div>
  )
}
