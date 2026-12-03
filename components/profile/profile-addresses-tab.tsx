'use client'

import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { ApiFeedback } from '@/components/ui/api-feedback'
import { Button } from '@/components/ui/button'
import {
  accountAddressesKey,
  useAccountAddresses,
} from '@/hooks/use-account-endpoint'
import { useApiRequest } from '@/hooks/use-api-request'
import type { AccountAddress } from '@/lib/validations/account-address'
import { useToast } from '@/stores/hooks/use-toast'
import { MapPin, Plus } from 'lucide-react'
import { useState } from 'react'
import { useSWRConfig } from 'swr'
import { ProfileAddressCard } from './profile-address-card'
import { ProfileAddressDialog } from './profile-address-dialog'

export function ProfileAddressesTab() {
  const { toast } = useToast()
  const { cache } = useSWRConfig()
  const { data, error, isLoading, isValidating, mutate } = useAccountAddresses()
  const { execute, loading } = useApiRequest()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState<AccountAddress | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<AccountAddress | null>(null)

  const addresses = data?.data

  function openAddDialog() {
    setEditingAddress(null)
    setDialogOpen(true)
  }

  function openEditDialog(address: AccountAddress) {
    setEditingAddress(address)
    setDialogOpen(true)
  }

  // Runs only after a confirmed write; a refresh failure never repeats that write.
  async function refreshAddresses() {
    try {
      await mutate()
      // SWR records GET failures in its cache instead of always rejecting mutate().
      const refreshError = cache.get(accountAddressesKey)?.error
      if (refreshError) {
        throw refreshError
      }
    } catch {
      toast(
        'Your change was saved, but refreshing your addresses failed. Refresh the page to see the latest.',
        'warning',
      )
    }
  }

  async function handleSetDefault(address: AccountAddress) {
    if (loading || address.is_default) {
      return
    }

    try {
      const response = await execute(
        'put', `/account/addresses/${address.id}/default`,
      )
      toast(response.message || 'Default address updated.', 'success')
    } catch (failure: unknown) {
      toast(
        failure instanceof Error ? failure.message : 'Unable to set the default address.',
        'failure',
      )
      return
    }

    await refreshAddresses()
  }

  async function handleDeleteAddress() {
    if (loading || !deleteTarget) {
      return
    }

    try {
      const response = await execute(
        'delete', `/account/addresses/${deleteTarget.id}`,
      )
      toast(response.message || 'Address deleted.', 'success')
    } catch (failure: unknown) {
      toast(
        failure instanceof Error ? failure.message : 'Unable to delete this address.',
        'failure',
      )
      return
    }

    setDeleteTarget(null)
    await refreshAddresses()
  }

  return (
    <section aria-labelledby='addresses-heading' className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex flex-col gap-2'>
          <h2 id='addresses-heading' className='account-section-title'>
            Manage addresses
          </h2>
          <p className='text-sm'>
            Save Nigerian delivery addresses for faster checkout.
          </p>
        </div>

        <Button type='button' disabled={loading} onClick={openAddDialog}>
          <Plus aria-hidden='true' className='size-4' />
          <span>Add address</span>
        </Button>
      </div>

      {isLoading && !error && (
        <p role='status' className='text-sm'>
          Loading addresses...
        </p>
      )}

      {error && (
        <ApiFeedback
          error
          message={error.message}
          onRetry={() => void mutate()}
          isRetrying={isValidating}
        />
      )}

      {addresses && addresses.length > 0 && (
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
          {addresses.map((address) => (
            <ProfileAddressCard
              key={address.id}
              address={address}
              busy={loading}
              onEdit={() => openEditDialog(address)}
              onSetDefault={() => handleSetDefault(address)}
              onDelete={() => setDeleteTarget(address)}
            />
          ))}
        </div>
      )}

      {!error && addresses?.length === 0 && (
        <div className='flex flex-col items-start gap-4 border border-gray-200 bg-white p-6 sm:p-8'>
          <MapPin
            aria-hidden='true'
            strokeWidth={1.5}
            className='size-6 text-primary'
          />
          <div className='flex flex-col gap-1'>
            <h3 className='text-base font-semibold text-black'>
              No saved addresses yet
            </h3>
            <p className='max-w-md text-sm'>
              Add a delivery address to keep your Nigerian shipping details
              ready.
            </p>
          </div>
          <Button type='button' disabled={loading} onClick={openAddDialog}>
            Add address
          </Button>
        </div>
      )}

      <ProfileAddressDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        address={editingAddress}
        onSaved={refreshAddresses}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title='Delete address'
        description='This address will be removed from your account. Orders you have already placed are not affected.'
        confirmText='Delete'
        isPending={loading}
        onConfirm={handleDeleteAddress}
      />
    </section>
  )
}
