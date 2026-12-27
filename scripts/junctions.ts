import { destinations } from '../src/game/planner'
import { network, rideFare } from '../src/game/rail'
import { eligibleExits } from '../src/game/setup'
import type { BoardMap, GameState } from '../src/game/types'

interface Forecast {
  gate: string
  cost: number
  platforms: { station: string; cost: number }[]
}
export interface Post {
  station: string
  goals: string[]
}

// Compile the public timetable once per city. Never use a participant's
// actual spawn, hidden track, die rolls, skill or future movement.
export function junctionTable(map: BoardMap, transfer: number) {
  const net = network(map)
  const pool = eligibleExits(map)
  const stations = new Set<string>()
  const routes = map.runnerStarts.map((from) => {
    const paths: Forecast[] = []
    for (const { to, trip } of destinations(map, from, null, pool, transfer)) {
      if (!trip) continue
      const platforms = []
      let spent = 0,
        index = 0
      for (const leg of trip.legs) {
        spent += leg.transfer
        for (let i = 1; i <= leg.steps; i++) {
          const station = trip.stops[++index]
          if (station === to || !net.hubs.has(station) || map.runnerStarts.includes(station)) continue
          platforms.push({ station, cost: spent + rideFare(net.services.get(leg.line), i) })
          stations.add(station)
        }
        spent += leg.ride
      }
      if (platforms.length) paths.push({ gate: to, cost: trip.cost, platforms })
    }
    return paths.sort((a, b) => a.cost - b.cost)
  })
  const commute = new Map<string, Record<string, number>>()
  function reach(home: string) {
    let row = commute.get(home)
    if (!row) {
      row = Object.fromEntries(
        destinations(map, home, null, [...stations], transfer).map(({ to, trip }) => [
          to,
          to === home ? 0 : (trip?.cost ?? Infinity),
        ]),
      )
      commute.set(home, row)
    }
    return row
  }
  return { routes, reach }
}

// Choose a pair of hunter and intermediate hub with the largest coverage
// of quick public routes. Weight by earliest affordable interception and
// rank. The second sentry bids only on routes the first does not cover.
export function assignJunctions(start: GameState, table: ReturnType<typeof junctionTable>, count: number) {
  const free = start.players
    .filter((p) => p.side === 'hunter')
    .map((p) => ({ id: p.id, cost: table.reach(p.station) }))
  let routes = table.routes.flatMap((list) =>
    list
      .filter((r) => start.exits.includes(r.gate))
      .slice(0, 3)
      .map((r, k) => ({ route: r, weight: 1 / (1 + k) })),
  )
  const posts = new Map<string, Post>()
  const { runnerDie, hunterDie } = start.settings
  while (posts.size < count && free.length && routes.length) {
    const votes = new Map<string, number[]>()
    for (const { route, weight } of routes)
      for (const { station, cost } of route.platforms) {
        if (start.exits.includes(station)) continue
        let counts = votes.get(station)
        if (!counts) votes.set(station, (counts = new Array(free.length).fill(0)))
        const runnerTime = (2 * cost) / (runnerDie + 1)
        free.forEach((unit, i) => {
          const delay = (2 * unit.cost[station]) / (hunterDie + 1) + 1 - runnerTime
          counts![i] += weight / (1 + Math.max(0, delay))
        })
      }
    let best = 0,
      winner = -1,
      site = ''
    for (const [station, counts] of votes)
      counts.forEach((points, i) => {
        if (points > best) {
          best = points
          winner = i
          site = station
        }
      })
    if (winner < 0) break
    const goals = new Set<string>()
    routes = routes.filter(({ route }) => {
      const hit = route.platforms.some((v) => v.station === site)
      if (hit) goals.add(route.gate)
      return !hit
    })
    posts.set(free.splice(winner, 1)[0].id, { station: site, goals: [...goals] })
  }
  return posts
}
