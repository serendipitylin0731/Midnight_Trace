import { credits, materialById, materials, type Material, type Supplies } from './materials'

// Keep the saved units unchanged. heroes.tickets holds recruitment tickets, record.tickets holds souvenirs.
export const currencies = { tickets: '零时车票', coins: '行程币' } as const
export type Currency = keyof typeof currencies
export const currencyUnit = (key: Currency) => (key === 'tickets' ? '张' : '枚') + currencies[key]
export type SupplyId = 'manuals' | 'chips' | Material
export type Purchases = Partial<Record<SupplyId, number>>
export type Order = { type: 'order'; id: SupplyId; quantity: number; day: number; previous: number }
export interface SupplyOffer {
  id: SupplyId
  name: string
  amount: number
  price: number
  limit: number
}
export const offers: SupplyOffer[] = [
  { id: 'manuals', name: '训练手册', amount: 3, price: credits(2), limit: 3 },
  { id: 'chips', name: '进阶芯片', amount: 1, price: credits(4), limit: 2 },
  ...materials
    .filter((m) => m.tier <= 2)
    .sort((a, b) => a.tier - b.tier)
    .map(({ id, tier }) => ({
      id,
      name: materialById[id].name,
      amount: tier === 1 ? 2 : 1,
      price: credits(tier === 1 ? 2 : 4),
      limit: tier === 1 ? 2 : 1,
    })),
]
export function checkedPurchases(raw?: Purchases) {
  const counts: Purchases = {}
  for (const offer of offers) {
    const n = raw?.[offer.id]
    if (n && Number.isSafeInteger(n) && n > 0) counts[offer.id] = Math.min(n, offer.limit)
  }
  return Object.keys(counts).length ? counts : undefined
}
export function stockOf(h: Supplies, id: SupplyId) {
  return id === 'manuals' || id === 'chips' ? h[id] : (h.stock[id] ?? 0)
}
// Order lines carry no prices or credits. A stale confirmation can't consume
// tomorrow's allowance, nor can a second click repeat the same order.
export function fillOrder(h: Supplies, counts: Purchases | undefined, order: Order) {
  const { id, quantity, previous } = order
  const offer = offers.find((o) => o.id === id)
  if (
    !offer ||
    (counts?.[id] ?? 0) !== previous ||
    !Number.isSafeInteger(quantity) ||
    quantity < 1 ||
    previous + quantity > offer.limit
  )
    return
  const amount = offer.amount * quantity
  const price = offer.price * quantity
  if (h.coins < price || !Number.isSafeInteger(stockOf(h, id) + amount)) return
  const goods: Partial<Supplies> =
    id === 'chips' || id === 'manuals' ? { [id]: amount } : { stock: { [id]: amount } }
  return { goods: { ...goods, coins: -price }, purchases: { ...counts, [id]: previous + quantity } }
}
