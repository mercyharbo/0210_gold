import { readStoreSettings } from '@/lib/catalog/home'

import { StorefrontFooter } from './footer'

export async function StorefrontFooterSettings() {
  const settings = await readStoreSettings()

  return <StorefrontFooter initial={settings} />
}
