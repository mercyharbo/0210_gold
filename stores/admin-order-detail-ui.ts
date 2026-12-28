import { create } from 'zustand'

type OrderDialog = { orderId: string; action: 'accepted' | 'declined' | 'processing' | 'shipped' | 'delivered' }

export const useAdminOrderDetailUi = create<{
  dialog: OrderDialog | null
  openDialog: (orderId: string, action: OrderDialog['action']) => void
  closeDialog: () => void
  reset: () => void
}>((set) => ({
  dialog: null,
  openDialog: (orderId, action) => set({ dialog: { orderId, action } }),
  closeDialog: () => set({ dialog: null }),
  reset: () => set({ dialog: null }),
}))
