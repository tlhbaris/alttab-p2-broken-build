import { computeOrderTotals } from '@/utils/order_utils'

export function calcCartTotal(items: { product: { price: number }; quantity: number }[]) {
  return computeOrderTotals(items.map(({ product, quantity }) => ({ price: product.price, quantity })))
}

export function cartItemCount(items: any[]) {
  return items.reduce((acc, i) => acc + i.quantity, 0)
}

export function groupByCategory(products: any[]) {
  const out: Record<string, any[]> = {}
  for (const p of products) {
    if (!out[p.category]) out[p.category] = []
    out[p.category].push(p)
  }
  return out
}

export function formatOrderNo(id: number) {
  return 'SP-' + String(id).padStart(6, '0')
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[a-z]+$/i.test(email)
}

export function checkoutErrors(name: string, email: string) {
  return {
    name: name.trim() ? undefined : 'Ad soyad zorunludur.',
    email: isValidEmail(email.trim()) ? undefined : 'Geçerli bir e-posta adresi girin.',
  }
}
