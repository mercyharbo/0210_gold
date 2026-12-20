import Image from 'next/image'
import Link from 'next/link'
import { FolderOpen } from 'lucide-react'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { StatusBadge } from '@/components/ui/status-badge'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'
import type { CatalogCategory } from '@/types/catalog'
import { CategoryActions } from './category-actions'

export function CategoriesTable({ categories, query, disabled, onDelete }: {
  categories: CatalogCategory[]
  query: string
  disabled: boolean
  onDelete: (category: CatalogCategory, trigger: HTMLButtonElement | null) => void
}) {
  return (
    <Table className='min-w-2xl'>
      <TableHeader className='bg-gray-50'>
        <TableRow className='hover:bg-transparent'>
          <TableHead className='h-11 px-5'>Category</TableHead>
          <TableHead className='px-4'>SKU code</TableHead>
          <TableHead className='px-4'>Type</TableHead>
          <TableHead className='px-4'>Sort order</TableHead>
          <TableHead className='px-4'>Status</TableHead>
          <TableHead className='px-5 text-right'>
            <span className='sr-only'>Actions</span>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {!categories.length && (
          <TableRow>
            <TableCell colSpan={6} className='py-12 text-center'>
              <div className='flex flex-col items-center gap-3'>
                <FolderOpen
                  className='size-7 text-gray-400'
                  aria-hidden='true'
                />
                <p className='font-medium'>No categories found.</p>
                <p className='text-sm'>
                  {query
                    ? 'Try another name, slug or SKU code.'
                    : 'Add your first category to organize your products.'}
                </p>
              </div>
            </TableCell>
          </TableRow>
        )}

        {categories.map((category) => {
          const skuCode: unknown = 'sku_code' in category
            ? category.sku_code
            : null

          return (
            <TableRow key={category.id} className='hover:bg-gray-50/70'>
              <TableCell className='max-w-sm whitespace-normal px-5 py-4'>
                <div className='flex items-center gap-3'>
                  {category.images[0] ? (
                    <Image
                      src={category.images[0].url}
                      alt={category.images[0].alt}
                      width={48}
                      height={48}
                      className='size-12 shrink-0 rounded-md border border-border object-cover'
                    />
                  ) : (
                    <span className='flex size-12 shrink-0 items-center justify-center rounded-md bg-gray-100'>
                      <FolderOpen
                        className='size-5 text-gray-400'
                        aria-hidden='true'
                      />
                    </span>
                  )}
                  <div className='flex min-w-0 flex-col gap-1'>
                    <Link
                      href={`/admin/categories/${category.id}`}
                      className='wrap-break font-medium hover:text-primary hover:underline'
                    >
                      {category.name}
                    </Link>
                    <span className='break-all text-xs'>
                      {category.slug}
                    </span>
                  </div>
                </div>
              </TableCell>
              <TableCell className='px-4'>
                {typeof skuCode === 'string' && skuCode ? (
                  <StatusBadge
                    status={skuCode}
                    label={skuCode}
                    tone='neutral'
                  />
                ) : (
                  <TooltipProvider>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span
                          tabIndex={0}
                          className='inline-flex rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring'
                        >
                          <StatusBadge
                            status='not-configured'
                            label='Not configured'
                            tone='warning'
                          />
                        </span>
                      </TooltipTrigger>
                      <TooltipContent>
                        A SKU code is required before adding new products.
                      </TooltipContent>
                    </Tooltip>
                  </TooltipProvider>
                )}
              </TableCell>
              <TableCell className='px-4'>
                {category.category_type}
              </TableCell>
              <TableCell className='px-4 tabular-nums'>
                {category.sort_order}
              </TableCell>
              <TableCell className='px-4'>
                <div className='flex flex-wrap gap-2'>
                  <StatusBadge
                    status={category.is_active ? 'active' : 'inactive'}
                  />
                  {category.is_featured && (
                    <StatusBadge status='featured' />
                  )}
                </div>
              </TableCell>
              <TableCell className='px-5 text-right'>
                <CategoryActions
                  category={category}
                  disabled={disabled}
                  onDelete={onDelete}
                />
              </TableCell>
            </TableRow>
          )
        })}
      </TableBody>
    </Table>
  )
}
