import { useEffect, useMemo } from 'react'
import { FormProvider, useForm, type FieldPath } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useSWRConfig } from 'swr'
import { Button } from '@/components/ui/button'
import { useApiRequest } from '@/hooks/use-api-request'
import { adminSettingsKey } from '@/hooks/use-admin-endpoint'
import { catalogSettingsKey } from '@/hooks/use-catalog-endpoint'
import { ApiError } from '@/lib/api/client'
import { sectionValues, settingsPatch } from '@/lib/admin/settings'
import { wat } from '@/lib/pricing/gold-pricing'
import {
  adminSettingsSchema, settingsSchema, storeSettingsSchema,
  type SettingsSection, type SettingsValues,
} from '@/lib/validations/admin-settings'
import { useToast } from '@/stores/hooks/use-toast'
import type { AdminSettings, SettingsPatch } from '@/types/admin-settings'
import { SettingsFields } from './settings-fields'
import { PreviewPanel } from './delivery-preview'

type Props = {
  section: SettingsSection
  settings: AdminSettings
  editable: boolean
  stale: boolean
}

export function SettingsForm({ section, settings, editable, stale }: Props) {
  const values = useMemo(() => sectionValues(section, settings), [section, settings])
  const form = useForm<SettingsValues>({
    resolver: zodResolver(settingsSchema),
    defaultValues: values,
    mode: 'onBlur',
    shouldFocusError: true,
  })
  const { reset, formState: { errors, isDirty, defaultValues } } = form
  const { execute, loading } = useApiRequest<AdminSettings, SettingsPatch>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()
  const stamp = section === 'general' ? settings.general_edit : settings.delivery_edit
  const changed = values.expected_revision !== defaultValues?.expected_revision
  const conflict = changed && isDirty
  const blocked = !editable || stale || loading || !isDirty || conflict

  useEffect(() => {
    if (changed && !isDirty && !loading) reset(values)
  }, [changed, isDirty, loading, reset, values])

  const submit = form.handleSubmit(async (edited) => {
    if (blocked) return
    let saved
    try {
      const payload = settingsPatch(edited)
      const response = await execute('patch', '/admin/settings', payload)
      const parsed = adminSettingsSchema.safeParse(response.data)
      const revision = parsed.success ? sectionValues(section, parsed.data).expected_revision : null
      if (!parsed.success || !revision || revision === edited.expected_revision) {
        throw new Error('Unable to verify the saved settings. Refresh before trying again.')
      }
      saved = { ...response, data: parsed.data }
    } catch (failure) {
      const message = failure instanceof Error ? failure.message : 'Unable to save settings.'
      if (failure instanceof ApiError) {
        let first: FieldPath<SettingsValues> | undefined
        for (const name of Object.keys(values) as FieldPath<SettingsValues>[]) {
          if (name === 'section' || name === 'expected_revision') continue
          const detail = failure.fieldErrors?.[section + '.' + name]?.[0] ?? failure.fieldErrors?.[name]?.[0]
          if (detail) {
            first ??= name
            form.setError(name, { message: detail })
          }
        }
        if (first) {
          const name = first
          requestAnimationFrame(() => form.setFocus(name))
        } else {
          form.setError('root', { message })
        }
        if (failure.status === 409) await mutate(adminSettingsKey).catch(() => undefined)
      }
      toast(message, 'failure')
      return
    }

    reset(sectionValues(section, saved.data))
    toast(saved.message || 'Settings saved.', 'success')
    try {
      const publicSettings = { ...saved, data: storeSettingsSchema.parse(saved.data) }
      await Promise.all([
        mutate(adminSettingsKey, saved, { revalidate: false }),
        mutate(catalogSettingsKey, publicSettings, { revalidate: false }),
      ])
      await Promise.all([mutate(adminSettingsKey), mutate(catalogSettingsKey)])
      if (cache.get(adminSettingsKey)?.error || cache.get(catalogSettingsKey)?.error) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Settings were saved, but refreshing them failed. Reload to see the latest values.', 'warning')
    }
  })

  return (
    <FormProvider {...form}>
      <form noValidate autoComplete='off' onSubmit={submit} className='grid min-w-0 gap-3'>
        <div className='flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600'>
          {stamp && <p>Last saved by {stamp.actor_name || 'an administrator'} · {wat(stamp.updated_at)}</p>}
          {!editable && <p>View only</p>}
          {isDirty && <p role='status'>Unsaved changes</p>}
        </div>
        <fieldset disabled={loading || !editable} className='min-w-0 divide-y border-y'>
          <SettingsFields section={section} />
        </fieldset>
        {errors.root?.message && <p role='alert' className='text-sm text-red-700'>{errors.root.message}</p>}
        {conflict && (
          <p role='alert' className='text-sm text-amber-900'>
            A newer version is available. Your draft is still here. Copy any edits you want to keep before loading the latest version.
          </p>
        )}
        {editable && (
          <div className='flex flex-wrap justify-end gap-3 py-2'>
            <Button type='button' variant='outline' disabled={!isDirty || loading} onClick={() => reset(values)}>
              {conflict ? 'Discard draft and load latest' : 'Discard'}
            </Button>
            <Button type='submit' disabled={blocked}>
              {loading ? 'Saving…' : 'Save changes'}
            </Button>
          </div>
        )}
      </form>
      {section === 'delivery' && <PreviewPanel />}
    </FormProvider>
  )
}
