import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react'

import { ContactForm } from '@/components/contact/contact-form'
import Link from '@/components/storefront/navigation-link'
import { ApiFeedback } from '@/components/ui/api-feedback'
import type { supportDetails } from '@/lib/catalog/support'

const resources = [
  { href: '/track-order', label: 'Track an order' },
  { href: '/shipping-information', label: 'Delivery information' },
  { href: '/return-policy', label: 'Returns and refunds' },
  { href: '/faq', label: 'Frequently asked questions' },
  { href: '/privacy-policy', label: 'Privacy enquiries' },
]

type ContactProps = {
  support: ReturnType<typeof supportDetails>
  unavailable: boolean
}

export function ContactDetails({ support, unavailable }: ContactProps) {
  const { email, phone, whatsapp, hours } = support
  const methods = [
    { title: 'WhatsApp', detail: whatsapp?.label, href: whatsapp?.href, Icon: MessageCircle },
    { title: 'Call us', detail: phone?.label, href: phone?.href, Icon: Phone },
    { title: 'Email us', detail: email?.label, href: email?.href, Icon: Mail },
    { title: 'Support hours', detail: hours, Icon: Clock },
    { title: 'Based in', detail: 'Osogbo, Osun State, Nigeria', Icon: MapPin },
  ]

  return (
    <div className='grid items-start gap-10 lg:grid-cols-2 lg:gap-16'>
      <section className='flex min-w-0 flex-col gap-6'>
        <h2 className='text-2xl font-medium'>Get in touch</h2>
        {!phone && !email && !whatsapp && (
          <ApiFeedback
            error={unavailable}
            message={unavailable
              ? 'Contact details are currently unavailable. Please try again later.'
              : 'Contact details are being updated. Please check back soon.'}
          />
        )}
        <div className='grid gap-6 sm:grid-cols-2'>
          {methods.map(({ title, detail, href, Icon }) => detail && (
            <section key={title} className='flex min-w-0 flex-col items-start gap-2 border-t border-gray-200 py-4'>
              <Icon aria-hidden='true' className='size-5 text-primary' strokeWidth={1.5} />
              <h3 className='text-sm font-medium'>{title}</h3>
              {href ? (
                <a
                  href={href}
                  aria-label={title + ' ' + detail}
                  className='max-w-full wrap-anywhere text-sm leading-relaxed underline underline-offset-4 hover:text-primary'
                >
                  {detail}
                </a>
              ) : (
                <p className='max-w-full whitespace-pre-line wrap-anywhere text-sm leading-relaxed'>{detail}</p>
              )}
            </section>
          ))}
        </div>
      </section>

      <div className='flex min-w-0 flex-col gap-8'>
        {(email || whatsapp) && (
          <ContactForm email={email?.href} whatsapp={whatsapp?.href} />
        )}
        <nav aria-label='Customer help' className='flex flex-col items-start gap-3'>
          <h2 className='text-xl font-medium'>Quick answers</h2>
          {resources.map(({ href, label }) => (
            <Link key={href} href={href} className='text-sm underline underline-offset-4 hover:text-primary'>
              {label}
            </Link>
          ))}
        </nav>
      </div>
    </div>
  )
}
