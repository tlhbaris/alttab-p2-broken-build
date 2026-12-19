import { NextResponse } from 'next/server'
import { customerSession } from '@/lib/customer'
import prisma from '@/lib/db'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const { owner } = await customerSession()
  if (!owner) return NextResponse.json({ error: 'Müşteri bilgisi gerekli' }, { status: 401 })
  if (!Number.isSafeInteger(Number(id))) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
  const where = { id: Number(id), ...owner }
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
      return tx.order.findUniqueOrThrow({ where, omit: { sessionHash: true } })
    })
    if (!order) {
      const existing = await prisma.order.findUnique({ where, select: { status: true } })
      if (!existing) return NextResponse.json({ error: 'Sipariş bulunamadı.' }, { status: 404 })
      const error = existing.status === 'CANCELLED' ? 'Sipariş zaten iptal edilmiş.' : 'Yalnızca hazırlanıyor durumundaki siparişler iptal edilebilir.'
      return NextResponse.json({ error }, { status: 409 })
    }
    return NextResponse.json(order)
  } catch (err) {
    console.error('cancel error', err)
    return NextResponse.json({ error: 'Sipariş iptal edilemedi' }, { status: 500 })
  }
}
