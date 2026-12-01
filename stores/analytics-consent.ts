'use client'

import { create } from 'zustand'

import type { AnalyticsConsent } from '@/types/analytics'

type ConsentState = {
  choice: AnalyticsConsent | null
  hydrated: boolean
  preferencesOpen: boolean
  ready: boolean
  restore: (choice: AnalyticsConsent | null) => void
  choose: (choice: AnalyticsConsent) => void
  openPreferences: () => void
  setReady: (ready: boolean) => void
  reset: () => void
}

export const useAnalyticsConsentStore = create<ConsentState>((set) => ({
  choice: null,
  hydrated: false,
  preferencesOpen: false,
  ready: false,

  restore: (choice) => set({ choice, hydrated: true }),
  choose: (choice) => set((state) => ({
    choice,
    preferencesOpen: false,
    ready: state.choice === choice ? state.ready : false,
  })),
  openPreferences: () => set({ preferencesOpen: true }),
  setReady: (ready) => set({ ready }),
  reset: () => set({ choice: null, hydrated: false, preferencesOpen: false, ready: false }),
}))
