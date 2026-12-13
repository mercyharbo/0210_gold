import { useMemo } from 'react'
import { useForm, type Resolver } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { FieldError } from '@/components/ui/field'
import { useApiRequest } from '@/hooks/use-api-request'
import { catalogSettingsKey, useCatalogSettings } from '@/hooks/use-catalog-endpoint'
import { ApiError } from '@/lib/api/client'
import {
  deliverySettingsSchema, generalSettingsSchema, pickStoreSettings, sectionValues, settingsFields,
  type DeliverySettingsValues, type GeneralSettingsValues, type SettingsSection, type StoreSettings,
} from '@/lib/validations/admin-settings'
import { useToast } from '@/stores/hooks/use-toast'
import { SettingsFields } from './settings-fields'

export type SettingsFormValues = Partial<GeneralSettingsValues & DeliverySettingsValues>

export function SettingsForm({ section, settings }: { section: SettingsSection; settings: StoreSettings }) {
  const isGeneral = section === 'general'
  const values = useMemo(() => sectionValues(section, settings), [section, settings])
  const form = useForm<SettingsFormValues>({
    // Each tab validates only its own fields; both schemas produce a subset of SettingsFormValues.
    resolver: zodResolver(isGeneral ? generalSettingsSchema : deliverySettingsSchema) as Resolver<SettingsFormValues>,
    values,
    resetOptions: { keepDirtyValues: true },
    mode: 'onBlur',
    shouldFocusError: true,
  })
  const { errors, isDirty } = form.formState

  const { data: latest } = useCatalogSettings()
  const { execute, loading } = useApiRequest<StoreSettings, StoreSettings>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()

  const submit = form.handleSubmit(async (edited) => {
    if (loading) return

    // Merge this tab's edits into the latest saved settings so every other field is preserved.
    const payload = { ...pickStoreSettings(latest?.data ?? settings), ...edited }
    let saved

    try {
      saved = await execute('put', '/admin/settings', payload)
      if (!saved.data) throw new Error('Settings confirmation is unavailable.')
    } catch (failure: unknown) {
      if (failure instanceof ApiError && failure.fieldErrors) {
        let focused = false
        for (const name of settingsFields[section]) {
          const message = failure.fieldErrors[name]?.[0]
          if (message) {
            form.setError(name, { message }, { shouldFocus: !focused })
            focused = true
          }
        }
        if (!focused) form.setError('root', { message: Object.values(failure.fieldErrors).flat().join(' ') })
      }
      toast(failure instanceof Error ? failure.message : 'Unable to save settings.', 'failure')
      return
    }

    form.reset(sectionValues(section, saved.data))
    toast(saved.message || 'Settings saved.', 'success')

    try {
      await mutate(catalogSettingsKey, saved, { revalidate: false })
      await mutate(catalogSettingsKey)
      if (cache.get(catalogSettingsKey)?.error) throw new Error('Refresh failed')
    } catch {
      toast('Settings were saved, but refreshing them failed. Reload to see the latest values.', 'warning')
    }
  })

  return (
    <form
      noValidate
      autoComplete='off'
      onSubmit={submit}
      className='flex flex-col divide-y divide-border border-t border-border'
    >
      <fieldset disabled={loading} className='flex min-w-0 flex-col divide-y divide-border'>
        <SettingsFields section={section} form={form} />
      </fieldset>

      <div className='flex flex-wrap items-center justify-between gap-4 py-5'>
        <FieldError>{errors.root?.message}</FieldError>
        <div className='ml-auto flex flex-wrap gap-2'>
          <Button
            type='button'
            variant='outline'
            className='h-11 rounded-md'
            disabled={!isDirty || loading}
            onClick={() => form.reset()}
          >
            Discard
          </Button>
          <Button type='submit' className='h-11 rounded-md' disabled={!isDirty || loading}>
            {loading ? 'Saving...' : 'Save changes'}
          </Button>
        </div>
      </div>
    </form>
  )
}
