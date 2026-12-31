import { z } from 'zod'

import type { CatalogSettings } from '@/types/catalog'

function phoneNumber(value: unknown) {
  const label = typeof value === 'string' ? value.trim() : ''
  if (!/^\+?\d[0-9 ()-]{6,39}$/.test(label)) return

  const digits = label.replace(/\D/g, '')
  if (/^0[789]\d{9}$/.test(digits) && !label.startsWith('+')) {
    return { label, international: '234' + digits.slice(1) }
  }

  if (digits.startsWith('234')) {
    if (!/^234[1-9]\d{9}$/.test(digits)) return
  } else if (!label.startsWith('+') || !/^[1-9]\d{6,14}$/.test(digits)) {
    return
  }

  return { label, international: digits }
}

export function supportDetails(settings?: CatalogSettings) {
  const phone = phoneNumber(settings?.support_phone)
  const whatsapp = phoneNumber(settings?.whatsapp_number)
  const email = z.email().max(320).safeParse(
    typeof settings?.support_email === 'string' ? settings.support_email.trim() : '',
  )
  const hours = settings?.business_hours

  return {
    phone: phone && { label: phone.label, href: 'tel:+' + phone.international },
    whatsapp: whatsapp && { label: whatsapp.label, href: 'https://wa.me/' + whatsapp.international },
    email: email.success && !/[?%#&]/.test(email.data)
      ? { label: email.data, href: 'mailto:' + email.data }
      : undefined,
    hours: typeof hours === 'string' && hours.length <= 300 ? hours.trim() : '',
  }
}

export function draftUrl(destination: string, message: string) {
  const text = message.trim()
  const query = destination.startsWith('mailto:')
    ? new URLSearchParams({ subject: '0210 Gold enquiry', body: text })
    : new URLSearchParams({ text })

  return destination + '?' + query.toString().replaceAll('+', '%20')
}
