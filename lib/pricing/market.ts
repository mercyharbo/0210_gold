import type { MarketChoice, MarketProposal } from '@/types/gold-market'
import type { ProposalValues } from '@/lib/validations/gold-market'
import { formatServerMoney } from '@/lib/commerce/money'

export function proposalFor(row: MarketChoice, values: ProposalValues): MarketProposal {
  if (!values.basis) throw new Error('Choose a pricing method.')
  const { observation_id, karat, expected_revision, supplier_revision } = row
  return {
    observation_id, karat, expected_revision, supplier_revision,
    basis: values.basis,
    ...(values.basis === 'custom'
      ? { custom_rate: values.custom_rate }
      : { markup_percent: values.markup_percent }),
  }
}

export function sameSelection(row: MarketChoice, proposal: MarketProposal) {
  return row.karat === proposal.karat && row.observation_id === proposal.observation_id
    && row.expected_revision === proposal.expected_revision && row.supplier_revision === proposal.supplier_revision
}

export function difference(value: string | null) {
  if (value === null) return 'Unavailable'
  if (value.startsWith('-')) return '-' + formatServerMoney(value.slice(1))
  return formatServerMoney(value)
}

export function remaining(expiry: string, now: number) {
  const minutes = Math.ceil((Date.parse(expiry) - now) / 60000)
  if (minutes <= 0) return 'Expired'
  return Math.floor(minutes / 60) + 'h ' + minutes % 60 + 'm left'
}
