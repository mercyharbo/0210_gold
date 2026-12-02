'use client'

import { createPortal } from 'react-dom'

export function NavigationFeedback({ pending }: { pending: boolean }) {
  if (!pending) {
    return null
  }

  return createPortal(
    <div
      role='status'
      aria-live='polite'
      className='pointer-events-none fixed inset-x-0 top-0 z-100'
    >
      <div className='h-1 animate-pulse bg-primary motion-reduce:animate-none' />
      <span className='sr-only'>
        Loading page…
      </span>
    </div>,
    document.body,
  )
}
