'use client'

import { useState } from 'react'
import { useSWRConfig } from 'swr'

import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { ReviewPagination } from '@/components/catalog/review-pagination'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { isAccountInboxKey, useAccountNotifications } from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import type { NotificationChange } from '@/lib/validations/notifications'
import { useToast } from '@/stores/hooks/use-toast'
import { ProfileNotificationList } from './profile-notification-list'

type Props = { accountId: string; onReviews: () => void }

export function ProfileNotificationsTab({ accountId, onReviews }: Props) {
  const [{ page, unreadOnly }, setFilter] = useState({ page: 1, unreadOnly: false })
  const [confirming, setConfirming] = useState(false)
  const { inbox, key } = useAccountNotifications(page, unreadOnly)
  const { mutate, cache } = useSWRConfig()
  const { execute, loading, error, clearError } = useApiRequest<NotificationChange>()
  const { toast } = useToast()

  const denied = [inbox.error, error].find((failure) => failure && [401, 403, 409].includes(failure.status))
  const result = inbox.data?.data
  const matches = result?.account_id === accountId && result.page === page &&
    (!unreadOnly || result.items.every((item) => !item.is_read))
  const data = !denied && matches ? result : undefined
  const busy = loading || inbox.isValidating
  const blocked = busy || Boolean(inbox.error)
  const missingPage = data && page > 1 && !data.items.length

  async function refresh() {
    try {
      const updated = await inbox.mutate()
      if (updated?.data?.account_id === accountId && !cache.get(key)?.error) {
        clearError()
      }
    } catch {
      // SWR exposes read errors through ApiFeedback.
    }
  }

  async function markRead(id?: string) {
    if (!data || blocked) {
      return
    }

    const allowed = id
      ? data.items.some((item) => item.id === id && !item.is_read)
      : confirming && data.unread_count > 0
    if (!allowed) {
      return
    }

    try {
      const response = id
        ? await execute('patch', '/account/notifications/' + encodeURIComponent(id), { is_read: true })
        : await execute('post', '/account/notifications/read-all')

      const changed = response.data?.changed
      if (typeof changed !== 'number' || !Number.isSafeInteger(changed) || changed < 0 || (id && changed > 1)) {
        toast('We couldn’t confirm the update. Refresh your notifications and try again.', 'warning')
        return
      }
      toast(response.message || 'Read status updated.', 'success')
    } catch (failure) {
      toast(failure instanceof Error ? failure.message : 'Unable to update read status.', 'failure')
      return
    }

    setConfirming(false)
    try {
      await mutate(isAccountInboxKey)
      if (cache.get(key)?.error) {
        throw new Error('Refresh failed')
      }
    } catch {
      toast('Read status saved. Refresh your inbox to see the latest messages.', 'warning')
    }
    if (unreadOnly && page > 1 && (!id || data.items.length === 1)) {
      setFilter({ page: 1, unreadOnly })
    }
  }

  return (
    <section aria-labelledby='inbox-heading' className='flex min-w-0 flex-col gap-5'>
      <div className='flex flex-wrap items-center justify-between gap-3'>
        <h2 id='inbox-heading' className='text-xl font-medium'>Notifications</h2>
        {data && !inbox.error && (
          <p role='status' className='text-sm'>{data.unread_count.toLocaleString('en-NG')} unread</p>
        )}
      </div>
      {!denied && (
        <div className='flex flex-wrap items-center justify-between gap-3'>
          <label className='flex min-h-10 items-center gap-2 text-sm'>
            <Checkbox
              checked={unreadOnly}
              disabled={loading}
              onCheckedChange={(checked) => setFilter({ page: 1, unreadOnly: checked === true })}
            />
            Unread only
          </label>
          <div className='flex flex-wrap gap-2'>
            <Button type='button' variant='outline' disabled={busy} onClick={refresh}>
              {inbox.isValidating ? 'Refreshing…' : 'Refresh'}
            </Button>
            <Button
              type='button'
              disabled={blocked || !data?.unread_count}
              onClick={() => setConfirming(true)}
            >
              Mark all as read
            </Button>
          </div>
        </div>
      )}
      {inbox.isLoading && !data && !denied && <p role='status'>Loading notifications…</p>}
      {(denied || inbox.error || (result && !matches && !inbox.isValidating)) && (
        <ApiFeedback
          error
          message={denied?.message || inbox.error?.message || 'We couldn’t verify your inbox. Please refresh.'}
          onRetry={refresh}
          isRetrying={inbox.isValidating}
        />
      )}
      {data && inbox.error && <p role='status' className='text-sm'>These messages may be out of date.</p>}
      {data && data.items.length > 0 && (
        <ProfileNotificationList items={data.items} busy={blocked} onRead={markRead} onReviews={onReviews} />
      )}
      {data && !inbox.error && !data.items.length && (
        <p role='status' className='border border-gray-200 p-6 text-sm'>
          {missingPage ? 'No more notifications on this page.' :
            unreadOnly ? 'You’re all caught up.' : 'Your order and review updates will appear here.'}
        </p>
      )}
      {missingPage && (
        <Button type='button' variant='outline' onClick={() => setFilter({ page: 1, unreadOnly })}>
          Back to the first page
        </Button>
      )}
      {data && !missingPage && data.total > data.page_size && (
        <ReviewPagination
          label='Notification pages'
          page={page}
          pageSize={data.page_size}
          total={data.total}
          disabled={loading}
          onPageChange={(next) => setFilter({ page: next, unreadOnly })}
        />
      )}
      <ConfirmDialog
        isOpen={confirming && !inbox.error && Boolean(data?.unread_count)}
        onOpenChange={setConfirming}
        title='Mark all notifications as read?'
        description='This includes unread messages on every page. You can still find them in your inbox.'
        confirmText='Mark all as read'
        variant='default'
        isPending={busy}
        onConfirm={() => void markRead()}
      />
    </section>
  )
}
