'use client'

import { useFormStatus } from 'react-dom'

import { Button } from '@/components/ui/button'

import { NavigationFeedback } from './navigation-feedback'

export function SearchSubmit() {
  const { pending } = useFormStatus()

  return (
    <>
      <Button
        type='submit'
        tabIndex={-1}
        variant='ghost'
        disabled={pending}
        aria-busy={pending}
        className='sr-only shrink-0 rounded-none text-sm'
      >
        {pending ? 'Searching…' : 'Search'}
      </Button>
      <NavigationFeedback pending={pending} />
    </>
  )
}
