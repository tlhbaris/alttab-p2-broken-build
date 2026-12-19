import { NextResponse } from 'next/server'
import prisma from '@/lib/db'

export const dynamic = 'force-dynamic'

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url)
  const q = (searchParams.get('q') || '').trim()

  const category = searchParams.get('category') || undefined
  const rows = await prisma.product.findMany({
    where: {
      category,
      OR: q ? [{ name: { contains: q } }, { description: { contains: q } }] : undefined,
    },
    orderBy: q ? { name: 'asc' } : { id: 'asc' },
  })

  return NextResponse.json(rows)
}
