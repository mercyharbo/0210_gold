import type { ReactNode } from 'react'
import { AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import type { AdminProductDetail } from '@/types/catalog'

export type DetailProps = { product: AdminProductDetail }

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AccordionItem value={title} className='min-w-0 border-gray-200'>
      <AccordionTrigger className='rounded-none py-5 text-sm'>{title}</AccordionTrigger>
      <AccordionContent className='h-auto pb-5'>
        <div className='flex min-w-0 flex-col gap-4 text-sm wrap-anywhere'>{children}</div>
      </AccordionContent>
    </AccordionItem>
  )
}

export function DetailRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-border py-3 first:pt-0 last:border-0 last:pb-0'>
      <dt className='text-gray-600'>{label}</dt>
      <dd className='min-w-0 font-medium'>{children}</dd>
    </div>
  )
}
