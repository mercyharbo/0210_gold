import { Button } from '@/components/ui/button'
import type { AccountAddress } from '@/lib/validations/account-address'

interface ProfileAddressCardProps {
  address: AccountAddress
  busy: boolean
  onEdit: () => void
  onSetDefault: () => void
  onDelete: () => void
}

export function ProfileAddressCard({
  address,
  busy,
  onEdit,
  onSetDefault,
  onDelete,
}: ProfileAddressCardProps) {
  return (
    <article className='flex min-w-0 wrap-anywhere flex-col justify-between gap-4 border border-gray-200 bg-white p-5'>
      <div className='flex flex-col gap-2'>
        <div className='flex flex-wrap items-center justify-between gap-2'>
          <div className='flex flex-wrap items-center gap-2'>
            <h3 className='text-base font-semibold text-black'>
              {address.recipient_name}
            </h3>
            {address.label && (
              <span className='border border-gray-300 px-2 py-0.5 text-xs text-gray-700'>
                {address.label}
              </span>
            )}
          </div>
          {address.is_default && (
            <span className='border border-black bg-black px-2 py-0.5 text-xs font-medium text-white'>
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
          <p className='wrap-anywhere'>{address.phone}</p>
          {address.delivery_notes && (
            <p className='text-xs'>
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
          disabled={busy}
          onClick={onEdit}
        >
          Edit
        </Button>
        {!address.is_default && (
          <Button
            type='button'
            variant='outline'
            size='sm'
            disabled={busy}
            onClick={onSetDefault}
          >
            Set as default
          </Button>
        )}
        <Button
          type='button'
          variant='outline'
          size='sm'
          disabled={busy}
          onClick={onDelete}
        >
          Delete
        </Button>
      </div>
    </article>
  )
}
