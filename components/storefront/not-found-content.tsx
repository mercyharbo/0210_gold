import Link from '@/components/storefront/navigation-link'

import { Button } from '@/components/ui/button'

export function NotFoundContent() {
  return (
    <section aria-labelledby='not-found-heading' className='mx-auto flex w-full max-w-3xl flex-col items-start gap-6 px-6 py-20 md:py-24'>
      <p className='text-7xl font-semibold leading-none text-primary md:text-8xl'>404</p>
      <h1 id='not-found-heading' className='text-3xl font-semibold leading-tight [font-family:inherit] md:text-4xl'>
        We couldn’t find that page.
      </h1>
      <p className='max-w-lg text-base leading-relaxed text-gray-600'>
        We couldn’t find the page you’re looking for. The link may have changed,
        or the page may no longer be available.
      </p>
      <div className='flex flex-wrap gap-4'>
        <Button asChild className='h-12 rounded-none bg-secondary px-6 text-primary-foreground hover:bg-primary'>
          <Link href='/'>Back to home</Link>
        </Button>
        <Button asChild variant='outline' className='h-12 rounded-none px-6'>
          <Link href='/shop'>Explore jewellery</Link>
        </Button>
      </div>
    </section>
  )
}
