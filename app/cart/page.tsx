'use client'

import { useState } from 'react'
import Link from 'next/link'
import { formatTL } from '@/utils/money'
import { useCart } from '@/components/useCart'
import { TAX_RATE } from '@/lib/config'

export default function CartPage() {
  const { cart, load, failed, loading } = useCart()
  const [code, setCode] = useState('')

  async function updateQty(productId: number, quantity: number) {
    await fetch('/api/cart', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ productId, quantity }),
    })
    load()
  }

  async function remove(productId: number) {
    await fetch('/api/cart?productId=' + productId, { method: 'DELETE' })
    load()
  }

  if (failed) return <p role="alert">Sepet yüklenemedi. <button onClick={() => load()}>Tekrar dene</button></p>
  if (!cart) return <p className="muted">Yükleniyor...</p>
  const { items, totals } = cart
  if (items.length === 0)
    return (
      <div>
        <h1>Sepet</h1>
        <p>
          Sepetiniz boş. <Link href="/">Alışverişe başla</Link>
        </p>
      </div>
    )

  return (
    <div>
      <h1>Sepet</h1>
      <table>
        <thead>
          <tr>
            <th>Ürün</th>
            <th>Birim</th>
            <th>Adet</th>
            <th>Tutar</th>
            <th></th>
          </tr>
        </thead>
        <tbody>
          {items.map((i) => (
            <tr key={i.productId}>
              <td>{i.product.name}</td>
              <td>{formatTL(i.product.price)}</td>
              <td>
                <input
                  type="number"
                  min={0}
                  value={i.quantity}
                  onChange={(e) => updateQty(i.productId, Number(e.target.value))}
                  style={{ width: 70 }}
                />
              </td>
              <td>{formatTL(i.product.price * i.quantity)}</td>
              <td>
                <button className="secondary" onClick={() => remove(i.productId)}>
                  Sil
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="totals card">
        {totals.couponCode ? (
          <div>
            <span>{totals.couponCode} · {formatTL(totals.couponDiscount ?? 0)} indirim</span>
            <button className="secondary" disabled={loading} onClick={() => { setCode(''); load('') }}>Kaldır</button>
          </div>
        ) : (
          <form className="row" onSubmit={(e) => { e.preventDefault(); load(code.trim()) }}>
            <input aria-label="Kupon kodu" placeholder="Kupon kodu" value={code} onChange={(e) => setCode(e.target.value)} />
            <button disabled={loading || !code.trim()}>Uygula</button>
          </form>
        )}
        {cart.error && <p role="alert" className="alert err">{cart.error}</p>}
        <div>
          <span>Ara toplam</span>
          <span>{formatTL(totals.subtotal)}</span>
        </div>
        {totals.discount > 0 && (
          <div>
            <span>Toplam indirim</span>
            <span>-{formatTL(totals.discount)}</span>
          </div>
        )}
        <div>
          <span>KDV (%{TAX_RATE * 100})</span>
          <span>{formatTL(totals.tax)}</span>
        </div>
        <div className="grand">
          <span>Toplam</span>
          <span>{formatTL(totals.total)}</span>
        </div>
        {!loading && <Link href="/checkout">
          <button style={{ width: '100%', marginTop: 10 }}>Siparişi tamamla</button>
        </Link>}
      </div>
    </div>
  )
}
