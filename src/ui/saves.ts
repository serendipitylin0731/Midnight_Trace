import { allowedTeam } from '../teamSizes'
import { listenRoute, listenLimit, sweepKinds, type Footprint } from '../game/intel'
import { distance } from '../game/rail'
import type { Settings, BoardMap } from '../game/types'
import type { Session } from './session'
import { roles } from '../game/roles'
import { skillChoices } from '../game/abilities'
import { incidents } from '../game/operations'
import { devices } from '../game/devices'
import { cards } from '../game/cards'
import { stories } from '../game/stories'

// Team sizes, characters and equipment can be chosen at the table. All
// other rules are part of this version of the city, including in resumes.
export const cityRules = [
  'rounds',
  'runnerDie',
  'hunterDie',
  'chances',
  'refresh',
  'radius',
  'gates',
  'transfer',
  'contacts',
  'interval',
] as const satisfies readonly (keyof Settings)[]
// The offline edition can outlive the data snapshot that created a save.
// Reject references to missing stations, lines, characters or cards before
// they reach the renderer. Invalid settings affect only their own board.
const whole = (n: number, lo = 0, hi = 0xffffffff) => Number.isSafeInteger(n) && n >= lo && n <= hi
const stringList = (value: unknown): value is string[] =>
  Array.isArray(value) && value.every((v) => typeof v === 'string')
const isRecord = (x: unknown) => !!x && typeof x === 'object' && !Array.isArray(x)
export function validSettings(x: Settings, map: BoardMap) {
  if (!isRecord(x) || !allowedTeam(map, x.runners, x.hunters)) return false
  if (!cityRules.every((key) => x[key] === map.settings[key])) return false
  for (const team of ['runner', 'hunter'] as const) {
    const order = team === 'runner' ? x.runnerRoles : x.hunterRoles
    if (
      !stringList(order) ||
      order.length < (team === 'runner' ? 4 : 7) ||
      new Set(order).size !== order.length ||
      order.some((id) => roles[id]?.side !== team)
    )
      return false
  }
  return (
    !x.abilities || (isRecord(x.abilities) && Object.values(x.abilities).every((v) => typeof v === 'string'))
  )
}

export function validSave(match: Session, map: BoardMap) {
  const { s, humans, viewer, seed } = match
  if (!s || !whole(seed) || !whole(s.seed) || !validSettings(s.settings, map)) return false
  const { runners, hunters, rounds } = s.settings
  const station = (n: string) => typeof n === 'string' && Object.hasOwn(map.stations, n)
  const stations = (list: string[]) => stringList(list) && list.every(station)
  const line = (id: string | null, at?: string) =>
    id === null || map.lines.some((l) => l.id === id && (!at || l.stops.includes(at)))
  if (
    !stations(s.meetings) ||
    (s.settings.contacts === 0 ? s.meetings.length !== 0 : s.meetings.length < 2) ||
    new Set(s.meetings).size !== s.meetings.length ||
    (s.settings.contacts === 0 ? s.gap !== 0 : !whole(s.gap, 1, 14)) ||
    !Array.isArray(s.players) ||
    s.players.length !== runners + hunters ||
    !whole(s.round, 1, rounds) ||
    !whole(s.turn, 0, s.players.length - 1) ||
    !whole(s.points, 0, 12) ||
    !whole(s.die, 0, 8)
  )
    return false
  const ids = new Set<string>()
  const cast = new Set<string>()
  for (const [index, p] of s.players.entries()) {
    const side = index < runners ? 'runner' : 'hunter'
    const num = index < runners ? index + 1 : index - runners + 1
    if (
      !p ||
      p.side !== side ||
      p.id !== side + num ||
      typeof p.name !== 'string' ||
      roles[p.role]?.side !== side ||
      cast.has(p.role) ||
      !skillChoices(p.role).includes(p.ability) ||
      roles[p.partner]?.side !== side ||
      (p.bondUnlocked !== undefined && typeof p.bondUnlocked !== 'boolean') ||
      !stations(p.visits) ||
      p.visits.length > (p.side === 'runner' ? (s.settings.contacts ?? 1) : 0) ||
      p.visits.some((n) => !s.meetings.includes(n)) ||
      (p.visits.length === 2 && distance(map, p.visits[0], p.visits[1]) < s.gap) ||
      (p.filter !== undefined && (!['heat', 'audit'].includes(p.filter) || p.side !== 'hunter')) ||
      !station(p.station) ||
      !line(p.line, p.station) ||
      !isRecord(p.stats) ||
      (p.prepaid !== undefined &&
        (!Number.isInteger(p.prepaid) || !p.line || p.prepaid < 1 || p.prepaid > 12)) ||
      !stringList(p.hand) ||
      p.hand.length > 3 ||
      p.hand.some((id) => !Object.hasOwn(cards, id))
    )
      return false
    ids.add(p.id)
    cast.add(p.role)
  }
  if (
    !stringList(humans) ||
    !humans.every((id) => ids.has(id)) ||
    !ids.has(viewer) ||
    (humans.length && !humans.includes(viewer))
  )
    return false
  const active = s.players[s.turn].id
  const candidates = map.exits
  if (s.phase !== 'end' && humans.includes(active) && active !== viewer) return false
  if (
    !['roll', 'move', 'choice', 'end'].includes(s.phase) ||
    Boolean(s.winner) !== (s.phase === 'end') ||
    ![null, 'draw', 'runner', 'hunter'].includes(s.winner)
  )
    return false
  if (
    !isRecord(s.mods) ||
    !stringList(s.afters) ||
    !stringList(s.triggers) ||
    !isRecord(s.sites) ||
    !stations(s.chances) ||
    !stations(s.initialExits) ||
    !stations(s.exits) ||
    !stations(s.claimed?.hunter) ||
    !stations(s.claimed?.runner) ||
    !stations(s.ops?.checkpoints) ||
    !s.initialExits.every((n) => candidates.includes(n)) ||
    !s.exits.every((n) => candidates.includes(n))
  )
    return false
  for (const n of [s.ops.next, s.ops.now])
    if (n && (!Object.hasOwn(incidents, n.id) || (n.line && !line(n.line)))) return false
  const shift = s.ops.shift
  if (
    shift &&
    (!stations(shift.closing) ||
      !stations(shift.opening) ||
      !shift.closing.every((n) => s.exits.includes(n)) ||
      !shift.opening.every((n) => candidates.includes(n)))
  )
    return false
  if (
    !Array.isArray(s.logs) ||
    s.logs.some((l) => !l || typeof l.text !== 'string') ||
    !isRecord(s.sightings) ||
    !Object.values(s.sightings).every((t) => t && station(t.station) && line(t.line, t.station)) ||
    !Array.isArray(s.devices) ||
    s.devices.some((d) => !d || !station(d.station) || !Object.hasOwn(devices, d.kind))
  )
    return false
  const intel = s.intel
  function validWindow(a: Footprint) {
    const route = listenRoute(map, a)
    return !!route && a.radius <= listenLimit(route)
  }
  const area = (a: Footprint) =>
    a &&
    station(a.center) &&
    sweepKinds.includes(a.kind) &&
    whole(a.round, 1, s.round) &&
    whole(a.radius, 1, 300) &&
    (a.kind === 'line' ? validWindow(a) : a.line === undefined)
  const officer = (id: string) => ids.has(id) && id.startsWith('hunter')
  if (
    !isRecord(intel) ||
    'local' in intel ||
    (s.patrolSeed !== undefined && !whole(s.patrolSeed, 0, 0xffffffff)) ||
    (intel.checked !== undefined &&
      (!isRecord(intel.checked) ||
        !stations(intel.checked.stops) ||
        !stations(intel.checked.arrests) ||
        intel.checked.arrests.some((n) => !intel.checked!.stops.includes(n)))) ||
    (intel.patrols !== undefined &&
      (!Array.isArray(intel.patrols) ||
        intel.patrols.length > 2 ||
        intel.patrols.some(
          (f) =>
            !f ||
            !whole(f.round, 1, s.round) ||
            !Array.isArray(f.circles) ||
            !whole(f.circles.length, 1, 100) ||
            f.circles.some(
              (c) => !area(c) || c.kind !== 'focus' || c.round !== f.round || !whole(c.count, 0, 100),
            ),
        ))) ||
    !whole(intel.energy, 0, 10) ||
    !whole(intel.noise, 0, 2) ||
    !whole(intel.next, 2, rounds + 2) ||
    !isRecord(intel.ready) ||
    !Object.entries(intel.ready).every(([id, r]) => officer(id) && whole(r, 1, rounds + 3)) ||
    !Array.isArray(intel.echoes) ||
    intel.echoes.some(
      (e) =>
        !e ||
        !['decoy', 'ghost', 'double', 'handoff'].includes(e.kind) ||
        !station(e.station) ||
        !stations(e.path) ||
        !whole(e.through, s.round, rounds + 3),
    ) ||
    !Array.isArray(intel.reports) ||
    intel.reports.some(
      (r) => !area(r) || !officer(r.hunterId) || !whole(r.cost, 3, 9) || !whole(r.count, 0, 100),
    ) ||
    (intel.intercepted !== undefined && !area(intel.intercepted))
  )
    return false
  if (s.usedCard !== null && !Object.hasOwn(cards, s.usedCard)) return false
  if (
    s.playedCards !== undefined &&
    (!Array.isArray(s.playedCards) ||
      !s.playedCards.every((id) => typeof id === 'string' && Object.hasOwn(cards, id)) ||
      s.playedCards.at(-1) !== s.usedCard)
  )
    return false
  if (s.phase === 'choice') {
    const p = s.pending
    if (!p || !humans.includes(active) || !Array.isArray(p.options) || p.options.length < 2) return false
    if (p.id !== 'market') {
      const original = stories.find((o) => o.id === p.id)
      if (!original) return false
      s.pending = original
    } else if (
      p.options.some(
        (o) =>
          !o?.effect ||
          typeof o.label !== 'string' ||
          (o.effect.card && !Object.hasOwn(cards, o.effect.card)),
      )
    )
      return false
  } else if (s.pending) return false
  return true
}
