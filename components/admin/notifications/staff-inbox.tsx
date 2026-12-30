'use client'

import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { RefreshCw } from 'lucide-react'
import { AdminFilterSheet } from '@/components/admin/admin-filter-sheet'
import { AdminPageHeader } from '@/components/admin/admin-page-header'
import { AdminRecordPagination } from '@/components/admin/customer-review-shared'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { useAdminNotifications } from '@/hooks/use-admin-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import { isInboxKey, type ReadResult } from '@/lib/admin/notifications'
import { useToast } from '@/stores/hooks/use-toast'
import { InboxList } from './inbox-list'
import { InboxLoading } from './inbox-loading'

export function StaffInbox() {
  const [{ page, unreadOnly }, setFilter] = useState({ page: 1, unreadOnly: false })
  const [confirming, setConfirming] = useState(false)
  const inbox = useAdminNotifications(page, unreadOnly)
  const unread = useAdminNotifications(1, true, 1)
  const { execute, loading, error, clearError } = useApiRequest<ReadResult>()
  const { mutate, cache } = useSWRConfig()
  const { toast } = useToast()

  const denied = [inbox.error, unread.error, error].find(e => e?.status === 401 || e?.status === 403)
  const data = denied ? undefined : inbox.data?.data
  const count = denied || unread.error ? undefined : unread.data?.data?.total
  const busy = loading || inbox.isValidating || unread.isValidating

  async function retry() {
    const results = await Promise.allSettled([inbox.mutate(), unread.mutate()])
    if (results.every(result => result.status === 'fulfilled' && result.value?.data)) {
      clearError()
    }
  }

  async function markRead(id?: string) {
    if (busy || denied || !data) return
    if (id && !data.items.some(item => item.id === id && !item.is_read)) return
    if (!id && (!confirming || !count)) return

    try {
      const result = id
        ? await execute('patch', '/admin/notifications/' + encodeURIComponent(id), { is_read: true })
        : await execute('post', '/admin/notifications/read-all')
      toast(result.message || 'Read status updated.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to update read status.', 'failure')
      return
    }

    setConfirming(false)
    if (unreadOnly && (!id || data.items.length === 1)) {
      setFilter({ page: 1, unreadOnly })
    }

    try {
      await mutate(isInboxKey)
      for (const key of cache.keys()) {
        if (isInboxKey(key) && cache.get(key)?.error) {
          throw new Error('Refresh failed')
        }
      }
    } catch {
      toast('Read status saved. Refresh the inbox to see the latest messages.', 'warning')
    }
  }

  return (
    <div className='flex min-w-0 flex-col gap-5 print:hidden'>
      <AdminPageHeader
        title='Notifications'
        description={count === undefined ? 'Your staff inbox' : `${count.toLocaleString('en-NG')} unread`}
      />
      {!denied && (
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <AdminFilterSheet
            title='Filter notifications'
            activeCount={Number(unreadOnly)}
            onReset={() => setFilter({ page: 1, unreadOnly: false })}
          >
            <label className='flex min-h-10 items-center gap-2 text-sm'>
              <Checkbox
                checked={unreadOnly}
                onCheckedChange={checked => setFilter({ page: 1, unreadOnly: checked === true })}
              />
              Unread only
            </label>
          </AdminFilterSheet>
          <div className='flex flex-wrap gap-2'>
            <Button variant='outline' className='h-10' onClick={retry} disabled={busy}>
              <RefreshCw aria-hidden='true' /> Refresh
            </Button>
            <Button className='h-10' onClick={() => setConfirming(true)} disabled={busy || !data || !count}>
              Mark all as read
            </Button>
          </div>
        </div>
      )}
      <ApiFeedback error message={(denied ?? inbox.error ?? unread.error)?.message} onRetry={retry} isRetrying={busy} />
      {!denied && !data && inbox.isLoading && <InboxLoading rowsOnly />}
      {data && (
        <>
          {inbox.error && <p role='status'>These notifications may be out of date.</p>}
          {data.items.length ? (
            <InboxList items={data.items} busy={busy} onRead={markRead} />
          ) : (
            <p role='status' className='rounded-xl border border-dashed p-8 text-center text-sm'>
              {page > 1 ? 'No notifications on this page.' : unreadOnly ? 'No unread notifications.' : 'No notifications yet.'}
            </p>
          )}
          {page > 1 && !data.items.length ? (
            <Button variant='outline' onClick={() => setFilter({ page: 1, unreadOnly })}>Return to first page</Button>
          ) : data.total > data.page_size && (
            <AdminRecordPagination
              label='Notification pages'
              page={data.page}
              pageSize={data.page_size}
              total={data.total}
              disabled={busy}
              onPageChange={next => setFilter({ page: next, unreadOnly })}
            />
          )}
        </>
      )}
      <Dialog
        open={confirming && !!data && !!count}
        onOpenChange={open => {
          if (!loading) setConfirming(open)
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark all notifications as read?</DialogTitle>
            <DialogDescription>
              This marks every unread message in your staff inbox across all pages. Other staff inboxes stay unchanged.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant='outline' disabled={loading} onClick={() => setConfirming(false)}>Cancel</Button>
            <Button disabled={busy} onClick={() => markRead()}>{loading ? 'Saving…' : 'Confirm'}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
