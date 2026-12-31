import { checkedPurchases } from './store'
import { attendanceDays } from './calendar'
import { creditsPerUnit, loot, checkedStock } from './materials'
import { checkedHeroes, lessonHeroes, baseUnit, tradeRoster, type Supplies } from './heroes'
import { checkedStory, stageById, type StoryReport } from './campaign'
import { boards } from '../../maps/catalog'
import { roles } from '../../game/roles'
import { checkedPassport, emptyPassport, type Passport } from '../passport'
import { read, save } from '../session'
import {
  addItems,
  milestoneItems,
  basic,
  byId,
  collection,
  starter,
  ownLook,
  unlockPortraits,
} from './collection'
import {
  newProfile,
  profileVersion,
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
type Previous = Omit<Profile, 'version' | 'heroes' | 'story'> & {
  version: 1 | 2 | 3
  heroes?: Profile['heroes']
  story?: Profile['story']
}
type V4Profile = Omit<Profile, 'version'> & { version: 4 }
const v4CreditsPerUnit = 10
export function creditMultiplier(version: number) {
  if (version === profileVersion) return 1
  return creditsPerUnit / (version === 4 ? v4CreditsPerUnit : 1)
}
interface Retired {
  passes: number
  pieces: number
  total: number
  pity: number
  rarePity: number
  equipped?: { star?: string }
}
function convertPrior(p: Profile, raw: Previous) {
  const old = raw.items as unknown as Retired
  const h = raw.heroes
  const ids = Object.keys(h?.units ?? {})
  // Detect the old untouched welcome pack. A played profile keeps every real unlock.
  if (
    !p.record.played &&
    !raw.xp &&
    !raw.wearCount &&
    !raw.story?.lesson &&
    !old?.total &&
    !h?.total &&
    !raw.day?.claimed?.length &&
    !raw.road?.length &&
    (!h ||
      (h.tickets === 10 &&
        ids.length === 13 &&
        ids.every((id) => h.units[id]?.level === 1 && !h.units[id]?.copies))) &&
    old?.passes === 10 &&
    !old.pieces &&
    raw.name === '夜行旅客' &&
    raw.items.owned?.length === 7
  ) {
    p.heroes = checkedHeroes(undefined)
    return false
  }
  const passes = valid(old?.passes) ? old.passes : 0
  p.heroes.coins = passes + (valid(old?.pieces) ? Math.ceil((old.pieces * 16) / 200) : 0)
  const misses = (h as unknown as { misses?: Record<string, number> })?.misses
  const progress = [misses?.runner, misses?.hunter].reduce<number>(
    (a, n) => a + (n && valid(n, 4) ? n : 0),
    0,
  )
  p.heroes.pity = Math.min(49, progress + (valid(old?.pity, 39) ? old.pity : 0))
  p.heroes.dry = Math.min(9, p.heroes.pity, (valid(old?.rarePity, 9) ? old.rarePity : 0) + progress)
  return true
}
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
    ...(r.firstPrize === true && r.earned === 7 && { firstPrize: true as const }),
    ...(r.hero && ['new', 'copy', 'recycled'].includes(r.hero) && { hero: r.hero }),
  }
}
function payouts(q?: Supplies) {
  if (q && [q.tickets, q.manuals, q.chips].every((n) => valid(n)))
    return loot({
      tickets: q.tickets,
      manuals: q.manuals,
      chips: q.chips,
      coins: valid(q.coins) ? q.coins : 0,
      stock: checkedStock(q.stock),
    })
}
// Each match has both a career summary and an optional itemized receipt.
// Revalue them together without changing the source profile or granting loot.
export function mapCredits(p: Profile, convert: (amount: number) => number): Profile {
  return {
    ...p,
    heroes: { ...p.heroes, coins: convert(p.heroes.coins) },
    matches: p.matches.map((m) => ({
      ...m,
      coins: convert(m.coins),
      payouts: m.payouts && { ...m.payouts, coins: convert(m.payouts.coins) },
    })),
  }
}

// These two skies were sold only in v4. Removing the ownership entries in
// the same snapshot as the refund makes reloads and future exports idempotent.
export function refundRetiredSkies(p: V4Profile): V4Profile {
  const items = p.items
  if (!Array.isArray(items?.owned)) return p
  const retired = ['halo', 'pillars'].filter((id) => items.owned.includes(id))
  if (!retired.length || !valid(p.heroes?.coins)) return p
  const coins = p.heroes.coins + 24 * v4CreditsPerUnit * retired.length
  if (!valid(coins)) return p
  return {
    ...p,
    heroes: { ...p.heroes, coins },
    items: {
      ...items,
      owned: items.owned.filter((id) => !retired.includes(id)),
      equipped: retired.includes(items.equipped?.scene)
        ? { ...items.equipped, scene: starter.scene }
        : items.equipped,
    },
  }
}

export function checkedProfile(
  raw: Profile | V4Profile | Previous | null,
  legacy: Passport,
  now: number,
): Profile {
  const old = book(legacy)
  if (!raw || ![1, 2, 3, 4, profileVersion].includes(raw.version)) return newProfile(now, old)
  if (raw.version === 4) raw = refundRetiredSkies(raw)
  let p = newProfile(now, raw.record ? book(raw.record) : old)
  const coins = (m: { coins: number }) =>
    raw.version >= 3 ? m.coins : (m as unknown as { passes: number }).passes
  if (raw.version !== 1) {
    p.heroes = checkedHeroes(raw.heroes)
    p.story = checkedStory(raw.story)
    // A completed lesson must always supply its specialist on older accounts.
    for (const id of lessonHeroes.slice(0, Math.floor(p.story.lesson / 2)))
      p.heroes.units[id] ??= baseUnit(id)
  }
  if (typeof raw.name === 'string' && validName(raw.name)) p.name = raw.name.trim()
  if (valid(raw.xp)) p.xp = raw.xp
  if (typeof raw.title === 'string' && titleUnlocked(p, raw.title)) p.title = raw.title
  if (valid(raw.wearCount)) p.wearCount = raw.wearCount
  p.stats = counters(raw.stats)
  p.day = period(raw.day, p.day)
  const purchases = checkedPurchases(raw.day?.purchases)
  if (purchases && p.day.key === raw.day.key) p.day.purchases = purchases
  if (raw.day?.trades && raw.day.key === p.day.key) {
    const today = tradeRoster(p.day.key)
    const trades = checkedList(raw.day.trades, (id) => today.includes(id) && !!p.heroes.units[id])
    if (trades.length) p.day.trades = trades
  }
  if (rightDate(raw.staminaFullAt)) p.staminaFullAt = raw.staminaFullAt
  p.signIns = attendanceDays(raw.signIns, p.day.key)
  if (p.day.claimed.includes('day-check')) {
    if (!p.signIns.includes(p.day.key)) p.signIns.push(p.day.key)
    p.day.claimed = p.day.claimed.filter((id) => id !== 'day-check')
  }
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
          [m.time, m.round, coins(m), m.xp, m.runners, m.escaped].every((n) => valid(n)),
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
        coins: coins(m),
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
  if ((raw.version === 1 || raw.version === 2) && !convertPrior(p, raw)) return p
  const multiplier = creditMultiplier(raw.version)
  if (multiplier !== 1) p = mapCredits(p, (n) => (valid(n * multiplier) ? n * multiplier : 0))
  const src = raw.items
  const next = p.items
  // A veteran may already have claimed the associated task before it awarded a cosmetic.
  if (!src) return { ...p, items: addItems(next, milestoneItems(p.road)) }
  next.owned = [...new Set([...basic, ...checkedList(src.owned, item), ...milestoneItems(p.road)])]
  for (const k of Object.keys(starter) as (keyof typeof starter)[]) {
    const id = src.equipped?.[k]
    next.equipped[k] = next.owned.includes(id) && byId[id].kind === k ? id : starter[k]
  }
  const prior = (src as unknown as Retired).equipped?.star
  const oldWardrobe = src.skins === undefined && src.showcase === undefined
  const display =
    oldWardrobe && prior && item(prior) && next.owned.includes(prior) ? byId[prior].role : src.showcase
  if (display && role(display) && p.heroes.units[display]) next.showcase = display
  for (const t of collection) {
    if (t.kind !== 'star' || !next.owned.includes(t.id) || !p.heroes.units[t.role]) continue
    if (oldWardrobe ? prior === t.id : src.skins?.[t.role] === t.id) next.skins[t.role] = t.id
  }
  const avatar = byId[next.equipped.avatar].role!
  const pin = (id: string, value: string) =>
    raw.version >= 3
      ? typeof value === 'string' && ownLook(next, id, value)
        ? value
        : ''
      : (next.skins[id] ?? '')
  next.avatarLook = pin(avatar, src.avatarLook)
  next.lobbyLook = pin(next.showcase, src.lobbyLook)
  p.items = unlockPortraits(next, Object.keys(p.heroes.units))
  return p
}
export const profileKey = 'station-v' + profileVersion
export function loadProfile(now: number) {
  return checkedProfile(
    read<Profile | null>(profileKey, null) ??
      read<V4Profile | null>('station-v4', null) ??
      read<Previous | null>('station-v3', null) ??
      read<Previous | null>('station-v2', null) ??
      read<Previous | null>('station-v1', null),
    read('passport', emptyPassport()),
    now,
  )
}
export function saveProfile(p: Profile) {
  return save(profileKey, p)
}
