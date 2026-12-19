/**
 * Pricing
 *
 * Sepet ve sipariş tutarları bu modül üzerinden hesaplanır.
 * Kupon desteği için applyCoupon hazır.
 */
import { DISCOUNT_RATE, DISCOUNT_THRESHOLD, TAX_RATE } from './config'
import { fromKurus, toKurus } from '@/utils/money'

export interface PriceLine {
  unitPrice: number
  qty: number
}

export interface PriceResult {
  net: number
  discount: number
  couponDiscount: number
  kdv: number
  grandTotal: number
}

export function calculateTotal(lines: PriceLine[], couponPercent = 0): PriceResult {
  const net = lines.reduce((sum, l) => sum + toKurus(l.unitPrice) * l.qty, 0)
  const volume = net >= toKurus(DISCOUNT_THRESHOLD) ? Math.round(net * DISCOUNT_RATE) : 0
  const couponDiscount = Math.round(applyCoupon(net - volume, couponPercent))
  const discount = volume + couponDiscount
  const kdv = Math.round((net - discount) * TAX_RATE)

  return {
    net: fromKurus(net),
    discount: fromKurus(discount),
    couponDiscount: fromKurus(couponDiscount),
    kdv: fromKurus(kdv),
    grandTotal: fromKurus(net - discount + kdv),
  }
}

export function applyCoupon(amount: number, percent: number) {
  if (percent <= 0 || percent > 100) return 0
  return (amount * percent) / 100
}
