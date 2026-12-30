import { coverage, scanBreakdown, type PatrolFrame, type Footprint } from './intel'
import { shuffled } from './random'
import type { BoardMap, GameState } from './types'

export function patrolRate(map: BoardMap) {
  return map.recon?.patrol ?? 0
}

interface Site {
  center: string
  x: number
  y: number
  radii: number[]
}
const sites = new WeakMap<BoardMap, Site[]>()

// A physical radius is a poor proxy for how many platforms a circle covers.
// In dense areas shrink the radius. In suburbs widen it. Avoid one-station
// fixes, including near termini. Shared geometry is independent of occupants.
function candidates(map: BoardMap) {
  let known = sites.get(map)
  if (known) return known
  const stops = Object.entries(map.stations)
  const size = Math.min(10, 5 + Math.floor(stops.length / 90))
  const minimum = Math.max(4, size - 3)
  const remote = new Map<Site, number>()
  known = stops.map(([center, [x, y]]) => {
    // We only need the nearest few stations. Avoid sorting a whole
    // metropolitan network for every possible center on the first turn.
    const d = new Float64Array(size + 3).fill(Infinity)
    for (const [, p] of stops) {
      const ds = (p[0] - x) ** 2 + (p[1] - y) ** 2
      let j = d.length - 1
      if (ds >= d[j]) continue
      while (j > 0 && d[j - 1] > ds) {
        d[j] = d[j - 1]
        j--
      }
      d[j] = ds
    }
    const radii: number[] = []
    for (let i = size; i >= minimum; i--) {
      if (i > stops.length) continue
      const r = Math.ceil(Math.sqrt(d[i - 1]))
      if (r > 155 || r === radii.at(-1) || d[size + 2] <= r * r) continue
      radii.push(r)
    }
    // Remote commuter stations can be more than 155 units from the
    // fourth nearest stop. Give them a sparse outer circle instead of a
    // permanent blind spot or a pinpoint report.
    const site = { center, x, y, radii }
    if (!radii.length && d[3] > 155 ** 2) {
      const r = Math.ceil(Math.sqrt(d[3]))
      if (r <= 300 && d[size + 2] > r * r) remote.set(site, r)
    }
    return site
  })
  for (const [outlier, radius] of remote) {
    if (
      known.some(
        (site) =>
          site.radii.length && (site.x - outlier.x) ** 2 + (site.y - outlier.y) ** 2 <= site.radii[0] ** 2,
      )
    )
      continue
    outlier.radii.push(radius)
  }
  sites.set(map, known)
  return known
}

// Freeze *all* locations before counting anything. The only history used
// for rotation is where a circle was placed, never how many returns it had.
export function patrolAreas(map: BoardMap, seed: number, round: number, previous?: PatrolFrame) {
  const rate = patrolRate(map)
  const result: Footprint[] = []
  if (!rate) return result
  const stream = { seed: (seed ^ Math.imul(round, 0x9e3779b1)) >>> 0 }
  const old = new Set(previous?.circles.flatMap((c) => coverage(map, c)))
  const picks = shuffled(stream, candidates(map))
  const target = Math.round(picks.length * rate)
  let covered = 0
  // Visit different parts of the map before filling the gaps between them.
  const byCell = new Set<number>()
  const order = picks
    .map((site) => {
      const cell = Math.floor(site.x / 160) * 10 + Math.floor(site.y / 150)
      const priority = Number(old.has(site.center)) * 2 + Number(byCell.has(cell))
      byCell.add(cell)
      return { site, priority }
    })
    .sort((a, b) => a.priority - b.priority)
  for (const {
    site: { x, y, radii, center },
  } of order) {
    const radius = radii.find((r) =>
      result.every((c) => {
        const [a, b] = map.stations[c.center]
        return (a - x) ** 2 + (b - y) ** 2 > (r + c.radius) ** 2
      }),
    )
    if (!radius) continue
    const circle: Footprint = { center, radius, round, kind: 'focus' }
    result.push(circle)
    covered += coverage(map, circle).length
    if (covered >= target) break
  }
  return result
}

export function currentPatrol(s: GameState) {
  const latest = s.intel.patrols?.at(-1)
  return latest?.round === s.round ? latest : undefined
}

// Once after all runners have acted. Keep independent from paid probes,
// filters, intercept cards, cooldowns, statistics and mission rewards.
export function openPatrol(s: GameState) {
  if (s.winner || s.turn !== s.settings.runners || !patrolRate(s.map) || currentPatrol(s)) return
  const past = s.intel.patrols ?? []
  const areas = patrolAreas(s.map, s.patrolSeed ?? 0, s.round, past.at(-1))
  if (!areas.length) return
  const circles = areas.map((area) => {
    const { visible, decoys } = scanBreakdown(s, area)
    return {
      center: area.center,
      radius: area.radius,
      round: s.round,
      kind: 'focus' as const,
      count: visible + decoys,
    }
  })
  s.intel.patrols = [...past.slice(-1), { round: s.round, circles }]
}
