import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { getCart, saveCart } from '@/lib/cart'
import { addToCart } from '@/utils/cart_cookie'
import { CouponError, quote } from '@/lib/quote'
import { calcCartTotal } from '@/helpers/cartHelpers'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const lines = await getCart()
  const products = await prisma.product.findMany({ where: { id: { in: lines.map((l) => l.productId) } } })
  const items = lines.flatMap((line) => {
    const product = products.find((p) => p.id === line.productId)
    return product ? [{ ...line, product }] : []
  })
  const code = new URL(req.url).searchParams.get('couponCode')
  if (code && items.length) {
    try {
      const totals = await quote(prisma, items.map(({ product, quantity }) => ({ price: product.price, quantity })), code)
      return NextResponse.json({ items, totals })
    } catch (err) {
      if (!(err instanceof CouponError)) throw err
      return NextResponse.json({ items, totals: calcCartTotal(items), error: err.message })
    }
  }
  return NextResponse.json({ items, totals: calcCartTotal(items) })
}

export async function POST(req: Request) {
  const body: any = await req.json()
  const productId = Number(body.productId)
  const quantity = Number(body.quantity || 1)
  const lines = await getCart()
  await saveCart(addToCart(lines, productId, quantity))
  return NextResponse.json({ ok: true })
}

export async function PATCH(req: Request) {
  const body: any = await req.json()
  let lines = await getCart()
  lines = lines
    .map((l) => (l.productId === Number(body.productId) ? { ...l, quantity: Number(body.quantity) } : l))
    .filter((l) => l.quantity > 0)
  await saveCart(lines)
  return NextResponse.json({ ok: true })
}

export async function DELETE(req: Request) {
  const { searchParams } = new URL(req.url)
  const productId = searchParams.get('productId')
  if (!productId) {
    await saveCart([])
  } else {
    const lines = await getCart()
    await saveCart(lines.filter((l) => l.productId !== Number(productId)))
  }
  return NextResponse.json({ ok: true })
}
