'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { formatTL } from '@/utils/money'

export default function ProductList() {
  const [products, setProducts] = useState<any[]>([])
  const [q, setQ] = useState('')
  const [categories, setCategories] = useState<string[]>([])
  const [filter, setFilter] = useState({ q: '', category: '' })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    setLoading(true)
    fetch('/api/search?' + new URLSearchParams(filter), { signal: controller.signal })
      .then((r) => r.json())
      .then((data: { category: string }[]) => {
        if (!filter.q && !filter.category) {
          setCategories([...new Set(data.map((p) => p.category))].sort((a, b) => a.localeCompare(b, 'tr')))
        }
        setProducts(data)
        setLoading(false)
      })
      .catch(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [filter])

  return (
    <div>
      <form className="row" onSubmit={(e) => { e.preventDefault(); setFilter({ ...filter, q }) }}>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ürün ara..." style={{ flex: 1 }} />
        <select aria-label="Kategori" value={filter.category} onChange={(e) => setFilter({ q, category: e.target.value })}>
          <option value="">Tümü</option>
          {categories.map((category) => <option key={category}>{category}</option>)}
        </select>
        <button type="submit" disabled={loading}>Ara</button>
      </form>
      {loading && <p className="muted">Yükleniyor...</p>}
      {!loading && products.length === 0 && <p>Sonuç bulunamadı.</p>}
      <div className="grid">
        {products.map((p) => (
          <div className="card" key={p.id}>
            <h3>
              <Link href={'/products/' + p.id}>{p.name}</Link>
            </h3>
            <div className="muted">{p.category}</div>
            <div className="price">{formatTL(p.price)}</div>
            <div className="muted">Stok: {p.stock}</div>
          </div>
        ))}
      </div>
    </div>
  )
}
