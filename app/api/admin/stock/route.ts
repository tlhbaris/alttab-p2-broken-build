import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { requireAdmin } from '@/lib/admin'

export async function POST(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body: any = await req.json()
  if (!Number.isSafeInteger(Number(body.stock)) || Number(body.stock) < 0 || body.stock === '') {
    return NextResponse.json({ error: 'Geçersiz stok adedi.' }, { status: 400 })
  }
  const product = await prisma.product.update({
    where: { id: Number(body.productId) },
    data: { stock: Number(body.stock) },
  })
  return NextResponse.json(product)
}
