import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import prisma from '@/lib/db'
import { getCart, saveCart } from '@/lib/cart'
import { computeOrderTotals } from '@/utils/order_utils'
import { CUSTOMER_COOKIE, DEFAULT_CUSTOMER_ID } from '@/lib/config'

export const dynamic = 'force-dynamic'

class StockError extends Error {}

export async function GET() {
  const store = await cookies()
  const customerId = Number(store.get(CUSTOMER_COOKIE)?.value || DEFAULT_CUSTOMER_ID)
  const orders = await prisma.order.findMany({
    where: { customerId },
    include: { items: true },
    orderBy: { createdAt: 'desc' },
  })
  return NextResponse.json(orders)
}

export async function POST(req: Request) {
  try {
    const body: any = await req.json()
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
      for (const line of lines) {
        const { count } = await tx.product.updateMany({
          where: { id: line.productId, stock: { gte: line.quantity } },
          data: { stock: { decrement: line.quantity } },
        })
        if (!count) throw new StockError('Yetersiz stok: ' + line.name)
      }
      const customer = await tx.customer.upsert({
        where: { email: body.email },
        create: { email: body.email, full_name: body.name },
        update: {},
      })
      return tx.order.create({
        data: {
          customerId: customer.id,
          ...computeOrderTotals(lines),
          items: {
            create: lines.map((l) => ({ productId: l.productId, quantity: l.quantity, unitPrice: l.price })),
          },
        },
      })
    })

    // TODO: müşteriye e-posta gönder
    await saveCart([])
    const store = await cookies()
    store.set(CUSTOMER_COOKIE, String(order.customerId), { path: '/' })

    return NextResponse.json({ id: order.id, total: order.total })
  } catch (err) {
    if (err instanceof StockError) return NextResponse.json({ error: err.message }, { status: 409 })
    console.error('order error', err)
    return NextResponse.json({ error: 'Sipariş oluşturulamadı' }, { status: 500 })
  }
}
