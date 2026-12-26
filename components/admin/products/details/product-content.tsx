import { MarkdownContent } from '@/components/shared/markdown-content'
import { StatusBadge } from '@/components/ui/status-badge'
import { productHighlights, productLegacyDetails, productSpecifications } from '@/lib/catalog/product-information'
import { formatKaratLabel } from '@/lib/products/product-options'
import { guideLabels } from '@/lib/products/admin-guides'
import { DetailRow, DetailSection, type DetailProps } from './detail-section'

function TextList({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null

  return (
    <div className='flex flex-col gap-2'>
      <h3 className='font-medium'>{title}</h3>
      <ul className='flex list-disc flex-col gap-1 ps-5 text-gray-700'>
        {items.map((text, index) => <li key={index} className='whitespace-pre-wrap'>{text}</li>)}
      </ul>
    </div>
  )
}

export function ProductDescriptions({ product }: DetailProps) {
  return (
    <DetailSection title='Descriptions'>
      {product.short_description && (
        <div className='flex flex-col gap-2'>
          <h3 className='font-medium'>Short description</h3>
          <p className='whitespace-pre-wrap text-gray-700'>{product.short_description}</p>
        </div>
      )}
      <TextList title='Key highlights' items={productHighlights(product.key_highlights)} />
      {product.extended_description_markdown && (
        <div className='flex min-w-0 flex-col gap-2'>
          <h3 className='font-medium'>Extended description</h3>
          <MarkdownContent content={product.extended_description_markdown} />
        </div>
      )}
      <div className='flex flex-col gap-2'>
        <h3 className='font-medium'>Legacy description</h3>
        <p className='whitespace-pre-wrap text-gray-700'>{product.description || 'No description added.'}</p>
      </div>
    </DetailSection>
  )
}

export function ProductSpecifications({ product }: DetailProps) {
  const rows = productSpecifications(product)
  const karats = product.gold_karats?.map(formatKaratLabel)

  return (
    <DetailSection title='Specifications'>
      <dl>
        {rows.map(({ label, value }) => <DetailRow key={label} label={label}>{value}</DetailRow>)}
        <DetailRow label='Karats'>{karats?.join(', ') || '—'}</DetailRow>
        <DetailRow label='Sizes'>{product.sizes?.join(', ') || '—'}</DetailRow>
        <DetailRow label='Colours'>{product.colors?.join(', ') || '—'}</DetailRow>
      </dl>
      <TextList title='Additional details' items={productLegacyDetails(product.details)} />
      {product.note && (
        <div className='flex flex-col gap-2'>
          <h3 className='font-medium'>Product note</h3>
          <p className='whitespace-pre-wrap text-gray-700'>{product.note}</p>
        </div>
      )}
    </DetailSection>
  )
}

export function ProductGuides({ product }: DetailProps) {
  const guides = [product.care_guide, product.size_guide, product.authenticity_guide]

  return (
    <DetailSection title='Guides and authenticity'>
      {product.authenticity_information && (
        <div className='flex flex-col gap-2'>
          <h3 className='font-medium'>Verified product details</h3>
          <p className='whitespace-pre-wrap text-gray-700'>{product.authenticity_information}</p>
        </div>
      )}
      {!guides.some(Boolean) && <p className='text-gray-600'>No shared guides linked.</p>}
      {guides.map((guide) => guide && (
        <details key={guide.id} className='rounded-md border border-border p-4'>
          <summary className='cursor-pointer font-medium hover:underline'>
            {guideLabels[guide.kind]} · {guide.title}{' '}
            <StatusBadge status={guide.is_active ? 'active' : 'inactive'} />
          </summary>
          <div className='min-w-0 pt-4'>
            <MarkdownContent content={guide.content_markdown} />
          </div>
        </details>
      ))}
    </DetailSection>
  )
}
