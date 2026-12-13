'use client'

import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AdminPageHeader } from '../admin-page-header'
import { AdminGoldRates } from '../gold-rates'
import { SettingsSection } from './settings-section'

export function AdminSettings() {
  return (
    <div className='@container flex min-w-0 max-w-4xl flex-col gap-6'>
      <AdminPageHeader title='Settings' />
      <Tabs defaultValue='General' className='gap-6'>
        <TabsList
          aria-label='Settings'
          className='max-w-full justify-start overflow-x-auto rounded-md p-1 group-data-horizontal/tabs:h-11'
        >
          {['General', 'Delivery', 'Gold rates'].map((tab) => (
            <TabsTrigger key={tab} value={tab} className='h-full rounded px-2 text-xs @sm:px-5 @sm:text-sm'>
              {tab}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value='General' forceMount className='data-[state=inactive]:hidden'>
          <SettingsSection section='general' />
        </TabsContent>
        <TabsContent value='Delivery' forceMount className='data-[state=inactive]:hidden'>
          <SettingsSection section='delivery' />
        </TabsContent>
        <TabsContent value='Gold rates'>
          <AdminGoldRates />
        </TabsContent>
      </Tabs>
    </div>
  )
}
