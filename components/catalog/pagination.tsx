import Link from 'next/link'
import { Button } from '@/components/ui/button'
import type { CatalogPage } from '@/types/catalog'

export function CatalogPagination({ productResults, pageHref }: {
  productResults: CatalogPage
  pageHref: (page: number) => string
}) {
  const { page, page_size: pageSize, total } = productResults

  function control(label: string, target: number, active: boolean) {
    return (
      <Button asChild={active} variant='outline' className='h-11 rounded-none border-foreground text-foreground' disabled={active ? undefined : true}>
        {active ? <Link href={pageHref(target)} prefetch={false}>{label}</Link> : label}
      </Button>
    )
  }

  return (
    <nav aria-label='Product pages' className='flex flex-wrap items-center justify-between gap-4 pt-6 text-sm'>
      {control('Previous', page - 1, page > 1)}
      <span aria-live='polite'>{total} {total === 1 ? 'piece' : 'pieces'} · Page {page}</span>
      {control('Next', page + 1, page * pageSize < total)}
    </nav>
  )
}
