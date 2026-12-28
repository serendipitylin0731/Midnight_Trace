import { checkedHeroes, type Supplies } from './heroes'
import { checkedStory, stageById, type StoryReport } from './campaign'
import { boards } from '../../maps/catalog'
import { roles } from '../../game/roles'
import { checkedPassport, emptyPassport, type Passport } from '../passport'
import { read, save } from '../session'
import {
  basic,
  byId,
  collection,
  featured,
  kinds,
  rarePity,
  starPity,
  firstPity,
  starter,
  type Kind,
} from './collection'
import {
  newProfile,
  zero,
  titleUnlocked,
  validName,
  metrics,
  type Profile,
  type Period,
  type Totals,
} from './progress'

const valid = (n: number, max = Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(n) && n >= 0 && n <= max
const rightDate = (v: number) => valid(v, 8640000000000000)
const installed = (id: string) => boards.some((e) => e.id === id)
function book(raw: Passport): Passport {
  const source = checkedPassport(raw)
  const { played, miles, roles, boards, wins, badges, latest, tickets, newTickets } = source
  return { played, miles, roles, boards, wins, badges, latest, tickets, newTickets }
}
const role = (id: string) => typeof id === 'string' && Object.hasOwn(roles, id)
const item = (id: string) => typeof id === 'string' && Object.hasOwn(byId, id)
function checkedList(raw: unknown, test: (key: string) => boolean): string[] {
  if (!Array.isArray(raw)) return []
  return [...new Set(raw.filter((id) => typeof id === 'string' && test(id)))]
}
function counters(src: Totals) {
  const stats = zero()
  if (!src) return stats
  for (const k of Object.keys(stats) as (keyof Totals)[]) {
    if (k === 'roles') stats.roles = checkedList(src.roles, role)
    else if (k === 'maps') stats.maps = checkedList(src.maps, installed)
    else if (valid(src[k])) stats[k] = src[k]
  }
  stats.mixed = Math.min(stats.mixed, stats.games)
  stats.wins = Math.min(stats.wins, stats.games - stats.mixed)
  stats.draws = Math.min(stats.draws, stats.games - stats.mixed - stats.wins)
  return stats
}
const tasks = (raw: unknown) => checkedList(raw, (key) => /^(day|week|road)-[a-z]+$/.test(key)).slice(0, 64)
function period(raw: Period, base: Period) {
  return raw && Number.isSafeInteger(raw.key) && Math.abs(raw.key) < 10000000
    ? { key: raw.key, claimed: tasks(raw.claimed), stats: counters(raw.stats) }
    : base
}
// Reconstruct only known fields. A missing artwork reference must not wipe
// earnings or break other features, including saves from before the lobby.
type Previous = Omit<Profile, 'version' | 'heroes' | 'story'> & { version: 1 }
function challenge(r?: StoryReport): StoryReport | undefined {
  if (
    !r ||
    !stageById(r.id) ||
    ![0, 1, 3, 5, 7].includes(r.earned) ||
    !valid(r.added, 7) ||
    r.added & ~r.earned
  )
    return
  return {
    id: r.id,
    earned: r.earned,
    added: r.added,
    hero: r.hero && ['new', 'copy', 'recycled'].includes(r.hero) ? r.hero : undefined,
  }
}
function payouts(q?: Supplies) {
  if (q && [q.tickets, q.manuals, q.chips].every((n) => valid(n)))
    return { tickets: q.tickets, manuals: q.manuals, chips: q.chips }
}
export function checkedProfile(raw: Profile | Previous | null, legacy: Passport, now: number): Profile {
  const old = book(legacy)
  if (!raw || (raw.version !== 1 && raw.version !== 2)) return newProfile(now, old)
  const p = newProfile(now, raw.record ? book(raw.record) : old)
  if (raw.version === 2) {
    p.heroes = checkedHeroes(raw.heroes)
    p.story = checkedStory(raw.story)
  }
  if (typeof raw.name === 'string' && validName(raw.name)) p.name = raw.name.trim()
  if (valid(raw.xp)) p.xp = raw.xp
  if (typeof raw.title === 'string' && titleUnlocked(p, raw.title)) p.title = raw.title
  if (valid(raw.wearCount)) p.wearCount = raw.wearCount
  p.stats = counters(raw.stats)
  p.day = period(raw.day, p.day)
  p.week = period(raw.week, p.week)
  p.road = tasks(raw.road)
  for (const [id, v] of Object.entries(raw.usage ?? {})) {
    if (
      role(id) &&
      v &&
      [v.games, v.wins, v.draws, v.stops].every((n) => valid(n)) &&
      v.wins + v.draws <= v.games
    )
      p.usage[id] = { games: v.games, wins: v.wins, draws: v.draws, stops: v.stops }
  }
  if (Array.isArray(raw.matches))
    p.matches = raw.matches
      .slice(0, 24)
      .filter(
        (m) =>
          m &&
          typeof m.id === 'string' &&
          installed(m.board) &&
          rightDate(m.at) &&
          ['runner', 'hunter', 'mixed'].includes(m.side) &&
          ['win', 'loss', 'draw', 'mixed'].includes(m.result) &&
          typeof m.grade === 'string' &&
          Array.isArray(m.actors) &&
          m.actors.length &&
          m.actors.every(role) &&
          [m.time, m.round, m.passes, m.xp, m.runners, m.escaped].every((n) => valid(n)),
      )
      .map((m) => ({
        challenge: challenge(m.challenge),
        payouts: payouts(m.payouts),
        id: m.id,
        at: m.at,
        board: m.board,
        round: m.round,
        time: m.time,
        side: m.side,
        result: m.result,
        actors: [...new Set(m.actors)],
        escaped: m.escaped,
        runners: m.runners,
        grade: m.grade,
        xp: m.xp,
        passes: m.passes,
        badges: checkedList(m.badges, (x) => p.record.badges.includes(x)),
        tickets: checkedList(m.tickets, (x) => p.record.tickets.includes(x)),
        actions:
          m.actions && [...metrics, 'escapes' as const].every((k) => valid(m.actions![k]))
            ? {
                stops: m.actions.stops,
                changes: m.actions.changes,
                cards: m.actions.cards,
                skills: m.actions.skills,
                finds: m.actions.finds,
                catches: m.actions.catches,
                escapes: m.actions.escapes,
                probes: m.actions.probes,
                locks: m.actions.locks,
              }
            : undefined,
      }))
  const src = raw.items,
    next = p.items
  if (!src) return p
  next.owned = [...new Set([...basic, ...checkedList(src.owned, item)])]
  for (const k of Object.keys(kinds) as Kind[]) {
    const id = src.equipped?.[k]
    next.equipped[k] = next.owned.includes(id) && byId[id].kind === k ? id : starter[k]
  }
  // Up to 3.3, one star slot doubled as the lobby portrait. Recover both
  // choices exactly once, then keep each specialist's outfit independent.
  const prior = byId[next.equipped.star]
  const oldWardrobe = src.skins === undefined && src.showcase === undefined
  const display = oldWardrobe ? prior.role : src.showcase
  if (display && role(display) && p.heroes.units[display]) next.showcase = display
  for (const t of collection) {
    if (t.kind !== 'star' || !t.role || !next.owned.includes(t.id) || !p.heroes.units[t.role]) continue
    if (oldWardrobe ? prior.id === t.id : src.skins?.[t.role] === t.id) next.skins[t.role] = t.id
  }
  if (featured.some((t) => t.id === src.wish)) next.wish = src.wish
  for (const k of ['pieces', 'passes', 'total'] as const) if (valid(src[k])) next[k] = src[k]
  if (valid(src.pity, starPity - 1) && src.pity <= next.total) {
    next.pity = src.pity === next.total ? Math.min(firstPity - 1, src.pity) : src.pity
  }
  if (valid(src.rarePity, rarePity - 1)) next.rarePity = Math.min(next.pity, src.rarePity)
  if (Array.isArray(src.journal))
    next.journal = src.journal
      .slice(0, 50)
      .filter(
        (r) =>
          r &&
          item(r.id) &&
          next.owned.includes(r.id) &&
          rightDate(r.at) &&
          valid(r.refunded) &&
          valid(r.number, next.total),
      )
      .map(({ id, refunded, number, at }) => ({ id, refunded, number, at }))
  return p
}
export const profileKey = 'station-v2'
export function loadProfile(now: number) {
  return checkedProfile(
    read<Profile | null>(profileKey, null) ?? read<Previous | null>('station-v1', null),
    read('passport', emptyPassport()),
    now,
  )
}
export function saveProfile(p: Profile) {
  return save(profileKey, p)
}
