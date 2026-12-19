'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

export default function CancelOrder({ id }: { id: number }) {
  const router = useRouter()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function cancel() {
    setBusy(true)
    setError('')
    try {
      const response = await fetch(`/api/orders/${id}/cancel`, { method: 'POST' })
      if (!response.ok) {
        setError((await response.json()).error)
        setBusy(false)
      }
      router.refresh()
    } catch {
      setError('Sipariş durumu doğrulanamadı. Sayfayı yenileyin.')
      setBusy(false)
    }
  }

  return (
    <>
      <button disabled={busy} onClick={cancel}>Siparişi iptal et</button>
      {error && <p role="alert" className="alert err">{error}</p>}
    </>
  )
}
