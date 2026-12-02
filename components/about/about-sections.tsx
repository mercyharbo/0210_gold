import Image from 'next/image'
import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

const storySections = [
  {
    title: 'A collection to explore at your own pace',
    paragraphs: [
      'Our collection brings necklaces, earrings, bracelets and rings into one place, so you can explore the details that catch your eye. A simple chain can sit quietly alongside your everyday wardrobe, while a more expressive piece can become the focus of an outfit. There is room for both approaches, and no single way you need to wear gold.',
      'Start with a category you already love, or browse the wider collection to discover a different shape or style. Compare individual pieces rather than choosing from a photograph alone. The product page is where you can look more closely at the available options and decide what belongs in your own collection.',
    ],
  },
  {
    title: 'Make it personal',
    paragraphs: [
      'Think about the jewellery you enjoy wearing and the moments you are choosing it for. You might prefer earrings that work with several outfits, a necklace that complements a favourite neckline, or a ring you can wear alongside pieces you already own. Your choice can be understated, expressive, or somewhere between the two.',
      'Consider proportion, length and how pieces sit together. Layering can bring different shapes into conversation, but a single piece can feel just as complete. When choosing a gift, take the same thoughtful approach: notice the styles someone reaches for and check any sizing information before deciding.',
    ],
  },
  {
    title: 'Look closely at the details',
    paragraphs: [
      'A good choice begins with clear information. Read the description and review the listed material, karat, weight, dimensions and sizing wherever these are provided. Check the selected options and displayed price for the exact piece you are considering, as details can differ between products and variations.',
      'Use the product photographs to explore the shape and finish, alongside the written specifications. Our studio images on this page are editorial styling, rather than a guide to the availability or specifications of a particular product. If something you need to know is missing or unclear, ask us before making your choice.',
    ],
  },
]

export function AboutIntroduction() {
  return (
    <section aria-labelledby='about-heading' className='flex flex-col gap-10 py-10 md:gap-16 md:py-16'>
      <div className='mx-auto flex w-full max-w-3xl flex-col gap-5 px-6'>
        <h1 id='about-heading' className='text-[28px] font-semibold leading-snug md:text-[34px]'>
          About 0210 Gold
        </h1>
        <p className='text-2xl font-medium leading-snug md:text-3xl'>
          Gold jewellery, worn your way.
        </p>
        <p className='text-base leading-7 text-gray-600'>
          0210 Gold is a place to find jewellery that feels like you. Explore
          pieces for daily wear, occasions worth dressing for, and gifts chosen
          with someone in mind. We want browsing to feel considered and personal,
          with space to discover a style you will enjoy making your own.
        </p>
        <Link
          href='/categories'
          className='inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium underline underline-offset-4 transition-colors hover:text-[#e10600] motion-reduce:transition-none'
        >
          Explore our collections
          <ArrowUpRight className='size-4' aria-hidden='true' />
        </Link>
      </div>

      <Image
        src='/images/about/ceo-studio-landscape.jpg'
        alt='0210 Gold’s CEO in three studio poses, wearing a red gown with gold necklaces, earrings, bracelets and rings'
        width={1672}
        height={941}
        loading='eager'
        sizes='100vw'
        className='h-auto w-full bg-gray-100'
      />
    </section>
  )
}

export function AboutStory() {
  return (
    <div className='mx-auto flex w-full max-w-3xl flex-col gap-12 px-6 py-10 md:gap-16 md:py-16'>
      {storySections.map(({ title, paragraphs }, index) => (
        <section
          key={title}
          aria-labelledby={`about-story-${index}`}
          className='flex flex-col gap-5'
        >
          <h2 id={`about-story-${index}`} className='text-2xl font-semibold leading-snug md:text-[28px]'>
            {title}
          </h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className='text-base leading-7 text-gray-600'>
              {paragraph}
            </p>
          ))}
        </section>
      ))}
    </div>
  )
}

export function AboutSupport() {
  return (
    <section aria-labelledby='about-support-heading' className='mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12 md:py-16'>
      <h2 id='about-support-heading' className='text-[28px] font-semibold leading-snug md:text-[34px]'>
        A little help with your choice
      </h2>
      <p className='text-base leading-7 text-gray-600'>
        Questions are part of choosing well. Contact our team for clarification
        about a product, delivery information or support with an existing order.
        Include the product name or link when asking about a piece, so we can
        understand what you are looking at and help you find the relevant details.
      </p>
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
    </section>
  )
}
