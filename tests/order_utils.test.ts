import { describe, it, expect } from 'vitest'
import { computeOrderTotals } from '@/utils/order_utils'
import { calcCartTotal } from '@/helpers/cartHelpers'

describe('computeOrderTotals', () => {
  it('ara toplamı ve KDV yi hesaplar', () => {
    const t = computeOrderTotals([
      { price: 100, quantity: 2 },
      { price: 50, quantity: 1 },
    ])
    expect(t.subtotal).toBe(250)
    expect(t.tax).toBe(50)
    expect(t.total).toBe(300)
  })

  it.each([
    [499.99, 0, 100, 599.99],
    [500, 0, 100, 600],
    [999.99, 0, 200, 1199.99],
    [1000, 100, 180, 1080],
    [1000.01, 100, 180, 1080.01],
    [1000.05, 100.01, 180.01, 1080.05],
    [1500, 150, 270, 1620],
  ])('%s TL için sepet ve sipariş tutarları', (subtotal, discount, tax, total) => {
    const expected = { subtotal, discount, tax, total }
    expect(computeOrderTotals([{ price: subtotal, quantity: 1 }])).toEqual(expected)
    expect(calcCartTotal([{ product: { price: subtotal }, quantity: 1 }])).toEqual(expected)
  })
})
