'use client'

import { useState } from 'react'
import { Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { useToast } from '@/stores/hooks/use-toast'

export function ProductSaveActions({ editing, dirty, busy, uploading, disabled, onCancel }: {
  editing: boolean
  dirty: boolean
  busy: boolean
  uploading: boolean
  disabled: boolean
  onCancel: () => void
}) {
  const [confirmCancel, setConfirmCancel] = useState(false)

  return (
    <div className='flex min-w-0 flex-wrap gap-3'>
      {confirmCancel && (
        <ConfirmDialog
          title='Discard product changes?'
          description='Your unsaved changes will be lost.'
          confirmText='Discard changes'
          isOpen={confirmCancel}
          onOpenChange={setConfirmCancel}
          onConfirm={onCancel}
        />
      )}
      <Button
        type='button'
        variant='outline'
        disabled={busy}
        onClick={() => editing && dirty ? setConfirmCancel(true) : onCancel()}
        className='h-11 flex-1 rounded-md px-5 sm:flex-none'
      >
        Cancel
      </Button>
      <Button
        type='submit'
        disabled={busy || uploading || disabled}
        aria-busy={busy || uploading}
        className='h-11 flex-1 rounded-md bg-secondary px-5 text-primary-foreground hover:bg-primary sm:flex-none'
      >
        {uploading ? 'Uploading…' : busy ? 'Saving…' : editing ? 'Save changes' : 'Save product'}
      </Button>
    </div>
  )
}

export function ProductReload({ message, busy, readLatest, onReload }: {
  message: string
  busy: boolean
  readLatest: () => Promise<unknown>
  onReload: () => void
}) {
  const [open, setOpen] = useState(false)
  const [pending, setPending] = useState(false)
  const { toast } = useToast()

  async function reload() {
    if (pending || busy) return
    setPending(true)
    try {
      await readLatest()
      onReload()
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not reload this product.', 'failure')
      setPending(false)
      setOpen(false)
    }
  }

  return (
    <div role='alert' className='flex flex-wrap items-center justify-between gap-3 rounded-md border border-border p-4 text-sm'>
      <div className='flex flex-col gap-1'>
        <p className='font-medium'>{message}</p>
        <p>Copy any changes you need to keep before reloading.</p>
      </div>
      <Button type='button' disabled={busy || pending} variant='outline' onClick={() => setOpen(true)}>Reload product</Button>
      <ConfirmDialog
        title='Discard changes and reload?'
        description='Your current edits will be replaced only after the latest product loads successfully.'
        confirmText='Discard and reload'
        isOpen={open}
        isPending={pending}
        onOpenChange={setOpen}
        onConfirm={() => void reload()}
      />
    </div>
  )
}

export function RemoveSelection({ label, savedStock, onRemove }: {
  label: string
  savedStock?: number
  onRemove: () => void
}) {
  const [open, setOpen] = useState(false)
  const stocked = savedStock !== undefined && savedStock > 0

  return (
    <div className='flex flex-wrap items-center justify-end gap-2'>
      {stocked && <span className='text-xs text-gray-600'>Use Inventory to clear stock before removal.</span>}
      <Button
        type='button'
        variant='ghost'
        size='icon-sm'
        disabled={stocked}
        aria-label={`Remove ${label}`}
        onClick={() => savedStock === undefined ? onRemove() : setOpen(true)}
      >
        <Trash2 className='size-4' />
      </Button>
      {open && (
        <ConfirmDialog
          title={`Remove ${label}?`}
          description='Saving will retire this selection. Existing order history will be preserved.'
          confirmText='Remove selection'
          isOpen={open}
          onOpenChange={setOpen}
          onConfirm={onRemove}
        />
      )}
    </div>
  )
}
