import { productHighlights } from '@/lib/catalog/product-information'

export function ProductHighlights({ highlights }: { highlights?: string[] | null }) {
  const items = productHighlights(highlights)

  if (items.length === 0) return null

  return (
    <section aria-labelledby='product-highlights-heading' className='flex min-w-0 flex-col gap-2.5'>
      <h2 id='product-highlights-heading' className='text-sm font-medium text-foreground'>
        Key highlights
      </h2>

      <ul className='flex list-disc flex-col gap-1.5 pl-5 text-sm leading-6 text-gray-700'>
        {items.map((item, index) => (
          <li key={`${index}-${item}`} className='break-words'>
            {item}
          </li>
        ))}
      </ul>
    </section>
  )
}
