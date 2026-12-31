import { daySeed, random } from '../../game/random'

// Keep the existing average and separate the adjacent field payout tiers.
export function coinRange(base: number, count = 1) {
  const spread = Math.min(base, Math.max(2, Math.round(base / 8)))
  return { min: (base - spread) * count, max: (base + spread) * count }
}

export function coinLabel(base: number, count = 1) {
  const { min, max } = coinRange(base, count)
  return min === max ? String(min) : `${min}–${max}`
}

// Played matches have a unique run ID. Use an independent stream so computing
// the receipt again cannot change the payout or affect the material roll.
export function rollCoins<T extends { coins: number }>(reward: T, source: string | (() => number)) {
  const { min, max } = coinRange(reward.coins)
  const size = max - min + 1
  const offset =
    typeof source === 'string'
      ? random({ seed: daySeed('coins:' + source) }, size)
      : Math.floor(source() * size)
  return { ...reward, coins: min + offset }
}
