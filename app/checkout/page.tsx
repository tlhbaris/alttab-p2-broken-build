'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { formatTL } from '@/utils/money'
import { checkoutErrors } from '@/helpers/cartHelpers'
import { useCart } from '@/components/useCart'

export default function CheckoutPage() {
  const { cart, failed } = useCart()
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [orderId, setOrderId] = useState<number>()
  const [error, setError] = useState('')
  const [fields, setFields] = useState<{ name?: string; email?: string }>({})

  async function submit(e: FormEvent) {
    e.preventDefault()
    const errors = checkoutErrors(name, email)
    setFields(errors)
    setError('')
    if (errors.name || errors.email || sending) return
    setSending(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, couponCode: cart?.totals.couponCode }),
      })
      const data = await res.json()
      if (!res.ok || !Number.isSafeInteger(data.id) || data.id <= 0 || data.error) {
        setFields(data.fields || {})
        setError(data.error || 'Sipariş oluşturulamadı.')
        return
      }
      setOrderId(data.id)
      sessionStorage.removeItem('couponCode')
    } catch {
      setError('Sipariş durumu doğrulanamadı. Tekrar denemeden önce Siparişlerim sayfasını kontrol edin.')
    } finally {
      setSending(false)
    }
  }

  if (orderId) {
    return <div className="alert ok">Siparişiniz alındı! <Link href={`/orders/${orderId}`}>Sipariş #{orderId}</Link></div>
  }
  if (failed || cart?.error || cart?.items.length === 0) {
    return <p className="alert err" role="alert">{cart?.error || (failed ? 'Sepet yüklenemedi.' : 'Sepetiniz boş.')} <Link href="/cart">Sepete dön</Link></p>
  }
  if (!cart) return <p>Yükleniyor...</p>
  const { items, totals } = cart

  return (
    <div>
      <h1>Sipariş Oluştur</h1>
      {totals.couponCode && <p>{totals.couponCode} kuponu uygulandı.</p>}
      <p>
        {items.length} kalem ürün — Ödenecek tutar: <strong>{formatTL(totals.total)}</strong>
      </p>
      <form onSubmit={submit} className="card" style={{ display: 'grid', gap: 10, maxWidth: 400 }}>
        <label>
          Ad Soyad
          <br />
          <input aria-invalid={!!fields.name} value={name} onChange={(e) => setName(e.target.value)} style={{ width: '100%' }} />
          {fields.name && <span role="alert">{fields.name}</span>}
        </label>
        <label>
          E-posta
          <br />
          <input aria-invalid={!!fields.email} value={email} onChange={(e) => setEmail(e.target.value)} style={{ width: '100%' }} />
          {fields.email && <span role="alert">{fields.email}</span>}
        </label>
        {error && <div role="alert" className="alert err">{error} <Link href="/cart">Sepete dön</Link></div>}
        <button type="submit" disabled={sending}>
          {sending ? 'Gönderiliyor...' : 'Siparişi onayla'}
        </button>
      </form>
    </div>
  )
}
