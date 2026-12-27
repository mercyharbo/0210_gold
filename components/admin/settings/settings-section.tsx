import { ApiFeedback } from '@/components/ui/api-feedback'
import { Skeleton } from '@/components/ui/skeleton'
import { useAdminSettings } from '@/hooks/use-admin-endpoint'
import type { SettingsSection as Section } from '@/lib/validations/admin-settings'
import { SettingsForm } from './settings-form'

export function SettingsSection({ section, editable }: { section: Section, editable: boolean }) {
  const { data, error, isValidating, mutate } = useAdminSettings()
  const restricted = error?.status === 401 || error?.status === 403
  const settings = restricted ? undefined : data?.data

  function retry() {
    void mutate().catch(() => undefined)
  }

  return (
    <div className='grid min-w-0 gap-4'>
      {error && <ApiFeedback error message={error.message} onRetry={retry} isRetrying={isValidating} />}
      {!error && !settings && (
        <div role='status' aria-busy='true' className='grid gap-5 py-6'>
          <span className='sr-only'>Loading settings</span>
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} aria-hidden='true' className='h-16 w-full motion-reduce:animate-none' />
          ))}
        </div>
      )}
      {settings && (
        <SettingsForm section={section} settings={settings} editable={editable} stale={!!error} />
      )}
    </div>
  )
}
