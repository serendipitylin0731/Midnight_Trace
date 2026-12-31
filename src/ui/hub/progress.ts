import {
  handleHero,
  grantHero,
  supply,
  todayChips,
  newHeroes,
  tradeRoster,
  trained,
  type Heroes,
  type HeroAction,
  type Supplies,
} from './heroes'
import {
  initialStory,
  canDeploy,
  stageById,
  stageCost,
  staminaAt,
  staminaCap,
  staminaInterval,
  unlocked,
  prizeFor,
  settleStage,
  trainingPrize,
  lessonRecruit,
  tutorialParts,
  passed,
  type Story,
  type StoryReport,
} from './campaign'
import { attendanceDays, attendanceGifts, attendanceXP, beijingDay, calendar } from './calendar'
import { score } from '../../game/score'
import type { Player, Side } from '../../game/types'
import type { Passport } from '../passport'
import { emptyPassport, stamp } from '../passport'
import type { Session } from '../session'
import { fillOrder, type Purchases, type Order } from './store'
import { fieldPayout, mapDrops } from './drops'
import { rollCoins } from './coinRewards'
import { craft, components, credits, loot, type Material } from './materials'
import {
  type Inventory,
  initialItems,
  randomUnit,
  addItems,
  milestoneItems,
  milestoneLoot,
  wearItem,
  ownLook,
  unlockPortraits,
  storePrice,
  storeCurrency,
  byId,
  originalOutfit,
} from './collection'

// A finished match is the only source of tactical stats. The lobby never gets a
// history of hidden moves, pending choices or information about the other team.
export const zero = () => ({
  openGames: 0,
  games: 0,
  runner: 0,
  hunter: 0,
  wins: 0,
  draws: 0,
  mixed: 0,
  stops: 0,
  changes: 0,
  cards: 0,
  skills: 0,
  finds: 0,
  catches: 0,
  escapes: 0,
  probes: 0,
  locks: 0,
  days: 0,
  maps: [] as string[],
  roles: [] as string[],
})
export type Totals = ReturnType<typeof zero>
export type Group = 'day' | 'week' | 'road'
export interface Period {
  key: number
  stats: Totals
  claimed: string[]
}
export const metrics = ['stops', 'changes', 'cards', 'skills', 'finds', 'catches', 'probes', 'locks'] as const
export type Actions = Player['stats'] & { escapes: number }
export interface Entry {
  challenge?: StoryReport
  payouts?: Supplies
  id: string
  at: number
  board: string
  round: number
  time: number
  side: Side | 'mixed'
  result: 'win' | 'loss' | 'draw' | 'mixed'
  actors: string[]
  escaped: number
  runners: number
  grade: string
  xp: number
  coins: number
  actions?: Actions
  badges?: string[]
  tickets?: string[]
}
export type Usage = { games: number; wins: number; draws: number; stops: number }
export const profileVersion = 5
export interface Profile {
  version: typeof profileVersion
  heroes: Heroes
  story: Story
  name: string
  title: string
  xp: number
  record: Passport
  items: Inventory
  stats: Totals
  signIns: number[]
  staminaFullAt: number
  day: Period & { purchases?: Purchases; trades?: string[] }
  week: Period
  road: string[]
  wearCount: number
  usage: Record<string, Usage>
  matches: Entry[]
}

export const levelTitles = [
  '城市新人',
  '站台常客',
  '线路向导',
  '追风行者',
  '枢纽专家',
  '夜行王牌',
  '轨道传奇',
]
export const levelOf = (xp: number) => {
  const level = 1 + Math.floor(xp / 200)
  return {
    level,
    current: xp % 200,
    need: 200,
    title: levelTitles[Math.min(levelTitles.length - 1, Math.floor((level - 1) / 5))],
  }
}
export function titleUnlocked(p: Profile, title: string) {
  const rank = levelTitles.indexOf(title)
  return title === '' || p.record.badges.includes(title) || (rank >= 0 && levelOf(p.xp).level >= rank * 5 + 1)
}
export function validName(name: string) {
  const clean = name.trim()
  return !!clean && Array.from(clean).length <= 12 && !/[\p{Cc}\p{Cf}]/u.test(clean)
}
// Calendar ordinals instead of elapsed 24-hour windows. Weeks start Monday.
export function periodKeys(now: number) {
  const day = beijingDay(now)
  return { day, week: day - ((((day + 3) % 7) + 7) % 7) }
}
export function period(key: number): Period {
  return { key, stats: { ...zero(), days: 1 }, claimed: [] }
}
export function newProfile(now: number, record = emptyPassport()): Profile {
  const { day, week } = periodKeys(now)
  return {
    version: profileVersion,
    heroes: newHeroes(record.roles),
    story: initialStory(),
    name: '夜行旅客',
    title: '',
    xp: record.played * 100 + record.tickets.length * 50,
    record,
    items: unlockPortraits(initialItems(), record.roles),
    signIns: [],
    staminaFullAt: 0,
    day: period(day),
    week: period(week),
    road: [],
    wearCount: 0,
    stats: zero(),
    matches: [],
    usage: {},
  }
}
export interface Quest {
  id: string
  name: string
  text: string
  value: number
  goal: number
  rewardUnits: number
  cosmetic?: string
  xp: number
  claimed: boolean
  action: 'play' | 'draw' | 'closet' | 'jobs' | 'career' | 'hunter' | 'runner' | 'heroes' | 'story'
}
export function quests(p: Profile, group: Group): Quest[] {
  const t = group === 'road' ? p.stats : p[group].stats
  const claimed = group === 'road' ? p.road : p[group].claimed
  const list: Quest[] = []
  function task(
    id: string,
    name: string,
    text: string,
    value: number,
    goal: number,
    rewardUnits: number,
    xp: number,
    action: Quest['action'] = 'play',
  ) {
    list.push({
      id: group + '-' + id,
      name,
      text,
      value,
      goal,
      rewardUnits,
      cosmetic: milestoneLoot[group + '-' + id],
      xp,
      action,
      claimed: claimed.includes(group + '-' + id),
    })
  }
  if (group === 'day') {
    task('game', '准点发车', '完成 1 局真人参与的对局', t.games, 1, 1, 40)
    const rotating = [
      ['stops', '沿线巡游', '累计前进 15 站', t.stops, 15],
      ['cards', '随身行囊', '累计使用 2 张道具卡', t.cards, 2],
      ['skills', '各显身手', '累计施放 2 次主动技能', t.skills, 2],
      ['changes', '下一站见', '累计换乘 2 次', t.changes, 2],
      ['finds', '沿途奇遇', '累计触发 1 次机会站', t.finds, 1],
    ] as const
    for (const offset of [0, 2]) {
      const [id, name, text, current, goal] = rotating[(Math.abs(p.day.key) + offset) % rotating.length]
      task(id, name, text, current, goal, 1, 30)
    }
    const done = list.filter((q) => q.value >= q.goal).length
    task('bonus', '今日全勤', '完成其余 3 项每日任务', done, 3, 2, 50)
  } else if (group === 'week') {
    task('days', '归站常客', '一周内到达大厅 3 天', t.days, 3, 2, 60)
    task('maps', '跨城旅行', '在 3 座不同城市完成对局', t.maps.length, 3, 3, 100)
    task(
      'switch',
      '双面身份',
      '以夜渡盟和巡轨署各完成至少 1 局',
      Number(!!t.runner) + Number(!!t.hunter),
      2,
      2,
      80,
      t.runner ? 'hunter' : 'runner',
    )
    task('roles', '并肩行动', '操作 4 名不同特员完成对局', t.roles.length, 4, 2, 80)
    task('stops', '百站远征', '累计前进 100 站', t.stops, 100, 3, 120)
    task('win', '旗开得胜', '在单阵营对局中获胜 2 次', t.wins, 2, 3, 100)
  } else {
    task('draw', '应召而来', '完成 1 次特员招募', p.heroes.total, 1, 1, 30, 'draw')
    task('wear', '换装出发', '更换 1 次特员皮肤或其他外观', p.wearCount, 1, 1, 30, 'closet')
    task('promote', '新星上场', '为特员升 1 次级', trained(p.heroes), 1, 1, 50, 'heroes')
    task('academy', '末班车学员', '完成主线第零章', p.story.lesson, tutorialParts, 2, 60, 'story')
    task('trip', '踏上旅途', '通关 3 个主线关卡', passed(p.story), 3, 3, 90, 'story')
    task(
      'master',
      '王牌乘客',
      '将任一特员升至 5 级',
      Math.max(0, ...Object.values(p.heroes.units).map((u) => u?.level ?? 0)),
      5,
      5,
      200,
      'heroes',
    )
    task('start', '初次进站', '完成你的第一局', p.record.played, 1, 2, 50)
    task('escape', '赶上末班车', '亲自撤离 1 次', t.escapes, 1, 2, 80, 'runner')
    task('caught', '包围成功', '亲自抓获 1 名夜渡盟特员', t.catches, 1, 2, 80, 'hunter')
    task('lock', '有效情报', '亲自扫描并获得信号 1 次', t.locks, 1, 2, 80, 'hunter')
    task('job', '收集车票', '收集 1 张城市委托纪念票', p.record.tickets.length, 1, 2, 80, 'jobs')
    task('journey', '沿途足迹', '完成 5 座城市的对局', p.record.boards.length, 5, 4, 100)
    task('court', '常换常新', '亲自操作 10 名不同特员', p.record.roles.length, 10, 5, 150)
    task('career', '荣誉乘客', '解锁 10 枚护照荣誉', p.record.badges.length, 10, 5, 150, 'career')
    task('album', '城市剪影', '收集 10 张不同的城市委托纪念票', p.record.tickets.length, 10, 5, 200, 'jobs')
    task('cities', '通行全网', '走遍全部 21 座城市', p.record.boards.length, 21, 10, 300)
    task('all', '全员报到', '亲自操作全部 50 名特员', p.record.roles.length, 50, 10, 300)
    task('jobs', '委托大师', '集齐全部 42 张委托纪念票', p.record.tickets.length, 42, 10, 300, 'jobs')
  }
  return list
}
export const groups: Group[] = ['day', 'week', 'road']
export const ready = (q: Quest) => !q.claimed && q.value >= q.goal
export const unclaimed = (p: Profile) => groups.flatMap((g) => quests(p, g).filter(ready))
export function taskSupplies(q: Quest): Supplies {
  const tickets =
    q.id === 'day-bonus' || ['week-maps', 'week-win', 'week-stops'].includes(q.id)
      ? 1
      : q.id.startsWith('road-') && q.rewardUnits >= 3
        ? Math.ceil(q.rewardUnits / 4)
        : 0
  return loot({
    coins: credits(q.rewardUnits),
    tickets,
    manuals: q.rewardUnits + Number(!q.id.startsWith('day-')),
  })
}
function claim(p: Profile, g: Group, id?: string) {
  const list = quests(p, g).filter((q) => (id === undefined || q.id === id) && ready(q))
  if (!list.length) return p
  const xp = list.reduce((v, q) => v + q.xp, 0)
  const ids = list.map((q) => q.id)
  const heroes = list.reduce((h, q) => supply(h, taskSupplies(q)), p.heroes)
  const result = { ...p, heroes, xp: p.xp + xp }
  if (g === 'road') {
    result.road = [...p.road, ...ids]
    result.items = addItems(p.items, milestoneItems(ids))
  } else result[g] = { ...p[g], claimed: [...p[g].claimed, ...ids] }
  return result
}
// Earlier builds used the browser's date. Only a trusted clock may correct
// a future period. Carry its spending and claims over without a second payout.
export function alignServerDay(p: Profile, now: number): Profile {
  const { day, week } = periodKeys(now)
  if (p.day.key <= day) return p
  const { trades, ...daily } = p.day
  const roster = tradeRoster(day)
  const kept = trades?.filter((id) => roster.includes(id))
  const signIns = attendanceDays(p.signIns, day)
  if (p.signIns.includes(p.day.key) && !signIns.includes(day)) signIns.push(day)
  return {
    ...p,
    // A wrong clock must never leave stamina frozen for more than a full refill.
    staminaFullAt: Math.min(p.staminaFullAt, now + staminaCap * staminaInterval),
    day: { ...daily, key: day, ...(kept?.length ? { trades: kept } : {}) },
    week: { ...p.week, key: week },
    signIns,
  }
}
export function refresh(p: Profile, now: number): Profile {
  const { day, week } = periodKeys(now)
  // No backdating or loss of finished tasks if the player misses the reset.
  if (day <= p.day.key) return p
  let next = { ...claim(p, 'day'), signIns: attendanceDays(p.signIns, day) }
  if (week > p.week.key) {
    next = claim(next, 'week')
    return { ...next, day: period(day), week: period(week) }
  }
  return {
    ...next,
    day: period(day),
    week: { ...next.week, stats: { ...next.week.stats, days: next.week.stats.days + 1 } },
  }
}

function actions(people: Player[]): Actions {
  const sum = {
    stops: 0,
    changes: 0,
    cards: 0,
    skills: 0,
    finds: 0,
    catches: 0,
    escapes: 0,
    probes: 0,
    locks: 0,
  }
  for (const person of people) {
    sum.escapes += Number(person.escaped)
    for (const k of metrics) sum[k] += person.stats[k]
  }
  return sum
}
function add(t: Totals, people: Player[], e: Entry, counts: Actions): Totals {
  const next = {
    ...t,
    games: t.games + 1,
    openGames: t.openGames + Number(!e.challenge),
    runner: t.runner + Number(people.some((p) => p.side === 'runner')),
    hunter: t.hunter + Number(people.some((p) => p.side === 'hunter')),
    mixed: t.mixed + Number(e.side === 'mixed'),
    wins: t.wins + Number(e.result === 'win'),
    draws: t.draws + Number(e.result === 'draw'),
    roles: Array.from(new Set([...t.roles, ...e.actors])),
    maps: Array.from(new Set([...t.maps, e.board])),
  }
  for (const k of [...metrics, 'escapes'] as const) next[k] += counts[k]
  return next
}
export function matchReward(match: Session, result: Entry['result'], freeGames: number, h?: Heroes) {
  const runId = match.runId ?? String(match.seed)
  const { coins, manuals, rolls } = rollCoins(fieldPayout(match.s.map, result), runId)
  const actors = [...new Set(match.s.players.filter((v) => match.humans.includes(v.id)).map((v) => v.role))]
  let reward = loot({
    coins,
    manuals,
    chips: todayChips(freeGames).next,
    stock: mapDrops(match.s.map, runId, rolls),
  })
  const expert = h && actors.sort((a, b) => (h.units[b]?.level ?? 0) - (h.units[a]?.level ?? 0))[0]
  if (expert && (h?.units[expert]?.level ?? 0) > 1)
    reward = supply(reward, { stock: components(expert, 1, h!.units[expert]!.level - 1) })
  return reward
}
function settle(p: Profile, match: Session, at: number): Profile {
  const { s, board, humans, runId } = match
  if (
    match.surrendered ||
    !s.winner ||
    s.phase !== 'end' ||
    !runId ||
    !humans.length ||
    p.matches.some((m) => m.id === runId)
  )
    return p
  const people = s.players.filter((v) => humans.includes(v.id))
  if (!people.length) return p
  const side = people.every((v) => v.side === people[0].side) ? people[0].side : 'mixed'
  const result =
    side === 'mixed' ? 'mixed' : s.winner === 'draw' ? 'draw' : side === s.winner ? 'win' : 'loss'
  const record = stamp(p.record, match)
  const scored = score(s)
  const counts = actions(people)
  const resultStory = settleStage(p.story, p.heroes, match)
  if (match.stage && !resultStory.report) return p
  const xp = match.stage
    ? 0
    : 100 + (result === 'win' ? 40 : result === 'draw' ? 20 : 0) + record.newTickets.length * 50
  const earnings = match.stage ? loot() : matchReward(match, result, p.day.stats.openGames, p.heroes)
  const heroes = supply(resultStory.heroes, earnings)
  const payouts = supply(
    loot({
      tickets: heroes.tickets,
      manuals: heroes.manuals,
      coins: heroes.coins,
      chips: heroes.chips,
      stock: heroes.stock,
    }),
    p.heroes,
    -1,
  )
  const entry: Entry = {
    challenge: resultStory.report,
    payouts,
    actions: counts,
    badges: record.latest,
    tickets: record.newTickets,
    id: runId,
    at,
    board,
    round: s.round,
    time: match.elapsedMs ?? 0,
    side,
    result,
    actors: people.map((v) => v.role),
    escaped: scored.escaped,
    runners: scored.total,
    grade: scored.grade,
    xp,
    coins: payouts.coins,
  }
  const usage = { ...p.usage }
  for (const v of people) {
    const old = usage[v.role] ?? { games: 0, wins: 0, draws: 0, stops: 0 }
    usage[v.role] = {
      games: old.games + 1,
      wins: old.wins + Number(s.winner === v.side),
      draws: old.draws + Number(s.winner === 'draw'),
      stops: old.stops + v.stats.stops,
    }
  }
  return {
    ...p,
    record,
    heroes,
    story: resultStory.story,
    usage,
    xp: p.xp + xp,
    stats: add(p.stats, people, entry, counts),
    day: { ...p.day, stats: add(p.day.stats, people, entry, counts) },
    week: { ...p.week, stats: add(p.week.stats, people, entry, counts) },
    matches: [entry, ...p.matches].slice(0, 24),
  }
}
export type Action =
  | HeroAction
  | Order
  | { type: 'enterStage'; id: string; role: string }
  | { type: 'autoStage'; id: string; count: number }
  | { type: 'lesson'; part: number; replay?: boolean }
  | { type: 'attend'; day: number }
  | { type: 'refresh' }
  | { type: 'restore'; profile: Profile }
  | { type: 'settle'; match: Session }
  | { type: 'claim'; group?: Group; id?: string; period?: number }
  | { type: 'wear' | 'swap' | 'original'; id: string }
  | { type: 'showcase' | 'avatar'; id: string; look?: string }
  | { type: 'craft'; id: Material; quantity: number }
  | { type: 'name'; name: string }
  | { type: 'title'; title: string }
export function updateProfile(current: Profile, action: Action, now: number, random = randomUnit): Profile {
  const p = refresh(current, now)
  switch (action.type) {
    case 'attend': {
      const { day } = action
      if (day !== p.day.key || day !== periodKeys(now).day || p.signIns.includes(day)) return p
      return {
        ...p,
        signIns: [...p.signIns, day],
        xp: p.xp + attendanceXP,
        heroes: supply(p.heroes, attendanceGifts(calendar(day).date)),
      }
    }
    case 'refresh':
      return p
    case 'restore':
      return refresh(action.profile, now)
    case 'settle':
      return settle(p, action.match, now)
    case 'equip':
    case 'upgrade':
    case 'activateBond':
    case 'convertCopies':
    case 'redeemHero':
    case 'dispatchSupply':
    case 'recruit': {
      if (action.type === 'redeemHero' && (action.day !== p.day.key || p.day.trades?.includes(action.id)))
        return p
      const heroes = handleHero(p.heroes, action, now, random, p.items.owned)
      if (heroes === p.heroes) return p
      if (action.type === 'redeemHero')
        return {
          ...p,
          heroes,
          items: unlockPortraits(p.items, [action.id]),
          day: { ...p.day, trades: [...(p.day.trades ?? []), action.id] },
        }
      if (action.type !== 'recruit') return { ...p, heroes }
      const pulls = heroes.journal.slice(0, action.count)
      const items = addItems(
        unlockPortraits(
          p.items,
          pulls.map((d) => d.id),
        ),
        pulls.flatMap((d) => (d.costume ? [d.costume] : [])),
      )
      return { ...p, heroes, items }
    }
    case 'enterStage':
    case 'autoStage': {
      const stage = stageById(action.id)
      if (!stage || !unlocked(p.story, stage)) return p
      if (action.type === 'enterStage' && !canDeploy(stage, action.role, p.heroes.units)) return p
      if (action.type === 'autoStage' && !(p.story.flags[stage.id] & 1)) return p
      const count = action.type === 'autoStage' ? action.count : 1
      const cost = count * stageCost(stage)
      if (!Number.isSafeInteger(count) || count < 1 || staminaAt(p.staminaFullAt, now) < cost) return p
      const staminaFullAt = Math.max(now, p.staminaFullAt) + cost * staminaInterval
      if (action.type === 'enterStage') return { ...p, staminaFullAt }
      let heroes = p.heroes
      for (let i = 0; i < count; i++) {
        const prize = prizeFor(stage, false, Math.floor(random() * 100))
        heroes = supply(heroes, rollCoins(prize, random))
      }
      return { ...p, heroes, staminaFullAt }
    }
    case 'lesson': {
      if (action.replay || !Number.isInteger(action.part) || action.part < 0 || action.part >= tutorialParts)
        return p
      if (action.part !== p.story.lesson) return p
      const lesson = action.part + 1
      const id = lessonRecruit(action.part)
      const supplies = supply(p.heroes, rollCoins(trainingPrize(action.part), random))
      return {
        ...p,
        story: { ...p.story, lesson, course: 2 },
        heroes: id ? grantHero(supplies, id).next : supplies,
        items: id ? unlockPortraits(p.items, [id]) : p.items,
      }
    }
    case 'title':
      return action.title !== p.title && titleUnlocked(p, action.title) ? { ...p, title: action.title } : p
    case 'name': {
      const name = action.name.trim()
      return name !== p.name && validName(name) ? { ...p, name } : p
    }
    case 'claim':
      if (action.group) {
        if (action.group !== 'road' && action.period !== undefined && action.period !== p[action.group].key)
          return p
        return claim(p, action.group, action.id)
      }
      return groups.reduce((acc, g) => claim(acc, g, action.id), p)
    case 'order': {
      if (action.day !== p.day.key || action.day !== periodKeys(now).day) return p
      const result = fillOrder(p.heroes, p.day.purchases, action)
      if (!result) return p
      return { ...p, heroes: supply(p.heroes, result.goods), day: { ...p.day, purchases: result.purchases } }
    }
    case 'craft': {
      const heroes = craft(p.heroes, action.id, action.quantity)
      return heroes === p.heroes ? p : { ...p, heroes }
    }
    case 'showcase':
    case 'avatar': {
      const { id } = action
      const v = action.look ?? p.items.skins[id] ?? ''
      if (!Object.hasOwn(p.heroes.units, id) || !ownLook(p.items, id, v)) return p
      const it = p.items
      if (action.type === 'showcase')
        return it.showcase === id && it.lobbyLook === v
          ? p
          : { ...p, items: { ...it, showcase: id, lobbyLook: v } }
      const avatar = 'portrait-' + id
      return it.equipped.avatar === avatar && it.avatarLook === v
        ? p
        : { ...p, items: { ...it, equipped: { ...it.equipped, avatar }, avatarLook: v } }
    }
    case 'original': {
      if (!Object.hasOwn(p.heroes.units, action.id)) return p
      const items = originalOutfit(p.items, action.id)
      return items === p.items ? p : { ...p, items, wearCount: p.wearCount + 1 }
    }
    case 'swap':
    case 'wear': {
      const { id } = action
      if (!Object.hasOwn(byId, id)) return p
      const t = byId[id]
      if (action.type === 'swap') {
        const cost = storePrice(t)
        const currency = storeCurrency(t)
        if (!cost || p.items.owned.includes(id) || p.heroes[currency] < cost) return p
        return { ...p, items: addItems(p.items, [id]), heroes: supply(p.heroes, { [currency]: -cost }) }
      }
      if (t.kind === 'star' && !p.heroes.units[t.role]) return p
      const items = wearItem(p.items, t)
      return items === p.items ? p : { ...p, items, wearCount: p.wearCount + 1 }
    }
  }
}
