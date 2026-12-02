'use client'

import { ApiFeedback } from '@/components/ui/api-feedback'

export interface PageErrorProps {
  error: Error & { digest?: string }
  unstable_retry: () => void
}

export function StorefrontPageError({ heading, message, onRetry }: {
  heading: string
  message: string
  onRetry: () => void
}) {
  return (
    <section className='mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-12 md:py-16'>
      <h1 className='text-3xl font-semibold leading-tight [font-family:inherit] md:text-4xl'>{heading}</h1>
      <ApiFeedback error message={message} onRetry={onRetry} />
    </section>
  )
}
