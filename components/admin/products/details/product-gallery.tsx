import { useState } from 'react'
import Image from 'next/image'
import { ChevronLeft, ChevronRight, Expand, Package } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { DetailSection, type DetailProps } from './detail-section'

export function ProductGallery({ product }: DetailProps) {
  const [selection, setSelection] = useState(0)
  const { images, name } = product
  const count = images.length
  const index = selection < count ? selection : 0
  const current = images[index]

  if (!current) {
    return (
      <DetailSection title='Gallery'>
        <div className='flex min-h-48 flex-col items-center justify-center gap-2 rounded-md bg-gray-50 text-gray-600'>
          <Package aria-hidden />No images added
        </div>
      </DetailSection>
    )
  }

  const navigation = (
    <div className='flex items-center justify-between gap-3'>
      <p aria-live='polite'>
        Image {index + 1} of {count}{index === 0 && ' · Primary'}
      </p>
      {count > 1 && (
        <div className='flex gap-2'>
          <Button
            type='button'
            variant='outline'
            size='icon'
            aria-label='Previous image'
            onClick={() => setSelection((index + count - 1) % count)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <Button
            type='button'
            variant='outline'
            size='icon'
            aria-label='Next image'
            onClick={() => setSelection((index + 1) % count)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
    </div>
  )

  return (
    <DetailSection title='Gallery'>
      <Dialog>
        <DialogTrigger asChild>
          <button
            type='button'
            aria-label={'Enlarge image ' + (index + 1)}
            className='group relative flex w-full cursor-zoom-in justify-center rounded-md border border-border focus-visible:ring-2 focus-visible:ring-primary'
          >
            <Image
              src={current.url}
              alt={current.alt || name}
              width={640}
              height={640}
              className='h-64 w-full object-contain sm:h-80'
            />
            <Expand className='absolute right-3 bottom-3 size-5 text-gray-600 group-hover:text-primary' aria-hidden />
          </button>
        </DialogTrigger>
        <DialogContent className='max-h-dvh overflow-y-auto sm:max-w-3xl' aria-describedby={undefined}>
          <DialogTitle className='pe-8 wrap-anywhere'>{name}</DialogTitle>
          <Image
            src={current.url}
            alt={current.alt || name}
            width={1200}
            height={1200}
            className='max-h-[70dvh] w-full object-contain'
          />
          {navigation}
        </DialogContent>
      </Dialog>
      {navigation}
      {count > 1 && (
        <div className='flex flex-wrap gap-2'>
          {images.map((image, position) => (
            <button
              key={image.media_id}
              type='button'
              aria-label={'Show image ' + (position + 1)}
              aria-pressed={index === position}
              onClick={() => setSelection(position)}
              className='size-14 overflow-hidden rounded-md border border-border hover:border-primary focus-visible:ring-2 aria-pressed:ring-2 aria-pressed:ring-primary'
            >
              <Image src={image.url} alt='' width={56} height={56} className='size-full object-cover' />
            </button>
          ))}
        </div>
      )}
    </DetailSection>
  )
}
