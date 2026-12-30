import { credits, disciplines, loot, type Material } from './materials'

const ms = 86400000
const offset = 8 * 3600000
export function beijingDay(now: number) {
  return Math.floor((now + offset) / ms)
}
export function beijingMidnight(day: number) {
  return day * ms - offset
}
export function beijingHour(now: number) {
  return Math.floor(((now + offset) % ms) / 3600000)
}
export function beijingTime(now: number, seconds = false) {
  return new Date((now % ms) + offset).toISOString().slice(11, seconds ? 19 : 16)
}

export function nextCheckDelay(now: number) {
  return Math.min(60_000, beijingMidnight(beijingDay(now) + 1) - now)
}

// Day numbers are already projected into the Beijing calendar.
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
