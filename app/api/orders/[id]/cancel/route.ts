import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { CUSTOMER_COOKIE } from '@/lib/config'
import prisma from '@/lib/db'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const customerId = Number((await cookies()).get(CUSTOMER_COOKIE)?.value)
  if (!customerId) return NextResponse.json({ error: 'Müşteri bilgisi gerekli' }, { status: 401 })
  const where = { id: Number(id), customerId }
  try {
    const order = await prisma.$transaction(async (tx) => {
      const { count } = await tx.order.updateMany({
        where: { ...where, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      })
      if (!count) return null
      const items = await tx.orderItem.findMany({ where: { orderId: where.id } })
      for (const item of items) {
        await tx.product.update({
          where: { id: item.productId },
          data: { stock: { increment: item.quantity } },
        })
      }
      return tx.order.findUniqueOrThrow({ where })
    })
    if (!order) {
      return NextResponse.json({ error: 'Yalnızca hazırlanan kendi siparişinizi iptal edebilirsiniz.' }, { status: 409 })
    }
    return NextResponse.json(order)
  } catch (err) {
    console.error('cancel error', err)
    return NextResponse.json({ error: 'Sipariş iptal edilemedi' }, { status: 500 })
  }
}
