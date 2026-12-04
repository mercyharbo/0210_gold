export function validRangeWeight(value: string, maximum: number) {
  return /^\d+$/.test(value) && Number.isInteger(Number(value)) && Number(value) >= 1 && Number(value) <= maximum
}
