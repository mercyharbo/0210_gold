'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useCatalogSettings } from '@/hooks/use-catalog-endpoint'
import type { SettingsSection as Section } from '@/lib/validations/admin-settings'
import { SettingsForm } from './settings-form'

export function SettingsSection({ section }: { section: Section }) {
  const { data, error, isLoading, isValidating, mutate } = useCatalogSettings()
  const settings = data?.data

  function retry() {
    void mutate().catch(() => undefined)
  }

  if (settings) {
    return (
      <div className='flex flex-col gap-4'>
        {error && (
          <ApiFeedback
            error
            message='The latest settings could not be loaded. The form shows the last saved values.'
            onRetry={retry}
            isRetrying={isValidating}
          />
        )}
        <SettingsForm section={section} settings={settings} />
      </div>
    )
  }

  if (error) {
    return <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />
  }

  return (
    <div role='status' aria-busy={isLoading} className='flex flex-col gap-5 border-t border-border py-6'>
      <span className='sr-only'>Loading settings</span>
      {[0, 1, 2].map((key) => (
        <Skeleton key={key} aria-hidden='true' className='h-16 w-full motion-reduce:animate-none' />
      ))}
    </div>
  )
}
