import { useShallow } from 'zustand/react/shallow'
import { useVerificationUi } from '@/stores/verification-ui'

export function useStoreVerification() {
  return useVerificationUi(useShallow(({ email, prepare, reset }) => ({ email, prepare, reset })))
}
