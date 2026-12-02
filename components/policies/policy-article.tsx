import Link from '@/components/storefront/navigation-link'

export interface PolicySection {
  title: string
  paragraphs: string[]
}

interface PolicyArticleProps {
  title: string
  introduction: string
  sections: PolicySection[]
  relatedPolicy: { href: string; label: string }
}

export function PolicyArticle({ title, introduction, sections, relatedPolicy }: PolicyArticleProps) {
  return (
    <article className='mx-auto flex w-full max-w-3xl flex-col gap-10 px-6 py-12 md:gap-12 md:py-16'>
      <header className='flex flex-col gap-5'>
        <h1 className='text-3xl font-semibold leading-tight md:text-4xl'>{title}</h1>
        <p className='text-sm text-gray-600'>
          Last updated: <time dateTime='2026-12-02'>2 December 2026</time>
        </p>
        <p className='text-base leading-relaxed text-gray-600'>{introduction}</p>
      </header>

      {sections.map(({ title: sectionTitle, paragraphs }, index) => (
        <section key={sectionTitle} aria-labelledby={`policy-section-${index}`} className='flex flex-col gap-4'>
          <h2 id={`policy-section-${index}`} className='text-xl font-medium'>{sectionTitle}</h2>
          {paragraphs.map((paragraph) => (
            <p key={paragraph} className='text-base leading-relaxed text-gray-600'>{paragraph}</p>
          ))}
        </section>
      ))}

      <footer className='flex flex-col items-start gap-4 border-t border-gray-200 py-6'>
        <p className='text-sm leading-relaxed text-gray-600'>
          Have a question about this policy?{' '}
          <Link href='/contact' className='text-foreground underline underline-offset-4 hover:text-primary'>
            Contact us
          </Link>.
        </p>
        <Link href={relatedPolicy.href} className='text-sm font-medium underline underline-offset-4 hover:text-primary'>
          {relatedPolicy.label}
        </Link>
      </footer>
    </article>
  )
}
