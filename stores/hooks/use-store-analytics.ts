'use client'

import { useShallow } from 'zustand/react/shallow'

import { useAnalyticsConsentStore } from '@/stores/analytics-consent'

export function useStoreAnalytics() {
  return useAnalyticsConsentStore(useShallow((state) => ({
    choice: state.choice,
    hydrated: state.hydrated,
    preferencesOpen: state.preferencesOpen,
    ready: state.ready,
    restore: state.restore,
    choose: state.choose,
    openPreferences: state.openPreferences,
    setReady: state.setReady,
  })))
}
