import Link from '@/components/storefront/navigation-link'
import { Clock, Mail, MapPin, Phone } from 'lucide-react'

import { ApiFeedback } from '@/components/ui/api-feedback'
import type { CatalogSettings } from '@/types/catalog'

export function ContactDetails({ settings }: { settings?: CatalogSettings }) {
  const phone = settings?.support_phone?.trim() ?? ''
  const email = settings?.support_email?.trim() ?? ''
  const phoneNumber = phone.replace(/[^0-9+]/g, '')
  const contactMethods = [
    { title: 'Email us', detail: email, href: `mailto:${email}`, Icon: Mail },
    { title: 'Call us', detail: phone, href: `tel:${phoneNumber}`, Icon: Phone },
    { title: 'Our address', detail: settings?.store_address?.trim(), Icon: MapPin },
    { title: 'Opening hours', detail: settings?.business_hours?.trim(), Icon: Clock },
  ].filter(({ detail }) => detail)

  return (
    <div className='flex min-w-0 flex-col gap-8'>
      <div className='flex flex-col gap-3'>
        <h2 className='text-2xl font-medium'>Get in touch</h2>
        <p className='text-sm leading-relaxed text-gray-600'>
          For product enquiries, send the product link and the details you would
          like to check. For order support, include your order reference.
        </p>
      </div>

      {!contactMethods.length && (
        <ApiFeedback
          error={!settings}
          message={settings
            ? 'Contact details are being updated. Please check back soon.'
            : 'Contact details are currently unavailable. Please try again later.'}
        />
      )}

      <div className='grid gap-6 sm:grid-cols-2'>
        {contactMethods.map(({ title, detail, href, Icon }) => (
          <section key={title} className='flex min-w-0 flex-col items-start gap-3 border-t border-gray-200 py-5'>
            <Icon aria-hidden='true' className='size-5 text-[#e10600]' strokeWidth={1.5} />
            <h3 className='text-sm font-medium'>{title}</h3>
            {href ? (
              <a href={href} className='break-words text-sm leading-relaxed underline underline-offset-4 hover:text-[#e10600]'>
                {detail}
              </a>
            ) : (
              <p className='whitespace-pre-line break-words text-sm leading-relaxed text-gray-600'>{detail}</p>
            )}
          </section>
        ))}
      </div>

      {phoneNumber && (
        <a
          href={`https://wa.me/${phoneNumber.replace('+', '')}`}
          target='_blank'
          rel='noopener noreferrer'
          className='w-fit text-sm font-medium underline underline-offset-4 hover:text-[#e10600]'
        >
          Message on WhatsApp
        </a>
      )}

      <div className='flex flex-col items-start gap-3 border-t border-gray-200 py-6'>
        <h2 className='text-xl font-medium'>A quick answer might be here.</h2>
        <p className='text-sm leading-relaxed text-gray-600'>
          Explore our answers to common questions about choosing jewellery,
          product details and order support.
        </p>
        <Link href='/faq' className='text-sm font-medium underline underline-offset-4 hover:text-[#e10600]'>
          Read the FAQs
        </Link>
      </div>
    </div>
  )
}
