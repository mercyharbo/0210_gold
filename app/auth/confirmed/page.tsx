import { ArrowRight, CheckCircle2 } from 'lucide-react'
import Link from 'next/link'

export default function AuthConfirmedPage() {
  return (
    <main className='min-h-dvh bg-muted px-5 py-12 text-foreground sm:px-8 lg:px-12'>
      <div className='mx-auto flex min-h-[calc(100dvh-6rem)] max-w-3xl items-center justify-center'>
        <section className='flex w-full flex-col items-center gap-8 border border-foreground/10 bg-background p-6 text-center sm:p-10'>
          <div className='grid size-16 place-items-center bg-primary/35'>
            <CheckCircle2 className='size-8' strokeWidth={1.7} />
          </div>

          <div className='space-y-5'>
            <p className='text-xs font-semibold text-primary'>
              Email confirmed
            </p>
            <h1 className='mx-auto max-w-xl font-heading text-5xl font-semibold leading-none sm:text-6xl'>
              Your account is ready.
            </h1>
            <p className='mx-auto max-w-lg text-sm leading-6 text-muted-foreground'>
              Your email address has been confirmed. You can now sign in and
              access your customer profile, order history and saved items.
            </p>
          </div>

          <div className='flex flex-col justify-center gap-3 sm:flex-row'>
            <Link
              href='/login'
              className='inline-flex h-12 items-center justify-center gap-2 bg-secondary px-6 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary'
            >
              Sign in
              <ArrowRight className='size-4' strokeWidth={1.8} />
            </Link>
            <Link
              href='/shop'
              className='inline-flex h-12 items-center justify-center border border-foreground px-6 text-sm font-semibold transition-colors hover:bg-secondary hover:text-primary-foreground'
            >
              Continue shopping
            </Link>
          </div>
        </section>
      </div>
    </main>
  )
}
