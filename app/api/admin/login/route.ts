import { NextResponse } from 'next/server'
import { login } from '@/lib/admin'

export async function POST(req: Request) {
  const body = await req.json().catch(() => null)
  if (!await login(body?.password)) {
    return NextResponse.json({ error: 'Yönetici girişi başarısız.' }, { status: 401 })
  }
  return NextResponse.json({ ok: true })
}
