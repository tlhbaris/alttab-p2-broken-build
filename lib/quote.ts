import type { Prisma } from '@prisma/client'
import { computeOrderTotals, type OrderLine } from '@/utils/order_utils'
import { formatTL } from '@/utils/money'

export class CouponError extends Error {}

export async function quote(db: Prisma.TransactionClient, lines: OrderLine[], code?: unknown) {
  if (code == null || code === '') return { ...computeOrderTotals(lines), couponCode: null }
  const coupon = typeof code === 'string'
    ? await db.coupon.findUnique({ where: { code: code.trim().toUpperCase() } })
    : null
  if (!coupon?.active || coupon.percent <= 0 || coupon.percent > 100) {
    throw new CouponError('Kupon kodu geçersiz.')
  }
  if (coupon.expiresAt && coupon.expiresAt <= new Date()) {
    throw new CouponError('Bu kuponun süresi dolmuş.')
  }
  const totals = computeOrderTotals(lines, coupon.percent)
  if (coupon.minTotal && totals.subtotal < coupon.minTotal) {
    const minimum = formatTL(coupon.minTotal).replace('₺', '').trim()
    throw new CouponError(`Bu kupon ${minimum} ₺ ve üzeri siparişlerde geçerli.`)
  }
  return { ...totals, couponCode: coupon.code }
}
