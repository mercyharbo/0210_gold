import Link from 'next/link'
import { ArrowUpRight } from 'lucide-react'

const tools = [
  { label: 'Gold pricing', path: '', description: 'Review enabled purities and the selling rate per gram.' },
  { label: 'Pricing history', path: '/history', description: 'Review previous rates and when they changed.' },
  { label: 'Market rates', path: '/market-rates', description: 'Compare market references and review new selling rates.', private: true },
  { label: 'Pricing calculator', path: '/calculator', description: 'Estimate costs, contribution and discounts privately.', private: true },
]

export function PricingTools({ owner }: { owner: boolean }) {
  return (
    <nav aria-label='Gold pricing tools' className='grid gap-3 @2xl:grid-cols-2'>
      {tools.filter((tool) => owner || !tool.private).map((tool) => (
        <Link
          key={tool.label}
          href={'/admin/gold-pricing' + tool.path}
          className='flex items-start justify-between gap-4 rounded-xl border p-5 hover:bg-gray-50 focus-visible:ring-2 focus-visible:ring-primary'
        >
          <div className='grid gap-2'>
            <span className='font-medium'>{tool.label}</span>
            <span className='text-sm text-gray-600'>{tool.description}</span>
          </div>
          <ArrowUpRight aria-hidden='true' className='size-5 shrink-0' />
        </Link>
      ))}
    </nav>
  )
}
