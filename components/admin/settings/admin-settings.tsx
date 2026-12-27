'use client'

import { useAdminAccess } from '@/hooks/use-admin-endpoint'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AdminPageHeader } from '../admin-page-header'
import { PricingTools } from './pricing-tools'
import { SettingsSection } from './settings-section'
import { SettingsLoading } from './settings-loading'

export function AdminSettings() {
  const access = useAdminAccess()
  const admin = access.data?.data

  if (access.error) {
    return <ApiFeedback error message={access.error.message} onRetry={() => void access.mutate().catch(() => undefined)} />
  }
  if (!admin) return <SettingsLoading />

  const owner = admin.role === 'super_admin'
  const staff = admin.role === 'admin'
  const settings = owner || (staff && admin.permissions.includes('settings.view'))
  const pricing = owner || (staff && admin.permissions.includes('gold_rates.view'))
  const editable = owner || admin.permissions.includes('settings.update')
  if (!settings && !pricing) return <p role='status'>You do not have access to settings.</p>

  return (
    <div className='@container flex min-w-0 max-w-4xl flex-col gap-6'>
      <AdminPageHeader title='Settings' description='Manage business information, delivery and gold pricing.' />
      <Tabs
        key={[admin.id, settings, pricing, editable].join('-')}
        defaultValue={settings ? 'general' : 'pricing'}
        className='gap-5'
      >
        <TabsList aria-label='Settings' className='max-w-full flex-wrap justify-start rounded-md p-1 group-data-horizontal/tabs:h-auto'>
          {settings && <TabsTrigger className='h-10 px-2 text-xs @sm:px-4 @sm:text-sm' value='general'>General</TabsTrigger>}
          {settings && <TabsTrigger className='h-10 px-2 text-xs @sm:px-4 @sm:text-sm' value='delivery'>Delivery</TabsTrigger>}
          {pricing && <TabsTrigger className='h-10 px-2 text-xs @sm:px-4 @sm:text-sm' value='pricing'>Pricing tools</TabsTrigger>}
        </TabsList>
        {settings && (['general', 'delivery'] as const).map((section) => (
          <TabsContent key={section} value={section} forceMount className='data-[state=inactive]:hidden'>
            <SettingsSection section={section} editable={editable} />
          </TabsContent>
        ))}
        {pricing && (
          <TabsContent value='pricing'>
            <PricingTools owner={owner} />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
