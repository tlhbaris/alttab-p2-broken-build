import { LOW_STOCK_THRESHOLD } from './config'

export function lowStock<T extends { stock: number }>(products: T[]) {
  return products.filter((p) => p.stock <= LOW_STOCK_THRESHOLD).sort((a, b) => a.stock - b.stock)
}
