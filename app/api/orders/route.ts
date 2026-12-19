import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { getCart, saveCart } from '@/lib/cart'
import { customerSession } from '@/lib/customer'
import { CouponError, quote } from '@/lib/quote'
import { checkoutErrors } from '@/helpers/cartHelpers'

export const dynamic = 'force-dynamic'

class StockError extends Error {}

export async function GET() {
  const { owner } = await customerSession()
  if (!owner) return NextResponse.json([])
  const orders = await prisma.order.findMany({
    where: owner,
    omit: { sessionHash: true },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(orders)
}

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => null)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    const email = typeof body?.email === 'string' ? body.email.trim() : ''
    const fields = checkoutErrors(name, email)
    if (fields.name || fields.email) {
      return NextResponse.json({ error: 'Bilgilerinizi kontrol edin.', fields }, { status: 400 })
    }
    const session = await customerSession()
    const cart = await getCart()

    if (!cart.length) {
      return NextResponse.json({ error: 'Sepetiniz boş' }, { status: 400 })
    }

    if (cart.some(({ quantity }) => !Number.isSafeInteger(quantity) || quantity <= 0)) {
      return NextResponse.json({ error: 'Geçersiz ürün adedi' }, { status: 400 })
    }

    const order = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({
        where: { id: { in: cart.map((c) => c.productId) } },
      })
      const lines = cart.map(({ productId, quantity }) => {
        const product = products.find((p) => p.id === productId)
        if (!product) throw new StockError('Ürün artık mevcut değil')
        return { productId, quantity, price: product.price, name: product.name }
      })
      const totals = await quote(tx, lines, body.couponCode)
      for (const line of lines) {
        const { count } = await tx.product.updateMany({
          where: { id: line.productId, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        })
        if (!count) throw new StockError('Yetersiz stok: ' + line.name)
      }
      const customer = await tx.customer.upsert({
        where: { email },
        create: { email, full_name: name },
        update: {},
      })
      return tx.order.create({
        data: {
          customerId: customer.id,
          sessionHash: session.sessionHash,
          ...totals,
          items: {
            create: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.price })),
          },
        },
      })
    })

    await saveCart([])
    session.save(order.customerId)

    return NextResponse.json({ id: order.id, total: order.total })
  } catch (err) {
    if (err instanceof CouponError) return NextResponse.json({ error: err.message }, { status: 400 })
    if (err instanceof StockError) return NextResponse.json({ error: err.message }, { status: 409 })
    console.error('order error', err)
    return NextResponse.json({ error: 'Sipariş oluşturulamadı' }, { status: 500 })
  }
}
