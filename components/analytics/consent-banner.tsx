'use client'

import { Button } from '@/components/ui/button'
import { clearAnalyticsCookies, saveAnalyticsConsent } from '@/lib/analytics/consent'
import { resetAnalyticsViews } from '@/lib/analytics/events'
import { useStoreAnalytics } from '@/stores/hooks/use-store-analytics'
import type { AnalyticsConsent } from '@/types/analytics'
import { analyticsMeasurementId } from '@/lib/analytics/config'
import { generalSans } from '@/lib/fonts/storefront'

export function AnalyticsConsentBanner() {
  const { choice, hydrated, preferencesOpen, choose } = useStoreAnalytics()

  function handleChooseAnalytics(nextChoice: AnalyticsConsent) {
    const withdrawing = choice === 'accepted' && nextChoice === 'rejected'

    choose(nextChoice)

    try {
      saveAnalyticsConsent(window.localStorage, nextChoice)
    } catch {
      // Some browsers block access to localStorage itself; keep the in-memory choice.
    }

    if (nextChoice === 'rejected') {
      resetAnalyticsViews()
      const measurementId = analyticsMeasurementId()

      if (measurementId) {
        Object.assign(window, { [`ga-disable-${measurementId}`]: true })
      }

      window.dataLayer?.splice(0)
      clearAnalyticsCookies()
    }

    if (withdrawing) {
      window.location.reload()
    }
  }

  if (!hydrated || (choice && !preferencesOpen)) {
    return null
  }

  return (
    <section
      role='region'
      aria-labelledby='analytics-consent-heading'
      className={`${generalSans.className} fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-xl flex-col gap-4 rounded-md border border-gray-200 bg-background p-5 text-foreground shadow-lg sm:p-6`}
    >
      <div className='flex flex-col gap-2'>
        <h2 id='analytics-consent-heading' className='font-[inherit] text-base font-medium'>Analytics preferences</h2>
        <p className='text-sm leading-6 text-gray-600'>
          May we use Google Analytics to understand how our shop is used? It is optional.
          You can change your choice using Analytics preferences in the footer.
        </p>
      </div>

      <div className='grid gap-3 sm:grid-cols-2'>
        <Button
          type='button'
          onClick={() => handleChooseAnalytics('accepted')}
          className='h-11 rounded-none bg-secondary px-4 text-primary-foreground hover:bg-primary'
        >
          Accept analytics
        </Button>
        <Button
          type='button'
          onClick={() => handleChooseAnalytics('rejected')}
          className='h-11 rounded-none bg-secondary px-4 text-primary-foreground hover:bg-primary'
        >
          Reject analytics
        </Button>
      </div>
    </section>
  )
}
