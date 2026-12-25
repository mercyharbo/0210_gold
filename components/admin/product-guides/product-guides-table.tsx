'use client'

import { Eye, MoreHorizontal, Pencil, Power, PowerOff } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { StatusBadge } from '@/components/ui/status-badge'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import type { CatalogGuide } from '@/types/catalog'

export function ProductGuidesTable({ guides, disabled, canEdit, onEdit, onView, onToggle }: {
  guides: CatalogGuide[]
  disabled: boolean
  canEdit: boolean
  onEdit: (guide: CatalogGuide) => void
  onView: (guide: CatalogGuide) => void
  onToggle: (guide: CatalogGuide) => void
}) {
  return (
    <Table>
      <TableHeader className='bg-gray-50'>
        <TableRow><TableHead className='px-5'>Title</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead>Last updated</TableHead><TableHead className='px-5 text-right'>Actions</TableHead></TableRow>
      </TableHeader>
      <TableBody>
        {!guides.length && <TableRow><TableCell colSpan={5} className='py-12 text-center text-sm'>No product guides found.</TableCell></TableRow>}
        {guides.map((guide) => (
          <TableRow key={guide.id}>
            <TableCell className='px-5 font-medium'>{guide.title}</TableCell>
            <TableCell className='capitalize'>{guide.kind}</TableCell>
            <TableCell><StatusBadge status={guide.is_active ? 'active' : 'inactive'} /></TableCell>
            <TableCell>{new Intl.DateTimeFormat('en-NG', { day: '2-digit', month: 'short', year: 'numeric' }).format(new Date(guide.updated_at))}</TableCell>
            <TableCell className='px-5 text-right'>
              <DropdownMenu modal={false}>
                <DropdownMenuTrigger asChild><Button variant='ghost' size='icon-sm' disabled={disabled} aria-label={`Actions for ${guide.title}`}><MoreHorizontal className='size-4' /></Button></DropdownMenuTrigger>
                <DropdownMenuContent align='end'>
                  <DropdownMenuItem disabled={disabled} onSelect={() => onView(guide)}><Eye />View</DropdownMenuItem>
                   {canEdit && !disabled && (
                    <>
                      <DropdownMenuItem onSelect={() => onEdit(guide)}><Pencil />Edit</DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => onToggle(guide)}>
                        {guide.is_active ? <PowerOff /> : <Power />}{guide.is_active ? 'Deactivate' : 'Activate'}
                      </DropdownMenuItem>
                    </>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
