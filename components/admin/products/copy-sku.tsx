'use client'

import { Copy } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useToast } from '@/stores/hooks/use-toast'

export function CopySku({ sku, disabled = false }: { sku: string; disabled?: boolean }) {
  const { toast } = useToast()

  async function copySku() {
    try {
      await navigator.clipboard.writeText(sku)
      toast('SKU copied.', 'success')
    } catch {
      toast('Unable to copy the SKU. Select and copy it manually.', 'failure')
    }
  }

  return (
    <Button type='button' variant='ghost' size='icon-sm' disabled={disabled}
      aria-label={`Copy SKU ${sku}`} onClick={() => void copySku()}>
      <Copy className='size-3.5' aria-hidden='true' />
    </Button>
  )
}
