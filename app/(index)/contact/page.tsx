import { ContactDetails } from '@/components/contact/contact-details'
import { supportDetails } from '@/lib/catalog/support'
import { readStoreSettings } from '@/lib/catalog/home'
import { publicMetadata } from '@/lib/seo'

export const metadata = publicMetadata(
  'Contact us',
  'Ask 0210 Gold about jewellery details or get support with an existing order.',
  '/contact',
)

export default async function ContactPage() {
  const settings = await readStoreSettings()

  return (
    <section className='mx-auto flex w-full max-w-6xl flex-col gap-12 px-6 py-12 md:gap-16 md:py-16'>
      <div className='flex max-w-2xl flex-col gap-5'>
        <h1 className='text-3xl font-semibold leading-tight md:text-4xl'>Let’s talk.</h1>
        <p className='text-base leading-relaxed'>
          A question about a piece, a detail you want to check, or an order you
          need help with? We’re here to help you find the right information.
        </p>
      </div>

      <ContactDetails support={supportDetails(settings)} unavailable={!settings} />
    </section>
  )
}
