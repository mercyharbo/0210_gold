'use client'

import Link from '@/components/storefront/navigation-link'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAccountProfile } from '@/hooks/use-account-endpoint'
import { profileDisplayName } from '@/lib/validations/account-profile'
import { useSearchParams } from 'next/navigation'
import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { ProfileAddressesTab } from './profile-addresses-tab'
import { ProfileInformationCard } from './profile-information-card'
import { ProfileNotificationsTab } from './profile-notifications-tab'
import { ProfileOrdersTab } from './profile-orders-tab'
import { ProfilePreferencesTab } from './profile-preferences-tab'
import { ProfileReviewsTab } from './profile-reviews-tab'
import { ProfileSecurity } from './profile-tab-content'
import { ProfileWishlistTab } from './profile-wishlist-tab'
import { ProfileLoading } from './profile-loading'
import { ApiFeedback } from '@/components/ui/api-feedback'

const tabs = [
  { value: 'personal-info', label: 'Personal information' },
  { value: 'orders', label: 'My orders' },
  { value: 'notifications', label: 'Notifications' },
  { value: 'addresses', label: 'Manage addresses' },
  { value: 'reviews', label: 'My reviews' },
  { value: 'wishlist', label: 'Saved wishlist' },
  { value: 'preferences', label: 'Preferences' },
  { value: 'security', label: 'Security and support' },
]

function subscribeToDesktopWidth(onChange: () => void) {
  const media = window.matchMedia('(min-width: 1024px)')
  media.addEventListener('change', onChange)

  return () => media.removeEventListener('change', onChange)
}

function isDesktopWidth() {
  return window.matchMedia('(min-width: 1024px)').matches
}

export function CustomerProfile() {
  const { data, error, isLoading, isValidating, mutate } = useAccountProfile()
  const isDesktop = useSyncExternalStore(subscribeToDesktopWidth, isDesktopWidth, () => false)
  const navigationRef = useRef<HTMLDivElement>(null)
  const requestedTab = useSearchParams().get('tab')
  const initialTab =
    tabs.find((tab) => tab.value === requestedTab)?.value || 'personal-info'
  const [selection, setSelection] = useState({
    query: initialTab,
    value: initialTab,
  })
  // A new ?tab= destination wins over the selection made on the previous URL.
  const selectedTab =
    selection.query === initialTab ? selection.value : initialTab
  const selectTab = (value: string) =>
    setSelection({ query: initialTab, value })

  useEffect(() => {
    const navigation = navigationRef.current

    if (!navigation || isDesktop) {
      return
    }

    const selected = navigation.querySelector<HTMLElement>('[data-state="active"]')

    if (selected) {
      // Scroll the tab strip only; never move the page away from its content.
      navigation.scrollTo({
        left: Math.max(0, selected.offsetLeft - (navigation.clientWidth - selected.offsetWidth) / 2),
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
      })
    }
  }, [selectedTab, isDesktop, isLoading, data?.data?.id])

  if (isLoading && !data?.data) {
    return <ProfileLoading />
  }

  const profile = data?.data
  const denied = error && [401, 403, 404, 409].includes(error.status)

  async function retryProfile() {
    try {
      await mutate()
    } catch {
      // ApiFeedback displays the read error.
    }
  }

  if (!profile || denied) {
    return (
      <section className='flex flex-col gap-6 px-6 py-12'>
        <h1 className='text-3xl font-semibold'>My account</h1>
        <ApiFeedback
          error
          message={error?.message || 'Your profile could not be loaded. Try again.'}
          onRetry={retryProfile}
          isRetrying={isValidating}
        />
        {error?.status === 401 && (
          <Link href='/login' className='w-fit text-sm underline underline-offset-4'>Sign in again</Link>
        )}
      </section>
    )
  }

  return (
    <div className='meere-account px-5 py-10 sm:px-6 sm:py-12'>
      <div className='mx-auto flex max-w-7xl flex-col gap-10 lg:gap-12'>
        <header className='space-y-3'>
          <h1 className='account-title'>My account</h1>
          <p className='wrap-anywhere text-sm text-muted-foreground'>
            {profileDisplayName(profile)}
          </p>
        </header>

        {error && (
          <ApiFeedback error message={error.message} onRetry={retryProfile} isRetrying={isValidating} />
        )}

        <Tabs
          key={profile.id}
          value={selectedTab}
          onValueChange={selectTab}
          orientation={isDesktop ? 'vertical' : 'horizontal'}
          className='grid min-w-0 grid-cols-[minmax(0,1fr)] items-start gap-8 lg:grid-cols-[14rem_minmax(0,1fr)] lg:gap-12'
        >
          <TabsList
            variant='line'
            ref={navigationRef}
            aria-label='Account sections'
            className='relative flex h-auto w-full min-w-0 snap-x snap-mandatory flex-nowrap justify-start
              gap-1 overflow-x-auto rounded-none bg-transparent p-0 pb-1 scrollbar-hide
              group-data-horizontal/tabs:h-auto lg:flex-col lg:items-stretch lg:overflow-visible lg:pb-0'
          >
            {tabs.map(({ value, label }) => (
              <TabsTrigger
                key={value}
                value={value}
                className='h-11 min-h-11 w-auto flex-none shrink-0 snap-start justify-start whitespace-nowrap
                  rounded-none border-0 border-b border-transparent bg-transparent px-4 py-0 text-sm
                  font-normal shadow-none transition-colors hover:text-foreground after:hidden
                  focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary
                  data-[state=active]:border-b-primary data-[state=active]:bg-transparent
                  data-[state=active]:font-medium data-[state=active]:text-foreground data-[state=active]:shadow-none
                  motion-reduce:transition-none lg:w-full lg:border-b-0 lg:border-l
                  lg:data-[state=active]:border-l-primary'
              >
                {label}
              </TabsTrigger>
            ))}
          </TabsList>

          <div className='min-w-0'>
            <TabsContent value='personal-info'>
              <ProfileInformationCard profile={profile} readUnavailable={Boolean(error)} />
            </TabsContent>

            <TabsContent value='reviews'>
              <ProfileReviewsTab />
            </TabsContent>

            <TabsContent value='orders'>
              <ProfileOrdersTab />
            </TabsContent>

            <TabsContent value='notifications'>
              <ProfileNotificationsTab accountId={profile.id} onReviews={() => selectTab('reviews')} />
            </TabsContent>

            <TabsContent value='addresses'>
              <ProfileAddressesTab />
            </TabsContent>

            <TabsContent value='wishlist'>
              <ProfileWishlistTab />
            </TabsContent>

            <TabsContent value='preferences'>
              <ProfilePreferencesTab />
            </TabsContent>

            <TabsContent value='security'>
              <ProfileSecurity />
            </TabsContent>
          </div>
        </Tabs>
      </div>
    </div>
  )
}
