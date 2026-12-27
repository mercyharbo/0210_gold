import Image from 'next/image'
import { ArrowLeft, ArrowRight, Expand } from 'lucide-react'
import { ProductGallery as CatalogGallery, type GalleryOverlayProps } from '@/components/catalog/product-gallery'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import type { DetailProps } from './detail-section'

export function ProductGallery({ product }: DetailProps) {
  const { images, name } = product
  if (!images.length) {
    return (
      <div className='flex aspect-4/5 items-center justify-center bg-gray-100 text-sm text-gray-600'>
        No images added
      </div>
    )
  }

  return (
    <CatalogGallery
      images={images}
      productName={name}
      loop
      overlay={ImageZoom}
    />
  )
}

function ImageZoom({ images, index, productName: name, select }: GalleryOverlayProps) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button
          type='button'
          variant='outline'
          size='icon'
          aria-label={'Enlarge image ' + (index + 1)}
          className='absolute top-4 right-4 size-11 cursor-zoom-in rounded-none bg-background'
        >
          <Expand aria-hidden />
        </Button>
      </DialogTrigger>
      <DialogContent className='max-h-dvh overflow-y-auto sm:max-w-3xl' aria-describedby={undefined}>
        <DialogTitle className='pe-8 wrap-anywhere'>{name}</DialogTitle>
        <Image
          src={images[index].url}
          alt={images[index].alt || name}
          width={1200}
          height={1200}
          className='max-h-[70dvh] w-full object-contain'
        />
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <p aria-live='polite' className='text-sm'>
            Image {index + 1} of {images.length}{index === 0 && ' · Primary'}
          </p>
          {images.length > 1 && (
            <div className='flex gap-2'>
              <Button
                type='button'
                variant='outline'
                size='icon'
                aria-label='Previous image'
                onClick={() => select(index - 1)}
              >
                <ArrowLeft aria-hidden />
              </Button>
              <Button
                type='button'
                variant='outline'
                size='icon'
                aria-label='Next image'
                onClick={() => select(index + 1)}
              >
                <ArrowRight aria-hidden />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
