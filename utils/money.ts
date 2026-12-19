import { TAX_RATE } from '@/lib/config'

const fmt = new Intl.NumberFormat('tr-TR', { style: 'currency', currency: 'TRY' })

export function formatTL(amount: number): string {
  return fmt.format(amount || 0)
}

export function round2(n: number) {
  return Math.round(n * 100) / 100
}

export function toKurus(n: number) {
  return Math.round(n * 100)
}

export function fromKurus(k: number) {
  return k / 100
}

export const applyKdv = (n: number, rate = TAX_RATE) => fromKurus(toKurus(n) + Math.round(toKurus(n) * rate))
