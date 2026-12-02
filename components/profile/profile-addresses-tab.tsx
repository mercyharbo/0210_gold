'use client'

import { ConfirmDialog } from '@/components/admin/confirm-dialog'
import { Button } from '@/components/ui/button'
import type { AccountAddress } from '@/lib/validations/account-address'
import { MapPin, Plus } from 'lucide-react'
import { useState } from 'react'
import { ProfileAddressDialog } from './profile-address-dialog'

interface ProfileAddressesTabProps {
  addresses?: AccountAddress[]
}

export function ProfileAddressesTab({
  addresses = [],
}: ProfileAddressesTabProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editingAddress, setEditingAddress] = useState<AccountAddress | null>(
    null,
  )
  const [deleteTarget, setDeleteTarget] = useState<AccountAddress | null>(null)

  function openAddDialog() {
    setEditingAddress(null)
    setDialogOpen(true)
  }

  function openEditDialog(address: AccountAddress) {
    setEditingAddress(address)
    setDialogOpen(true)
  }

  return (
    <section aria-labelledby='addresses-heading' className='flex flex-col gap-6'>
      <div className='flex flex-wrap items-start justify-between gap-4'>
        <div className='flex flex-col gap-2'>
          <h2 id='addresses-heading' className='account-section-title'>
            Manage addresses
          </h2>
          <p className='text-sm text-gray-600'>
            Save Nigerian delivery addresses for faster checkout.
          </p>
        </div>

        <Button type='button' onClick={openAddDialog}>
          <Plus aria-hidden='true' className='size-4' />
          <span>Add address</span>
        </Button>
      </div>

      {addresses.length > 0 ? (
        <div className='grid grid-cols-1 gap-4 md:grid-cols-2'>
          {addresses.map((address) => (
            <article
              key={address.id}
              className='flex flex-col justify-between gap-4 border border-gray-200 bg-background p-5'
            >
              <div className='flex flex-col gap-2'>
                <div className='flex flex-wrap items-center justify-between gap-2'>
                  <div className='flex flex-wrap items-center gap-2'>
                    <h3 className='text-base font-semibold text-foreground'>
                      {address.recipient_name}
                    </h3>
                    {address.label && (
                      <span className='border border-gray-300 px-2 py-0.5 text-xs text-gray-700'>
                        {address.label}
                      </span>
                    )}
                  </div>
                  {address.is_default && (
                    <span className='border border-foreground bg-secondary px-2 py-0.5 text-xs font-medium text-primary-foreground'>
                      Default
                    </span>
                  )}
                </div>

                <div className='flex flex-col gap-0.5 text-sm text-gray-700'>
                  <p>{address.address_line_1}</p>
                  {address.address_line_2 && <p>{address.address_line_2}</p>}
                  <p>
                    {[address.locality, address.local_area, address.state]
                      .filter(Boolean)
                      .join(', ')}
                  </p>
                  <p>
                    {[address.country, address.postal_code]
                      .filter(Boolean)
                      .join(' ')}
                  </p>
                  <p className='text-gray-600'>{address.phone}</p>
                  {address.delivery_notes && (
                    <p className='text-xs text-gray-600'>
                      Note: {address.delivery_notes}
                    </p>
                  )}
                </div>
              </div>

              <div className='flex flex-wrap items-center gap-2 border-t border-gray-100 pt-4'>
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  onClick={() => openEditDialog(address)}
                >
                  Edit
                </Button>
                {!address.is_default && (
                  <Button type='button' variant='outline' size='sm' disabled>
                    Set as default
                  </Button>
                )}
                <Button
                  type='button'
                  variant='outline'
                  size='sm'
                  disabled
                  onClick={() => setDeleteTarget(address)}
                >
                  Delete
                </Button>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className='flex flex-col items-start gap-4 border border-gray-200 bg-background p-6 sm:p-8'>
          <MapPin
            aria-hidden='true'
            strokeWidth={1.5}
            className='size-6 text-primary'
          />
          <div className='flex flex-col gap-1'>
            <h3 className='text-base font-semibold text-foreground'>
              No saved addresses yet
            </h3>
            <p className='max-w-md text-sm text-gray-600'>
              Add a delivery address to keep your Nigerian shipping details
              ready.
            </p>
          </div>
          <Button type='button' onClick={openAddDialog}>
            Add address
          </Button>
        </div>
      )}

      <ProfileAddressDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        address={editingAddress}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null)
        }}
        title='Delete address'
        description='Deleting saved addresses is currently unavailable while account services are being connected.'
        confirmText='Delete'
        onConfirm={() => setDeleteTarget(null)}
      />
    </section>
  )
}
