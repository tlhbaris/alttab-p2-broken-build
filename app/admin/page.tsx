'use client'

import { useEffect, useState } from 'react'
import { lowStock } from '@/lib/stock'
import { formatTL } from '@/utils/money'

export default function AdminPage() {
  const [authed, setAuthed] = useState(false)
  const [pw, setPw] = useState('')
  const [products, setProducts] = useState<any[]>([])
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [drafts, setDrafts] = useState<Record<number, string>>({})
  const warnings = lowStock(products)

  useEffect(() => {
    load()
  }, [])

  async function load() {
    const res = await fetch('/api/admin/products', { cache: 'no-store' })
    if (!res.ok) return setAuthed(false)
    setProducts(await res.json())
    setAuthed(true)
  }

  async function login(e: React.FormEvent) {
    e.preventDefault()
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password: pw }),
    })
    setPw('')
    if (!res.ok) return setError('Yönetici girişi başarısız.')
    setError('')
    await load()
  }

  async function save(p: any, field: 'stock' | 'price') {
    const stock = field === 'stock'
    setError('')
    setMsg('')
    const res = await fetch(stock ? '/api/admin/stock' : '/api/admin/products', {
      method: stock ? 'POST' : 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(stock ? { productId: p.id, stock: drafts[p.id] ?? p.stock } : { id: p.id, price: p.price }),
    })
    if (res.status === 401) setAuthed(false)
    if (!res.ok) return setError('Güncelleme başarısız.')
    const saved = await res.json()
    setField(p.id, field, saved[field])
    setMsg(p.name + (stock ? ' stoğu güncellendi' : ' fiyatı güncellendi'))
  }

  function setField(id: number, field: string, value: any) {
    setProducts((list) => list.map((p) => (p.id === id ? { ...p, [field]: value } : p)))
  }

  if (!authed) {
    return (
      <form onSubmit={login} className="card" style={{ maxWidth: 320 }}>
        <h2>Yönetici girişi</h2>
        <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="Şifre" />{' '}
        <button type="submit">Giriş</button>
        {error && <p className="alert err">{error}</p>}
      </form>
    )
  }

  return (
    <div>
      <h1>Ürün / Stok Yönetimi</h1>
      {warnings.length > 0 && (
        <section className="alert low-stock" role="status">
          <strong>Düşük stok</strong>
          <ul>{warnings.map((p) => <li key={p.id}>{p.name}: {p.stock} adet</li>)}</ul>
        </section>
      )}
      {error && <div className="alert err">{error}</div>}
      {msg && <div className="alert ok">{msg}</div>}
      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Ürün</th>
            <th>Kategori</th>
            <th>Fiyat</th>
            <th>Stok</th>
          </tr>
        </thead>
        <tbody>
          {products.map((p) => (
            <tr key={p.id} className={warnings.includes(p) ? 'low-stock' : undefined}>
              <td>{p.id}</td>
              <td>{p.name}</td>
              <td>{p.category}</td>
              <td>
                <input
                  type="number"
                  step="0.01"
                  value={p.price}
                  onChange={(e) => setField(p.id, 'price', e.target.value)}
                  style={{ width: 100 }}
                />{' '}
                <button className="secondary" onClick={() => save(p, 'price')}>
                  Kaydet
                </button>
                <div className="muted">{formatTL(Number(p.price))}</div>
              </td>
              <td>
                <input
                  type="number"
                  min={0}
                  value={drafts[p.id] ?? p.stock}
                  onChange={(e) => setDrafts({ ...drafts, [p.id]: e.target.value })}
                  style={{ width: 80 }}
                />{' '}
                <button className="secondary" onClick={() => save(p, 'stock')}>
                  Kaydet
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
