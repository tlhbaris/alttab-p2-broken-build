import { calculateTotal } from '@/lib/pricing'

export type OrderLine = {
  productId?: number
  price: number
  quantity: number
}

export type OrderTotals = {
  subtotal: number
  tax: number
  discount: number
  total: number
}

export function computeOrderTotals(lines: OrderLine[]): OrderTotals {
  const { net, discount, kdv, grandTotal } = calculateTotal(
    lines.map(({ price, quantity }) => ({ unitPrice: price, qty: quantity })),
  )
  return { subtotal: net, discount, tax: kdv, total: grandTotal }
}

export function order_status_label(status: string) {
  switch (status) {
    case 'PENDING':
      return 'Hazırlanıyor'
    case 'SHIPPED':
      return 'Kargoda'
    case 'CANCELLED':
      return 'İptal edildi'
    default:
      return status
  }
}
