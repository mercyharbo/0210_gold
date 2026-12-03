'use client'

import { useSyncExternalStore } from 'react'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'

import { matchingLine, validCartItem } from '@/lib/commerce/cart'
import type { CartItem, CartProductSnapshot } from '@/types/cart'
import type { PricedCartLine } from '@/types/commerce'

export type { CartItem } from '@/types/cart'

const subscribeHydration = () => () => {}
const clientHydrated = () => true
const serverHydrated = () => false

type CartState = {
  items: CartItem[]
  invalidItems: number
  completedOrders: string[]
  addItem: (
    product: CartProductSnapshot,
    quantity: number,
    size?: string,
    color?: string,
    karat?: string,
  ) => void
  removeItem: (productId: string, size?: string, color?: string, karat?: string) => void
  updateQuantity: (productId: string, quantity: number, size?: string, color?: string, karat?: string) => void
  removePurchasedItems: (orderId: string, lines: PricedCartLine[]) => void
  clearCart: () => void
}

function sameSelection(item: CartItem, id: string, size?: string, color?: string, karat?: string) {
  return (
    item.product.id === id &&
    item.selectedSize === size &&
    item.selectedColor === color &&
    item.selectedKarat === karat
  )
}

export const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      items: [],
      invalidItems: 0,
      completedOrders: [],
      addItem: (product, quantity, size, color, karat) =>
        set((state) => {
          const snapshot = {
            id: product.id,
            slug: product.slug,
            name: product.name,
            category: product.category,
            imageSrc: product.imageSrc,
            imageAlt: product.imageAlt,
          }
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) return state
          const existing = state.items.find((item) => sameSelection(item, product.id, size, color, karat))
          return {
            items: existing
              ? state.items.map((item) =>
                  item === existing ? { ...item, quantity: item.quantity + quantity } : item,
                )
              : [
                  ...state.items,
                  {
                    product: snapshot,
                    quantity,
                    selectedSize: size,
                    selectedColor: color,
                    selectedKarat: karat,
                  },
                ],
          }
        }),
      removeItem: (id, size, color, karat) =>
        set((state) => ({
          items: state.items.filter((item) => !sameSelection(item, id, size, color, karat)),
        })),
      updateQuantity: (id, quantity, size, color, karat) =>
        set((state) => {
          if (!Number.isInteger(quantity) || quantity < 1 || quantity > 10000) return state
          return {
            items: state.items.map((item) =>
              sameSelection(item, id, size, color, karat) ? { ...item, quantity } : item,
            ),
          }
        }),
      removePurchasedItems: (orderId, lines) =>
        set((state) => {
          if (state.completedOrders.includes(orderId)) return state
          return {
            completedOrders: [...state.completedOrders, orderId].slice(-100),
            items: state.items.flatMap((item) => {
              const purchased = lines.find((line) => matchingLine(item, line))
              const quantity = item.quantity - (purchased?.quantity || 0)
              return quantity > 0 ? [{ ...item, quantity }] : []
            }),
          }
        }),
      clearCart: () => set({ items: [], invalidItems: 0 }),
    }),
    {
      name: 'fm-luxe-shopping-cart',
      merge: (persisted: unknown, current) => {
        const saved = persisted && typeof persisted === 'object' ? persisted : {}
        const rawItems = 'items' in saved && Array.isArray(saved.items) ? saved.items : []
        const items = rawItems.filter(validCartItem).map((item) => ({
          product: {
            id: item.product.id,
            slug: item.product.slug,
            name: item.product.name,
            category: item.product.category,
            imageSrc: item.product.imageSrc,
            imageAlt: item.product.imageAlt,
          },
          quantity: item.quantity,
          selectedSize: item.selectedSize,
          selectedColor: item.selectedColor,
          selectedKarat: item.selectedKarat,
        }))
        const completed =
          'completedOrders' in saved && Array.isArray(saved.completedOrders) ? saved.completedOrders : []
        return {
          ...current,
          items,
          invalidItems: rawItems.length - items.length,
          completedOrders: completed.filter((id): id is string => typeof id === 'string').slice(-100),
        }
      },
      partialize: ({ items, completedOrders }) => ({ items, completedOrders }),
    },
  ),
)

export function useCart() {
  const store = useCartStore(
    useShallow((state) => ({
      items: state.items,
      invalidItems: state.invalidItems,
      completedOrders: state.completedOrders,
      addItem: state.addItem,
      removeItem: state.removeItem,
      updateQuantity: state.updateQuantity,
      removePurchasedItems: state.removePurchasedItems,
      clearCart: state.clearCart,
    })),
  )
  const mounted = useSyncExternalStore(subscribeHydration, clientHydrated, serverHydrated)

  return {
    ...store,
    items: mounted ? store.items : [],
    totalItems: mounted ? store.items.reduce((total, item) => total + item.quantity, 0) : 0,
    isHydrated: mounted,
    hasCompletedOrder,
  }
}

function hasCompletedOrder(orderId: string) {
  return useCartStore.getState().completedOrders.includes(orderId)
}
