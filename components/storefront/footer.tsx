'use client'

import { BrandLogo } from '@/components/brand-logo'
import Link from '@/components/storefront/navigation-link'

import { useStoreSettings } from '@/hooks/use-home-endpoint'
import { supportDetails } from '@/lib/catalog/support'
import { analyticsMeasurementId } from '@/lib/analytics/config'
import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'
import { useStoreFooter } from '@/stores/hooks/use-storefront-navigation'
import type { CatalogSettings } from '@/types/catalog'

export function StorefrontFooter({ initial }: { initial?: CatalogSettings }) {
  const { data } = useStoreSettings(initial)
  const { setNewsletterOpen } = useStoreFooter()
  const { openPreferences } = useStoreAnalytics()

  const settings = data?.data
  const { email, phone, whatsapp } = supportDetails(settings)

  function handleBackToTop() {
    window.scrollTo({
      top: 0,
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
        ? 'instant'
        : 'smooth',
    })
  }

  return (
    <footer className='@container flex flex-col gap-8 bg-background px-6 pt-16 text-foreground md:gap-10 md:pt-[106px]'>
      <div className='grid grid-cols-2 gap-x-6 gap-y-10 md:grid-cols-[2.7fr_repeat(3,1fr)_1.25fr] md:gap-8'>
        <div className='col-span-full flex max-w-full flex-col items-start gap-3 md:col-span-1 md:max-w-[420px]'>
          <p className='text-base font-semibold'>
            Gold jewellery for everyday wear and the occasions that stay with
            you.
          </p>

          <p className='max-w-[300px]'>
            Receive updates on new collections, exclusive releases, and selected
            pieces before anyone else.
          </p>

          <button
            className='inline-flex min-h-11 w-fit items-center justify-center gap-2.5 bg-secondary px-4 text-sm font-medium leading-[1.6] text-primary-foreground transition-colors duration-200 hover:bg-primary motion-reduce:transition-none'
            onClick={() => setNewsletterOpen(true)}
          >
            Join the newsletter
          </button>
        </div>

        <nav
          aria-label='Footer company navigation'
          className='flex min-w-0 flex-col items-start gap-2'
        >
          <p className='pb-4 font-semibold'>Company</p>

          <Link href='/about'>About</Link>
          <Link href='/contact'>Contact Us</Link>
        </nav>

        <nav
          aria-label='Footer service navigation'
          className='flex min-w-0 flex-col items-start gap-2'
        >
          <p className='pb-4 font-semibold'>Service</p>

          <Link href='/faq'>FAQ</Link>
          <Link href='/track-order'>Track Order</Link>
          <Link href='/profile'>My Account</Link>
        </nav>

        <div className='flex min-w-0 flex-col items-start gap-2'>
          <p className='pb-4 font-semibold'>Contact</p>

          {email && (
            <a className='max-w-full wrap-anywhere hover:text-primary' href={email.href}>
              {email.label}
            </a>
          )}
          {phone && <a className='hover:text-primary' href={phone.href}>{phone.label}</a>}
          {whatsapp && <a className='hover:text-primary' href={whatsapp.href}>WhatsApp</a>}

          <Link href='/contact'>Get in Touch</Link>
        </div>

        <div className='flex min-w-0 flex-col items-start gap-2'>
          <p className='pb-4 font-semibold'>Currently Shopping</p>

          <span>Nigeria / NG / ₦ / NGN</span>

          <Link
            href='/shop'
            className='inline-flex min-h-11 w-fit items-center justify-center gap-2.5 bg-secondary px-4 text-sm font-medium leading-[1.6] text-primary-foreground transition-colors duration-200 hover:bg-primary motion-reduce:transition-none'
          >
            Continue Shopping
          </Link>
        </div>
      </div>

      <nav
        aria-label='Footer policies and preferences'
        className='relative z-10 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs [&_a]:inline-flex [&_a]:min-h-11 [&_a]:items-center [&_button]:min-h-11 [&_button]:cursor-pointer'
      >
        <p>
          © {settings?.store_name || '0210 Gold'} {new Date().getFullYear()}.
          All Rights Reserved
        </p>

        <button onClick={handleBackToTop}>Back to Top</button>
        <Link href='/terms-and-conditions' className='hover:text-primary'>
          Terms and Conditions
        </Link>
        <Link href='/return-policy' className='hover:text-primary'>
          Return Policy
        </Link>
        <Link href='/privacy-policy' className='hover:text-primary'>
          Privacy Policy
        </Link>
        <Link href='/shipping-information' className='hover:text-primary'>
          Shipping information
        </Link>
        {analyticsMeasurementId() && (
          <button
            type='button'
            onClick={openPreferences}
            className='underline underline-offset-4 hover:text-primary'
          >
            Analytics preferences
          </button>
        )}
      </nav>

      <BrandLogo alt='' className='pointer-events-none h-auto w-full select-none' />
    </footer>
  )
}
