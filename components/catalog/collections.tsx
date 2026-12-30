import { CollectionCard } from './collection-card'
import Link from '@/components/storefront/navigation-link'

import { Button } from '@/components/ui/button'
import type { CollectionCardData } from '@/lib/catalog/public-collections'

export function CatalogCollections({ categories }: { categories: CollectionCardData[] }) {
  return (
    <section aria-labelledby='collections-heading' className='flex w-full flex-col gap-10 pb-12 pt-10 md:gap-16'>
      <div className='flex flex-col gap-4 px-6'>
        <h1 id='collections-heading' className='text-2xl font-semibold leading-snug md:text-4xl'>
          Our collections
        </h1>

        <p className='max-w-lg text-sm leading-relaxed'>
          Browse by collection to find pieces for everyday wear and special occasions.
        </p>
      </div>

      {categories.length > 0 ? (
        <div className='grid grid-cols-1 md:grid-cols-2'>
          {categories.map((category) => (
            <CollectionCard key={category.id} category={category} />
          ))}
        </div>
      ) : (
        <div className='flex flex-col items-start gap-4 px-6 py-12'>
          <h2 className='text-xl font-medium'>No collections to explore yet</h2>
          <p className='text-sm'>Our collections will appear here when they are available.</p>

          <Button asChild className='h-11 rounded-none bg-secondary px-5 text-primary-foreground hover:bg-primary'>
            <Link href='/shop'>Explore the shop</Link>
          </Button>
        </div>
      )}
    </section>
  )
}
