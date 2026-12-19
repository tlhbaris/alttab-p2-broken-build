import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { calculateTotal } from '@/lib/pricing'

export async function POST(req: Request) {
  const body: any = await req.json()
  const items: any[] = body.items || []

  const products = await prisma.product.findMany({ where: { id: { in: items.map((i) => Number(i.id)) } } })

  const lines = items.flatMap((i) => {
    const p = products.find((x) => x.id === Number(i.id))
    return p ? [{ unitPrice: p.price, qty: Number(i.qty) }] : []
  })
  const { net, grandTotal } = calculateTotal(lines)
  return NextResponse.json({ net, total: grandTotal })
}
