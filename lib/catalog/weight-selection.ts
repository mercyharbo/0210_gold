export function validRangeWeight(value: string, maximum: number) {
  return /^\d+(?:\.\d{1,3})?$/.test(value) && Number(value) >= 1 && Number(value) <= maximum
}
