import Link from '@/components/storefront/navigation-link'

import { MarkdownContent } from '@/components/shared/markdown-content'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import {
  activeProductGuide,
  hasProductDetails,
  productAuthenticity,
  productExtendedDescription,
} from '@/lib/catalog/product-information'
import type { CatalogProduct } from '@/types/catalog'

import { ProductGuideSection } from './product-guide-section'
import { ProductSpecifications } from './product-specifications'

export function ProductInformation({ product }: { product: CatalogProduct }) {
  const showDetails = hasProductDetails(product)
  const extendedDescription = productExtendedDescription(product)
  const careGuide = activeProductGuide(product.care_guide, 'care')
  const sizeGuide = activeProductGuide(product.size_guide, 'sizing')
  const authenticityGuide = activeProductGuide(product.authenticity_guide, 'authenticity')
  const authenticity = productAuthenticity(product)

  return (
    <Accordion
      type='single'
      collapsible
      defaultValue={showDetails ? 'details' : undefined}
      className='border-y border-gray-200'
    >
      {showDetails && (
        <AccordionItem value='details' className='border-gray-200'>
          <AccordionTrigger className='rounded-none py-5 text-sm'>Product details</AccordionTrigger>
          <AccordionContent className='h-auto pb-5'>
            <ProductSpecifications product={product} />
          </AccordionContent>
        </AccordionItem>
      )}

      {extendedDescription && (
        <AccordionItem value='description' className='border-gray-200'>
          <AccordionTrigger className='rounded-none py-5 text-sm'>Description</AccordionTrigger>
          <AccordionContent className='h-auto pb-5'>
            <MarkdownContent content={extendedDescription} />
          </AccordionContent>
        </AccordionItem>
      )}

      {careGuide && (
        <AccordionItem value='care' className='border-gray-200'>
          <AccordionTrigger className='rounded-none py-5 text-sm'>Care instructions</AccordionTrigger>
          <AccordionContent className='h-auto pb-5'>
            <ProductGuideSection guide={careGuide} />
          </AccordionContent>
        </AccordionItem>
      )}

      {sizeGuide && (
        <AccordionItem value='sizing' className='border-gray-200'>
          <AccordionTrigger className='rounded-none py-5 text-sm'>Size guide</AccordionTrigger>
          <AccordionContent className='h-auto pb-5'>
            <ProductGuideSection guide={sizeGuide} />
          </AccordionContent>
        </AccordionItem>
      )}

      {(authenticity || authenticityGuide) && (
        <AccordionItem value='authenticity' className='border-gray-200'>
          <AccordionTrigger className='rounded-none py-5 text-sm'>Authenticity</AccordionTrigger>
          <AccordionContent className='h-auto pb-5'>
            <div className='flex min-w-0 flex-col gap-4'>
              {authenticity && (
                <p className='whitespace-pre-line break-words text-sm leading-7 text-gray-700'>
                  {authenticity}
                </p>
              )}
              {authenticityGuide && <ProductGuideSection guide={authenticityGuide} />}
            </div>
          </AccordionContent>
        </AccordionItem>
      )}

      <AccordionItem value='delivery' className='border-gray-200'>
        <AccordionTrigger className='rounded-none py-5 text-sm'>Delivery & order support</AccordionTrigger>
        <AccordionContent className='h-auto pb-5 leading-7'>
          For delivery information and help with your order,{' '}
          <Link href='/faq' className='text-foreground hover:text-primary'>read our FAQs</Link>
          {' '}or{' '}
          <Link href='/contact' className='text-foreground hover:text-primary'>contact 0210 Gold</Link>.
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}
