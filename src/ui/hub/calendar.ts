import { credits, disciplines, loot, type Material } from './materials'

const ms = 86400000
export function localDay(now: number) {
  const d = new Date(now)
  return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / ms)
}
// Align the last background check of the day with local midnight. Calendar days
// may be shorter or longer than 24 hours when the clock changes.
export function nextCheckDelay(now: number) {
  const midnight = new Date(now)
  midnight.setHours(24, 0, 0, 0)
  return Math.min(60_000, midnight.getTime() - now)
}

// Day numbers are already projected into the player's local civil calendar.
export function calendar(day: number) {
  const stamp = new Date(day * ms)
  const year = stamp.getUTCFullYear(),
    month = stamp.getUTCMonth() + 1,
    date = stamp.getUTCDate()
  const first = day - date + 1
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return { year, month, date, first, length, offset: (new Date(first * ms).getUTCDay() + 6) % 7 }
}
export function attendanceGifts(date: number) {
  const supply: Material = (disciplines[(Math.floor(date / 5) + 4) % 5] + '-2') as Material
  return loot({
    coins: credits(1),
    manuals: 2,
    chips: date % 7 === 0 ? 1 : 0,
    stock: date % 5 === 0 ? { [supply]: 1 } : {},
  })
}
export const attendanceXP = 20
export function attendanceDays(raw: unknown, day: number) {
  if (!Array.isArray(raw)) return []
  const { first } = calendar(day)
  return Array.from(
    new Set<number>(raw.filter((n) => Number.isSafeInteger(n) && n >= first && n <= day)),
  ).sort((a, b) => a - b)
}
