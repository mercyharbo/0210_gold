import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { AdminProductDetail } from '@/types/catalog'

export type DetailProps = { product: AdminProductDetail }

export function DetailSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className='min-w-0 gap-0 rounded-lg shadow-none'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>{title}</h2></CardTitle>
      </CardHeader>
      <CardContent className='flex min-w-0 flex-col gap-4 p-5 text-sm wrap-anywhere'>
        {children}
      </CardContent>
    </Card>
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
