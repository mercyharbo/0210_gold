import '@/components/auth/account.css'
import { Suspense } from 'react'
import { HomeNewsletter } from '@/components/home/newsletter'
import { StorefrontFooter } from '@/components/storefront/footer'
import { StorefrontHeader } from '@/components/storefront/header'
import { StorefrontFooterSettings } from '@/components/storefront/footer-settings'
import { generalSans } from '@/lib/fonts/storefront'

export default function IndexLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <div
      className={`${generalSans.className} min-h-screen flex flex-col bg-background text-sm leading-[1.6] text-foreground
        [&_h1]:[font-family:inherit] [&_h2]:[font-family:inherit] [&_h3]:[font-family:inherit]
        [&_a]:[-webkit-tap-highlight-color:transparent]
        [&_button]:[-webkit-tap-highlight-color:transparent]
        [&_:is(a,button,input):focus-visible]:outline-2
        [&_:is(a,button,input):focus-visible]:outline-offset-4
        [&_:is(a,button,input):focus-visible]:outline-primary
        motion-reduce:[&_*]:animate-none
        motion-reduce:[&_*]:transition-none
        motion-reduce:[&_*]:scroll-auto`}
    >
      <StorefrontHeader />
      <main id='storefront-content' className='min-w-0 flex-1'>
        {children}
      </main>
      <Suspense fallback={<StorefrontFooter />}>
        <StorefrontFooterSettings />
      </Suspense>
      <HomeNewsletter />
    </div>
  )
}
