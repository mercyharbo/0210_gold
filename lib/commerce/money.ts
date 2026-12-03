// Display only. All monetary amounts and arithmetic belong to FastAPI.
export function formatServerMoney(value: string | number | null | undefined) {
  if (value === null || value === undefined || !/^\d+(\.\d{1,2})?$/.test(String(value))) {
    return 'Price unavailable'
  }
  const [integer, fraction = ''] = String(value).split('.')
  const whole = new Intl.NumberFormat('en-NG').format(BigInt(integer))

  return `₦${whole}.${fraction.padEnd(2, '0')}`
}
