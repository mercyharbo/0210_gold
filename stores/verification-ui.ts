import { create } from 'zustand'

type VerificationUi = {
  email: string
  prepare: (email: string) => void
  reset: () => void
}

// One navigation only. No persistence, credentials or verification codes.
export const useVerificationUi = create<VerificationUi>((set) => ({
  email: '',
  prepare: (email) => set({ email }),
  reset: () => set({ email: '' }),
}))
