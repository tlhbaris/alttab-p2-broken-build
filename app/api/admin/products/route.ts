import { NextResponse } from 'next/server'
import prisma from '@/lib/db'
import { requireAdmin } from '@/lib/admin'

export const dynamic = 'force-dynamic'

export async function GET() {
  const denied = await requireAdmin()
  if (denied) return denied
  const products = await prisma.product.findMany({ orderBy: { id: 'asc' } })
  return NextResponse.json(products)
}

export async function POST(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body: any = await req.json()
  const product = await prisma.product.create({
    data: {
      name: body.name,
      description: body.description || '',
      price: Number(body.price),
      stock: Number(body.stock || 0),
      category: body.category || 'genel',
    },
  })
  return NextResponse.json(product)
}

export async function PUT(req: Request) {
  const denied = await requireAdmin()
  if (denied) return denied
  const body: any = await req.json()
  const product = await prisma.product.update({
    where: { id: Number(body.id) },
    data: {
      name: body.name,
      price: body.price !== undefined ? Number(body.price) : undefined,
      category: body.category,
    },
  })
  return NextResponse.json(product)
}
