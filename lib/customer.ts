import { createHash, randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'
import { CUSTOMER_COOKIE } from './config'

// An email address alone must not grant access to earlier guest orders.
export async function customerSession() {
  const store = await cookies()
  const token = store.get(CUSTOMER_COOKIE)?.value
  const match = token?.match(/^(\d+)\.([a-f0-9-]{36})$/)
  const secret = match?.[2] ?? randomUUID()
  const sessionHash = createHash('sha256').update(secret).digest('hex')
  return {
    sessionHash,
    owner: match ? { customerId: Number(match[1]), sessionHash } : null,
    save(customerId: number) {
      store.set(CUSTOMER_COOKIE, `${customerId}.${secret}`, {
        httpOnly: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30,
      })
    },
  }
}
