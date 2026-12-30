import Image from 'next/image'
import Link from '@/components/storefront/navigation-link'
import { collectionPath } from '@/lib/catalog/collection'
import type { CollectionCardData } from '@/lib/catalog/public-collections'

function productLabel(count: number) {
  if (count === 0) return 'No pieces listed yet'
  return count === 1 ? '1 design' : `${count} designs`
}

export function CollectionCard({ category }: { category: CollectionCardData }) {
  const image = category.images[0]
  const action = category.product_count === 0 ? 'View collection' : 'Shop collection'
  const count = category.product_count === undefined ? undefined : productLabel(category.product_count)

  return (
    <article className='min-w-0 bg-gray-100'>
      <Link
        href={collectionPath(category.slug)}
        aria-label={[`${action} ${category.name}`, count].filter(Boolean).join(', ')}
        className='group relative isolate flex aspect-4/5 min-h-full w-full items-end
          focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-primary'
      >
        {image && (
          <>
            <Image
              src={image.url}
              alt={image.alt || category.name}
              fill
              sizes='(max-width: 767px) 100vw, 50vw'
              className='object-cover'
            />
            <div aria-hidden='true' className='absolute inset-0 bg-secondary/60' />
          </>
        )}
        <div className={`relative flex w-full flex-col items-start gap-4 p-6 wrap-anywhere md:p-8
          ${image ? 'text-primary-foreground' : 'text-foreground'}`}>
          <div className='flex flex-col gap-2'>
            <p className='text-sm font-medium'>
              {category.is_featured && 'Featured · '}
              {category.category_type}{count && ` · ${count}`}
            </p>
            <h2 className='text-3xl font-semibold leading-snug md:text-4xl'>{category.name}</h2>
          </div>
          {category.description && (
            <p className='line-clamp-3 max-w-md whitespace-pre-line text-sm leading-relaxed'>
              {category.description}
            </p>
          )}
          <span className='inline-flex min-h-11 items-center bg-background px-4 text-sm font-medium text-foreground
            group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:underline'>
            {action}
          </span>
        </div>
      </Link>
    </article>
  )
}
