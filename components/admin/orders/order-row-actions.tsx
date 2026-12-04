'use client'

import { Copy, MoreHorizontal, ReceiptText } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuGroup, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { useToast } from '@/stores/hooks/use-toast'

export function OrderRowActions({ reference }: { reference: string }) {
  const { toast } = useToast()

  async function copyReference() {
    try {
      await navigator.clipboard.writeText(reference)
      toast('Order reference copied.', 'success')
    } catch {
      toast('Unable to copy. Select and copy the order reference from the table.', 'failure')
    }
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant='ghost' size='icon-sm' aria-label={`Actions for order ${reference}`}>
          <MoreHorizontal aria-hidden='true' />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align='end'>
        <DropdownMenuGroup>
          <DropdownMenuItem asChild>
            <Link href={`/admin/orders/${encodeURIComponent(reference)}`}><ReceiptText aria-hidden='true' />View order details</Link>
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => { void copyReference() }}>
            <Copy aria-hidden='true' />Copy order reference
          </DropdownMenuItem>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
