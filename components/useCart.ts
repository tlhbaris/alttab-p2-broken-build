import { useEffect, useRef, useState } from 'react'
import type { OrderTotals } from '@/utils/order_utils'
import type { CartLine } from '@/utils/cart_cookie'

type Cart = {
  items: (CartLine & { product: { name: string; price: number } })[]
  totals: OrderTotals & { couponCode?: string }
  error?: string
}

export function useCart() {
  const [cart, setCart] = useState<Cart>()
  const [failed, setFailed] = useState(false)
  const [loading, setLoading] = useState(true)
  const latest = useRef(0)

  async function load(code = sessionStorage.getItem('couponCode') || '') {
    const request = ++latest.current
    setLoading(true)
    try {
      const res = await fetch('/api/cart?' + new URLSearchParams({ couponCode: code }), { cache: 'no-store' })
      if (!res.ok) throw new Error()
      const data: Cart = await res.json()
      if (request !== latest.current) return
      if (data.totals.couponCode) sessionStorage.setItem('couponCode', data.totals.couponCode)
      else sessionStorage.removeItem('couponCode')
      setCart(data)
      setFailed(false)
    } catch {
      if (request === latest.current) setFailed(true)
    } finally {
      if (request === latest.current) setLoading(false)
    }
  }

  useEffect(() => { load() }, [])
  return { cart, load, failed, loading }
}
