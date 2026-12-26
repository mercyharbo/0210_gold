'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FieldGroup } from '@/components/ui/field'
import { ProductGuideSelector } from './product-guide-selector'

export function ProductGuidesCard() {
  return (
    <Card className='gap-5 rounded-lg border border-border shadow-none ring-0'>
      <CardHeader className='border-b border-border pb-4'>
        <CardTitle><h2 className='font-sans text-base font-semibold'>Care and sizing guides</h2></CardTitle>
      </CardHeader>
      <CardContent>
        <FieldGroup className='gap-5'>
          <ProductGuideSelector
            name='care_guide_id'
            kind='care'
            label='Care guide'
            placeholder='No care guide'
          />
          <ProductGuideSelector
            name='size_guide_id'
            kind='sizing'
            label='Size guide'
            placeholder='No size guide'
          />
        </FieldGroup>
      </CardContent>
    </Card>
  )
}
