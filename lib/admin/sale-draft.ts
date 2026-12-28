import type { DraftLine, SaleBatch, SaleForm } from '@/types/admin-sales'

export function kobo(value: string) {
  if (!/^\d{1,16}(\.\d{1,2})?$/.test(value)) return BigInt(0)

  const [whole, fraction = ''] = value.split('.')
  return BigInt(whole + fraction.padEnd(2, '0'))
}

export function naira(value: bigint) {
  const digits = value.toString().padStart(3, '0')
  return digits.slice(0, -2) + '.' + digits.slice(-2)
}

function lineAmount(line: DraftLine) {
  const { quantity } = line.item
  return Number.isInteger(quantity) && quantity > 0 && quantity <= 10000
    ? kobo(line.unit_price) * BigInt(quantity)
    : BigInt(0)
}

export function amounts(form: Pick<SaleForm, 'lines' | 'payment' | 'amount'>) {
  const values = form.lines.map(lineAmount)
  const sum = values.reduce((a, b) => a + b, BigInt(0))
  const received = form.payment === 'full' ? sum : kobo(form.amount)
  const valid = sum > 0 && sum <= BigInt('999999999999999999') && values.every(value => value > 0)

  return {
    valid,
    total: naira(sum),
    collected: naira(received),
    balance_due: received <= sum ? naira(sum - received) : null,
    depositValid: received > 0 && received < sum,
    units: form.lines.reduce((count, line) => count + (line.item.quantity || 0), 0),
  }
}

export function salePayload(form: SaleForm, reference: string): SaleBatch {
  const name = form.name.trim()
  const phone = form.phone.trim()
  const email = form.email.trim()
  const customer = {
    ...(name && { name }),
    ...(phone && { phone }),
    ...(email && { email }),
  }

  return {
    reference,
    receipt: form.receipt.trim(),
    channel: form.channel,
    amount: amounts(form).collected,
    ...(Object.keys(customer).length && { customer }),
    items: form.lines.map(({ item, unit_price, availability_mode }) => ({
      item, unit_price: naira(kobo(unit_price)), availability_mode,
    })),
  }
}

export function saleField(field: string) {
  const path = field.replace(/^(body\.)?(SaleBatch\.)?(customer\.)?/, '')
  if (path === 'name' || path === 'phone' || path === 'email' || path === 'receipt' || path === 'amount') {
    return path
  }

  const match = /^items\.(\d+)\.(?:item\.)?(quantity|unit_price)$/.exec(path)
  if (match) {
    const index = Number(match[1])
    return match[2] === 'quantity'
      ? `lines.${index}.item.quantity` as const
      : `lines.${index}.unit_price` as const
  }
}
