import { AsyncLocalStorage } from 'node:async_hooks'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmdirSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, beforeAll, expect, it, vi } from 'vitest'
import { PrismaClient } from '@prisma/client'
import { POST as checkout } from '@/app/api/checkout/route'
import { POST as order, GET as orders } from '@/app/api/orders/route'
import { GET as search } from '@/app/api/search/route'
import { GET as cart } from '@/app/api/cart/route'
import { GET as adminProducts } from '@/app/api/admin/products/route'
import { POST as login } from '@/app/api/admin/login/route'
import { lowStock } from '@/lib/stock'
import { POST as cancel } from '@/app/api/orders/[id]/cancel/route'
import { CART_COOKIE, CUSTOMER_COOKIE } from '@/lib/config'
import type { CartLine } from '@/utils/cart_cookie'

const folder = mkdtempSync(join(tmpdir(), 'shop-'))
const file = join(folder, 'test.db')
const url = `file:${file.replaceAll('\\', '/')}`
const db = new PrismaClient({ datasourceUrl: url })
const sessions = new AsyncLocalStorage<Map<string, string>>()

vi.mock('@/lib/db', () => ({ get default() { return db } }))
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (key: string) => ({ value: sessions.getStore()!.get(key) }),
    set: (key: string, value: string) => sessions.getStore()!.set(key, value),
  }),
}))

function setup() {
  execFileSync(process.execPath, [process.env.npm_execpath!, 'run', 'setup'], {
    env: { ...process.env, DATABASE_URL: url },
  })
}

beforeAll(setup, 30000)
afterAll(async () => {
  await db.$disconnect()
  unlinkSync(file)
  rmdirSync(folder)
})

const request = (body: unknown) => new Request('http://localhost', { method: 'POST', body: JSON.stringify(body) })
const product = (stock: number) => db.product.create({ data: { name: 'Test', price: 250, stock } })
const stock = async (id: number) => (await db.product.findUniqueOrThrow({ where: { id } })).stock

async function submit(lines: CartLine[]) {
  const jar = new Map([[CART_COOKIE, JSON.stringify(lines)]])
  const response = await sessions.run(jar, () => order(request({ email: 'test@example.org', name: 'Test' })))
  return { jar, status: response.status, body: await response.json() }
}

function cancelOrder(id: number, jar: Map<string, string>) {
  return sessions.run(jar, () => cancel(request({}), { params: Promise.resolve({ id: String(id) }) }))
}

it('uses catalog prices, commits all items and clears only a successful cart', async () => {
  const a = await product(10)
  const b = await product(2)
  const quote = await checkout(request({ items: [{ id: a.id, qty: 4, price: 1 }] }))
  expect(await quote.json()).toEqual({ net: 1000, total: 1080 })
  const lines = [{ productId: a.id, quantity: 3 }, { productId: b.id, quantity: 1 }]
  const failed = await submit([lines[0], { productId: b.id, quantity: 3 }])
  expect(failed.status).toBe(409)
  expect(failed.body.error).toContain('Yetersiz stok')
  expect(JSON.parse(failed.jar.get(CART_COOKIE)!)).toHaveLength(2)
  expect([await stock(a.id), await stock(b.id)]).toEqual([10, 2])
  const inCart = { productId: { in: [a.id, b.id] } }
  expect(await db.order.count({ where: { items: { some: inCart } } })).toBe(0)
  expect(await db.orderItem.count({ where: inCart })).toBe(0)

  const { body, jar, status } = await submit(lines)
  expect(status).toBe(200)
  expect(jar.get(CART_COOKIE)).toBe('[]')
  expect(await db.order.findUnique({ where: { id: body.id } })).toMatchObject({
    subtotal: 1000, discount: 100, tax: 180, total: 1080,
  })
  expect(await db.orderItem.count({ where: { orderId: body.id } })).toBe(2)
  expect([await stock(a.id), await stock(b.id)]).toEqual([7, 1])
  expect((await cancelOrder(body.id, new Map([[CUSTOMER_COOKIE, '1']]))).ok).toBe(false)
  const responses = await Promise.all([cancelOrder(body.id, jar), cancelOrder(body.id, jar)])
  expect(responses.map((r) => r.status).sort()).toEqual([200, 409])
  expect((await cancelOrder(body.id, jar)).status).toBe(409)
  expect([await stock(a.id), await stock(b.id)]).toEqual([10, 2])
})

it.each([[1, 1, 0, 1], [5, 2, 1, 2]])('serializes concurrent carts with stock %i', async (initial, quantity, left, saved) => {
  for (let i = 0; i < 3; i++) {
    const { id: productId } = await product(initial)
    const lines = [{ productId, quantity }]
    const results = await Promise.all([submit(lines), submit(lines)])
    expect(results.map((r) => r.status).sort()).toEqual(saved === 1 ? [200, 409] : [200, 200])
    expect(await db.order.count({ where: { items: { some: { productId } } } })).toBe(saved)
    expect(await stock(productId)).toBe(left)
  }
})

it('rolls back a failed restock and refuses shipped orders', async () => {
  const a = await product(4)
  const b = await product(4)
  const { jar, body } = await submit([a, b].map(({ id }) => ({ productId: id, quantity: 1 })))
  const where = { id: body.id }
  await db.$executeRaw`CREATE TRIGGER fail_restock BEFORE UPDATE OF stock ON Product
    WHEN NEW.stock > OLD.stock AND OLD.id = (SELECT MAX(id) FROM Product)
    BEGIN SELECT RAISE(ABORT, 'test restock error'); END`
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    expect((await cancelOrder(body.id, jar)).status).toBe(500)
  } finally {
    log.mockRestore()
  }
  expect((await db.order.findUniqueOrThrow({ where })).status).toBe('PENDING')
  expect([await stock(a.id), await stock(b.id)]).toEqual([3, 3])
  await db.order.update({ where, data: { status: 'SHIPPED' } })
  expect((await cancelOrder(body.id, jar)).status).toBe(409)
  expect((await db.order.findUniqueOrThrow({ where })).status).toBe('SHIPPED')
  expect([await stock(a.id), await stock(b.id)]).toEqual([3, 3])
})

it('matches cart, quote and saved coupon after volume discount', async () => {
  const item = await product(5)
  const jar = new Map([[CART_COOKIE, JSON.stringify([{ productId: item.id, quantity: 4 }])]])
  const couponCode = 'hosgeldin10'
  const expected = { subtotal: 1000, discount: 190, couponDiscount: 90, couponCode: 'HOSGELDIN10', tax: 162, total: 972 }
  const preview = await sessions.run(jar, () => cart(new Request(`http://localhost/api/cart?couponCode=${couponCode}`)))
  expect((await preview.json()).totals).toEqual(expected)
  const priced = await checkout(request({ items: [{ id: item.id, qty: 4 }], couponCode }))
  expect((await priced.json()).total).toBe(972)
  const response = await sessions.run(jar, () => order(request({ name: 'Test', email: 'test@example.org', couponCode })))
  const { id } = await response.json()
  expect(await db.order.findUniqueOrThrow({ where: { id } })).toMatchObject(expected)
  const other = await submit([{ productId: item.id, quantity: 1 }])
  expect((await cancelOrder(id, other.jar)).status).toBe(404)
  const visible = await sessions.run(other.jar, orders)
  expect((await visible.json()).map((row: { id: number }) => row.id)).toEqual([other.body.id])
})

it('rejects invalid coupons without consuming stock or cart', async () => {
  const item = await product(5)
  await db.coupon.create({ data: { code: 'EXPIRED', percent: 5, expiresAt: new Date(0) } })
  const lines = JSON.stringify([{ productId: item.id, quantity: 1 }])
  const jar = new Map([[CART_COOKIE, lines]])
  for (const [couponCode, error] of [
    ['ESKI2023', 'Kupon kodu geçersiz.'],
    ['EXPIRED', 'Bu kuponun süresi dolmuş.'],
    ['YILBASI25', 'Bu kupon 500,00 ₺ ve üzeri siparişlerde geçerli.'],
  ]) {
    const result = await sessions.run(jar, () => order(request({ name: 'Test', email: 'a@example.org', couponCode })))
    expect(result.status).toBe(400)
    expect(await result.json()).toEqual({ error })
    expect(jar.get(CART_COOKIE)).toBe(lines)
  }
  expect(await stock(item.id)).toBe(5)
})

it('returns field errors and never confirms a failed order', async () => {
  const invalid = await order(request({ name: '  ', email: 'bad email@example.org' }))
  expect(invalid.status).toBe(400)
  expect((await invalid.json()).fields).toEqual({ name: expect.any(String), email: expect.any(String) })
  const item = await product(1)
  const lines = [{ productId: item.id, quantity: 2 }]
  expect((await submit(lines)).body.error).toContain(item.name)
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  await db.$executeRaw`CREATE TRIGGER fail_order BEFORE INSERT ON "Order"
    BEGIN SELECT RAISE(ABORT, 'test order error'); END`
  try {
    const result = await submit([{ productId: item.id, quantity: 1 }])
    expect(result.status).toBe(500)
    expect(result.body).toEqual({ error: 'Sipariş oluşturulamadı' })
    expect(JSON.parse(result.jar.get(CART_COOKIE)!)).toEqual([{ productId: item.id, quantity: 1 }])
    expect(await stock(item.id)).toBe(1)
  } finally {
    await db.$executeRaw`DROP TRIGGER fail_order`
    log.mockRestore()
  }
})

it('filters categories alone or with search text', async () => {
  async function names(params: string) {
    const result = await search(new Request(`http://localhost/api/search?${params}`))
    return (await result.json()).map((row: { name: string }) => row.name)
  }
  expect(await names('category=outdoor')).toEqual(['Termos 500ml', 'Kamp Sandalyesi'])
  expect(await names('category=outdoor&q=Termos')).toEqual(['Termos 500ml'])
  expect(await names('category=mutfak&q=Termos')).toEqual([])
  expect(await names('category=missing')).toEqual([])
  expect(await names('category=&q=Termos')).toEqual(['Termos 500ml'])
})

it('restricts inventory to admins and sorts low stock including five', async () => {
  expect(lowStock([5, 6, 0, 3].map(stock => ({ stock }))).map(p => p.stock)).toEqual([0, 3, 5])
  expect(lowStock([{ stock: 6 }])).toEqual([])
  const jar = new Map<string, string>()
  vi.stubEnv('ADMIN_PASSWORD', 'test-only')
  try {
    expect((await sessions.run(jar, adminProducts)).status).toBe(401)
    await sessions.run(jar, () => login(request({ password: 'test-only' })))
    expect((await sessions.run(jar, adminProducts)).status).toBe(200)
  } finally {
    vi.unstubAllEnvs()
  }
})

it('preserves every row across repeated setup', async () => {
  const item = await product(8)
  const result = await submit([{ productId: item.id, quantity: 2 }])
  expect(result.status).toBe(200)
  await db.coupon.create({ data: { code: 'TEST', percent: 5 } })
  const snapshot = () => db.$transaction([
    db.product.findMany({ orderBy: { id: 'asc' } }),
    db.customer.findMany({ orderBy: { id: 'asc' } }),
    db.order.findMany({ orderBy: { id: 'asc' } }),
    db.orderItem.findMany({ orderBy: { id: 'asc' } }),
    db.coupon.findMany({ orderBy: { id: 'asc' } }),
  ])
  const before = await snapshot()
  for (let i = 0; i < 2; i++) {
    setup()
    expect(await snapshot()).toEqual(before)
  }
}, 60000)
