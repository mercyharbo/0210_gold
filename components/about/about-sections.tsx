import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

const collectionValues = [
  {
    title: 'A considered collection',
    description:
      'Explore our own selection of gold jewellery, with the available options described on each product page.',
  },
  {
    title: 'Clear product details',
    description:
      'Find the listed karat, weight, sizing and price before choosing a piece.',
  },
  {
    title: 'Support for your order',
    description:
      'Contact our team for help with product details, delivery information or an existing order.',
  },
]

export function AboutIntroduction() {
  return (
    <section aria-labelledby='about-heading' className='flex flex-col gap-10 py-10 md:gap-16 md:py-16'>
      <div className='grid gap-8 px-6 md:grid-cols-2 md:gap-16'>
        <h1 id='about-heading' className='text-[28px] font-semibold leading-snug md:text-[34px]'>
          About 0210 Gold
        </h1>

        <div className='flex max-w-xl flex-col gap-5'>
          <p className='text-2xl font-medium leading-snug md:text-3xl'>
            Gold jewellery, thoughtfully chosen.
          </p>
          <p className='text-base leading-7 text-gray-600'>
            0210 Gold is a home for gold jewellery. Browse our collections to find
            a piece for everyday wear, a meaningful gift or a special occasion.
          </p>
          <Link
            href='/categories'
            className='inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium underline underline-offset-4 transition-colors hover:text-[#e10600] motion-reduce:transition-none'
          >
            Explore our collections
            <ArrowUpRight className='size-4' aria-hidden='true' />
          </Link>
        </div>
      </div>

      <div className='relative aspect-4/5 overflow-hidden bg-gray-100 md:aspect-video'>
        <Image
          src='/images/hero-editorial-jewellery.png'
          alt='Gold hoop earrings, rings and layered necklaces worn with a black blazer'
          fill
          loading='eager'
          sizes='100vw'
          className='object-cover object-top'
        />
      </div>
    </section>
  )
}

export function AboutCollection() {
  return (
    <section aria-labelledby='about-collection-heading' className='grid gap-10 px-6 py-10 md:grid-cols-2 md:gap-16 md:py-16'>
      <div className='relative aspect-4/5 overflow-hidden bg-gray-100'>
        <Image
          src='/images/featured-collections/jewellery-accessories.png'
          alt='Gold necklaces, bracelets, rings and earrings arranged on a neutral surface'
          fill
          sizes='(max-width: 767px) 100vw, 50vw'
          className='object-cover'
        />
      </div>

      <div className='flex flex-col justify-center gap-8 md:gap-10'>
        <div className='flex max-w-lg flex-col gap-5'>
          <h2 id='about-collection-heading' className='text-[28px] font-semibold leading-snug md:text-[34px]'>
            Find a piece to make your own.
          </h2>
          <p className='text-base leading-7 text-gray-600'>
            A favourite chain. A pair of earrings you reach for every morning.
            Discover gold jewellery to wear your way, every day.
          </p>
        </div>

        <dl className='flex flex-col divide-y divide-gray-200 border-y border-gray-200'>
          {collectionValues.map(({ title, description }) => (
            <div key={title} className='flex flex-col gap-3 py-6'>
              <dt className='text-base font-medium'>{title}</dt>
              <dd className='max-w-lg text-sm leading-6 text-gray-600'>
                {description}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  )
}

export function AboutSupport() {
  return (
    <section aria-labelledby='about-support-heading' className='px-6 py-10 md:py-16'>
      <div className='flex flex-col items-start justify-between gap-6 border-t border-gray-200 py-10 md:flex-row md:items-end md:gap-12 md:py-12'>
        <div className='flex max-w-xl flex-col gap-5'>
          <h2 id='about-support-heading' className='text-[28px] font-semibold leading-snug md:text-[34px]'>
            A question about a piece?
          </h2>
          <p className='text-base leading-7 text-gray-600'>
            Our team can help with product information and order support.
          </p>
        </div>

        <div className='flex flex-wrap items-center gap-5'>
          <Button
            asChild
            className='h-12 rounded-none bg-black px-6 text-sm font-medium text-white transition-colors hover:bg-[#e10600] motion-reduce:transition-none'
          >
            <Link href='/shop'>
              Shop jewellery
              <ArrowUpRight data-icon='inline-end' />
            </Link>
          </Button>
          <Link
            href='/contact'
            className='inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors hover:text-[#e10600] motion-reduce:transition-none'
          >
            Contact us
          </Link>
        </div>
      </div>
    </section>
  )
}
