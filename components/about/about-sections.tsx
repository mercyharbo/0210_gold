import Image from 'next/image'
import Link from '@/components/storefront/navigation-link'
import { ArrowUpRight } from 'lucide-react'

import { Button } from '@/components/ui/button'

const storySections = [
  {
    title: 'From Instagram to our online shop',
    story: 'We sold gold jewellery on Instagram before we had a website. A photo would catch someone’s eye, and a conversation would follow. How long is the chain? What does it weigh? How much would it cost in a different karat?',
  },
  {
    title: 'What a photograph can’t tell you',
    story: 'Those questions shaped our online shop. Two chains can look much the same in a photo and feel quite different around your neck. We bring the photographs, measurements and available options together so you can compare pieces at your own pace and see the price of your selection.',
  },
  {
    title: 'Before your jewellery leaves us',
    story: 'When we receive your jewellery in Nigeria, we weigh it again and check it against your order. Then we pack it in a 0210 Gold bag and arrange delivery. We take the same care whether you found us through a post or chose your piece here.',
  },
]

export function AboutIntroduction() {
  return (
    <section aria-labelledby='about-heading' className='flex flex-col gap-5 pb-5'>
      <Image
        src='/images/about/ceo-studio-landscape.jpg'
        alt='0210 Gold’s CEO in three studio poses, wearing a red gown with gold necklaces, earrings, bracelets and rings'
        width={1672}
        height={941}
        loading='eager'
        sizes='100vw'
        className='h-auto w-full bg-gray-100'
      />

      <div className='mx-auto flex w-full max-w-6xl flex-col gap-5 px-5'>
        <h1 id='about-heading' className='text-2xl font-semibold leading-snug md:text-4xl'>
          About 0210 Gold
        </h1>
        <p className='max-w-3xl text-base leading-7'>
          0210 Gold is a Nigerian jewellery brand. We have a soft spot for the
          gold you wear often, like the bracelet you unwrapped on a birthday
          and now fasten every morning without thinking twice.
        </p>
        <Link
          href='/categories'
          className='inline-flex min-h-11 w-fit items-center gap-2 text-sm font-medium underline underline-offset-4 transition-colors hover:text-primary motion-reduce:transition-none'
        >
          Explore our collections
          <ArrowUpRight className='size-4' aria-hidden='true' />
        </Link>
      </div>
    </section>
  )
}

export function AboutStory() {
  return (
    <div className='mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-5'>
      {storySections.map(({ title, story }, index) => (
        <section
          key={title}
          aria-labelledby={`about-story-${index}`}
          className='flex flex-col gap-5'
        >
          <h2 id={`about-story-${index}`} className='text-2xl font-semibold leading-snug md:text-3xl'>
            {title}
          </h2>
          <p className='max-w-3xl text-base leading-7'>{story}</p>
        </section>
      ))}
    </div>
  )
}

export function AboutSupport() {
  return (
    <section aria-labelledby='about-support-heading' className='mx-auto flex w-full max-w-6xl flex-col gap-5 px-5 py-5'>
      <h2 id='about-support-heading' className='text-2xl font-semibold leading-snug md:text-3xl'>
        Ask us about a piece
      </h2>
      <p className='max-w-3xl text-base leading-7'>
        Wondering where a necklace will sit or how two bracelets compare?
        Send us the name or link of the piece you have in mind and tell us
        what you’d like to know.
      </p>
      <div className='flex flex-wrap items-center gap-5'>
        <Button
          asChild
          className='h-12 rounded-none bg-secondary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary motion-reduce:transition-none'
        >
          <Link href='/shop'>
            Shop jewellery
            <ArrowUpRight data-icon='inline-end' aria-hidden='true' />
          </Link>
        </Button>
        <Link
          href='/contact'
          className='inline-flex min-h-11 items-center text-sm font-medium underline underline-offset-4 transition-colors hover:text-primary motion-reduce:transition-none'
        >
          Contact us
        </Link>
      </div>
    </section>
  )
}
