import { BrandLogo } from '@/components/brand-logo'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { getAuthProvider } from '@/lib/auth/provider'
import { getNeonAuth } from '@/lib/auth/neon-server'

export const dynamic = 'force-dynamic'

export default async function PreviewLayout({
  children,
}: {
  children: React.ReactNode
}) {
  if (getAuthProvider() !== 'neon') notFound()
  const { data: session } = await getNeonAuth().getSession()
  if (!session?.user) redirect('/login')
  return (
    <main className="min-h-dvh bg-muted px-5 py-12">
      <div className="mx-auto flex max-w-2xl flex-col gap-6">
        <Link
          href="/auth/preview/account"
          aria-label="0210 Gold account"
          className="w-fit"
        >
          <BrandLogo alt='' className='h-auto w-24' />
        </Link>
        {children}
      </div>
    </main>
  )
}
