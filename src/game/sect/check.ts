// Only checked integral counts cross this boundary. Rates and fractional
// entitlements are carried separately; a damaged ledger is never reset.
export function natural(value: number, field: string, minimum = 0): number {
  if (!Number.isSafeInteger(value) || value < minimum) throw new Error(field + '：应为安全整数，至少 ' + minimum)
  return value
}
export function name(value: string): string {
  if (!value.trim()) throw new Error('缺少人、事或依据')
  return value
}
export function distinct(ids: readonly string[]): void {
  if (new Set(ids.map(name)).size !== ids.length) throw new Error('同一身份不可重复计算')
}
