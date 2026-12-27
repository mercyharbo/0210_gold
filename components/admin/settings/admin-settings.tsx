'use client'

import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AdminPageHeader } from '../admin-page-header'
import Link from 'next/link'
import { SettingsSection } from './settings-section'

export function AdminSettings() {
  const { data, error } = useAdminAccess()
  const permissions = data?.data?.permissions
  if (!permissions || error) return null

  const tabs = [
    { name: 'General', module: 'settings', content: <SettingsSection section='general' /> },
    { name: 'Delivery', module: 'settings', content: <SettingsSection section='delivery' /> },
    { name: 'Gold rates', module: 'gold_rates', content: <Link href='/admin/gold-pricing' className='text-sm font-medium underline underline-offset-4'>Manage gold pricing</Link> },
  ] as const
  const visible = tabs.filter(({ module }) => permissions.includes(`${module}.view`))
  if (!visible.length) return null

  return (
    <div className='@container flex min-w-0 max-w-4xl flex-col gap-6'>
      <AdminPageHeader title='Settings' />
      <Tabs key={visible[0].name} defaultValue={visible[0].name} className='gap-6'>
        <TabsList
          aria-label='Settings'
          className='max-w-full justify-start overflow-x-auto rounded-md p-1 group-data-horizontal/tabs:h-11'
        >
          {visible.map(({ name: tab }) => (
            <TabsTrigger key={tab} value={tab} className='h-full rounded px-2 text-xs @sm:px-5 @sm:text-sm'>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>

        {visible.map(({ name, module, content }) => (
          <TabsContent
            key={name}
            value={name}
            forceMount={module === 'settings' ? true : undefined}
            className='data-[state=inactive]:hidden'
          >
            <fieldset className='min-w-0' disabled={!permissions.includes(`${module}.update`)}>
              {content}
            </fieldset>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  )
}
