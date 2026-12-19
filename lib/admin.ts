import { createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'

const cookie = 'adminSession'
const lifetime = 60 * 60 * 8

function signature(expires: string, password: string) {
  return createHmac('sha256', password).update(`admin:${expires}`).digest('hex')
}

export async function login(password: unknown) {
  const configured = process.env.ADMIN_PASSWORD
  if (!configured || password !== configured) return false
  const expires = String(Date.now() + lifetime * 1000)
  const store = await cookies()
  store.set(cookie, `${expires}.${signature(expires, configured)}`, {
    httpOnly: true, sameSite: 'strict', path: '/', maxAge: lifetime,
    secure: process.env.NODE_ENV === 'production',
  })
  return true
}

export async function requireAdmin() {
  const password = process.env.ADMIN_PASSWORD
  const token = (await cookies()).get(cookie)?.value
  const match = token?.match(/^(\d+)\.([a-f0-9]{64})$/)
  if (password && match && Number(match[1]) > Date.now() &&
    timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(match[1], password)))) return
  return NextResponse.json({ error: 'Yönetici girişi gerekli.' }, { status: 401 })
}
