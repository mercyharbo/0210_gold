import Link from '@/components/storefront/navigation-link'
import type { CheckoutType } from '@/types/commerce'

export function CheckoutOwnerChoice({
  busy,
  hasAccount,
  checkoutType,
  onChange,
}: {
  busy: boolean
  hasAccount: boolean
  checkoutType: CheckoutType
  onChange: (choice: CheckoutType) => void
}) {
  return (
    <fieldset className='flex flex-col gap-3' disabled={busy}>
      <legend className='pb-3 text-base font-medium'>Checkout as</legend>
      <label className='flex items-center gap-3 text-sm'>
        <input
          type='radio'
          name='checkout-type'
          checked={checkoutType === 'guest'}
          onChange={() => onChange('guest')}
        />
        Guest — no account required
      </label>
      {hasAccount ? (
        <label className='flex items-center gap-3 text-sm'>
          <input
            type='radio'
            name='checkout-type'
            checked={checkoutType === 'signed_in'}
            onChange={() => onChange('signed_in')}
          />
          Your verified account
        </label>
      ) : (
        <Link href='/login' className='text-sm underline'>
          Sign in to use your account
        </Link>
      )}
      {checkoutType === 'guest' && (
        <p className='text-xs text-gray-600'>
          Keep this browser’s cookies to return to your order. Another device or cleared cookies requires
          contacting support.
        </p>
      )}
    </fieldset>
  )
}
