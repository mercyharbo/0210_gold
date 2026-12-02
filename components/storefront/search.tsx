'use client'

import Form from 'next/form'
import { Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { usePathname, useSearchParams } from 'next/navigation'

import { Input } from '@/components/ui/input'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet'
import { generalSans } from '@/lib/fonts/storefront'
import { useStoreSearch } from '@/stores/hooks/use-storefront-navigation'

import { StorefrontSearchResults } from './search-results'
import { SearchSubmit } from './search-submit'

export function StorefrontSearch() {
  const { searchOpen, setSearchOpen } = useStoreSearch()
  const [searchText, setSearchText] = useState('')
  const pathname = usePathname()
  const queryString = useSearchParams().toString()

  useEffect(() => {
    setSearchOpen(false)
  }, [pathname, queryString, setSearchOpen])

  function handleSearchOpenChange(open: boolean) {
    setSearchOpen(open)

    if (!open) {
      setSearchText('')
    }
  }

  return (
    <Sheet open={searchOpen} onOpenChange={handleSearchOpenChange}>
      <SheetContent
        side='top'
        overlayClassName='bg-secondary/50 backdrop-blur-none supports-backdrop-filter:backdrop-blur-none motion-reduce:animate-none'
        className={`${generalSans.className} max-h-svh gap-0 overflow-y-auto border-0 bg-background p-0 text-foreground shadow-none motion-reduce:animate-none motion-reduce:transition-none`}
      >
        <SheetTitle className='sr-only'>Search 0210 Gold</SheetTitle>
        <SheetDescription className='sr-only'>Search jewellery or choose a product below.</SheetDescription>

        <Form action='/shop' role='search' className='border-b border-gray-200'>
          <div className='flex min-h-18 items-center gap-4 pl-6 pr-16'>
            <Search aria-hidden='true' className='size-4 shrink-0' />
            <label htmlFor='store-search' className='sr-only'>Search jewellery</label>
            <Input
              id='store-search'
              name='q'
              value={searchText}
              onChange={(event) => setSearchText(event.target.value)}
              placeholder='What are you looking for?'
              maxLength={100}
              className='h-16 min-w-0 rounded-none border-0 bg-transparent px-0 text-base font-medium shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary focus-visible:ring-0'
            />
            <SearchSubmit />
          </div>
        </Form>

        <StorefrontSearchResults searchText={searchText} enabled={searchOpen} />
      </SheetContent>
    </Sheet>
  )
}
