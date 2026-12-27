// Mulberry32. All gameplay randomness passes through an explicit, serializable stream.
export function random(s: { seed: number }, limit: number) {
  let n = (s.seed = (s.seed + 0x6d2b79f5) >>> 0)
  n = Math.imul(n ^ (n >>> 15), n | 1)
  n ^= n + Math.imul(n ^ (n >>> 7), n | 61)
  return Math.floor((((n ^ (n >>> 14)) >>> 0) / 4294967296) * limit)
}
export function shuffled<T>(s: { seed: number }, entries: readonly T[]) {
  const a = entries.slice()
  for (let i = a.length - 1; i > 0; i--) {
    const j = random(s, i + 1)
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function daySeed(label: string) {
  let seed = 2166136261
  for (const ch of label) seed = Math.imul(seed ^ ch.charCodeAt(0), 16777619)
  return seed >>> 0
}
