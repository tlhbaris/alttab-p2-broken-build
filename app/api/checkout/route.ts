import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { CouponError, quote } from '@/lib/quote'

export async function POST(req: Request) {
  const body: any = await req.json()
  const items: any[] = body.items || []

  const products = await prisma.product.findMany({ where: { id: { in: items.map((i) => Number(i.id)) } } })

  const lines = items.flatMap((i) => {
    const p = products.find((x) => x.id === Number(i.id))
    return p ? [{ price: p.price, quantity: Number(i.qty) }] : []
  })
  try {
    const { subtotal, total } = await quote(prisma, lines, body.couponCode)
    return NextResponse.json({ net: subtotal, total })
  } catch (err) {
    if (err instanceof CouponError) return NextResponse.json({ error: err.message }, { status: 400 })
    throw err
  }
}
