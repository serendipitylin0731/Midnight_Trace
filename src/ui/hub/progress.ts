import {
  handleHero,
  grantHero,
  supply,
  todayChips,
  newHeroes,
  trained,
  type Heroes,
  type HeroAction,
  type Supplies,
} from './heroes'
import {
  initialStory,
  settleStage,
  trainingPrize,
  tutorialParts,
  passed,
  type Story,
  type StoryReport,
} from './campaign'
import { score } from '../../game/score'
import type { Player, Side } from '../../game/types'
import type { Passport } from '../passport'
import { emptyPassport, stamp } from '../passport'
import type { Session } from '../session'
import { type Inventory, initialItems, changeItem, redeem, byId, originalOutfit } from './collection'

// A finished match is the only source of tactical stats. The lobby never gets a
// history of hidden moves, pending choices or information about the other team.
export const zero = () => ({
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
  passes: number
  actions?: Actions
  badges?: string[]
  tickets?: string[]
}
export type Usage = { games: number; wins: number; draws: number; stops: number }
export interface Profile {
  version: 2
  heroes: Heroes
  story: Story
  name: string
  title: string
  xp: number
  record: Passport
  items: Inventory
  stats: Totals
  day: Period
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
  const d = new Date(now)
  const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000)
  return { day, week: day - ((((day + 3) % 7) + 7) % 7) }
}
export function period(key: number): Period {
  return { key, stats: { ...zero(), days: 1 }, claimed: [] }
}
export function newProfile(now: number, record = emptyPassport()): Profile {
  const { day, week } = periodKeys(now)
  return {
    version: 2,
    heroes: newHeroes(record.roles),
    story: initialStory(),
    name: '夜行旅客',
    title: '',
    xp: record.played * 100 + record.tickets.length * 50,
    record,
    items: initialItems(),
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
  passes: number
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
    passes: number,
    xp: number,
    action: Quest['action'] = 'play',
  ) {
    list.push({
      id: group + '-' + id,
      name,
      text,
      value,
      goal,
      passes,
      xp,
      action,
      claimed: claimed.includes(group + '-' + id),
    })
  }
  if (group === 'day') {
    task('check', '站台签到', '今天首次到达大厅', t.days, 1, 1, 20)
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
    task('bonus', '今日全勤', '完成其余 4 项每日任务', done, 4, 2, 50)
  } else if (group === 'week') {
    task('days', '归站常客', '一周内到达大厅 3 天', t.days, 3, 2, 60)
    task('maps', '跨城旅行', '在 3 座不同城市完成对局', t.maps.length, 3, 3, 100)
    task(
      'switch',
      '双面身份',
      '以逃方和追方各完成至少 1 局',
      Number(!!t.runner) + Number(!!t.hunter),
      2,
      2,
      80,
      t.runner ? 'hunter' : 'runner',
    )
    task('roles', '并肩行动', '操作 4 名不同角色完成对局', t.roles.length, 4, 2, 80)
    task('stops', '百站远征', '累计前进 100 站', t.stops, 100, 3, 120)
    task('win', '旗开得胜', '在单阵营对局中获胜 2 次', t.wins, 2, 3, 100)
  } else {
    task('draw', '第一张票', '完成 1 次抽卡', p.items.total + p.heroes.total, 1, 1, 30, 'draw')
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
    task('caught', '包围成功', '亲自抓获 1 名逃跑者', t.catches, 1, 2, 80, 'hunter')
    task('lock', '有效情报', '亲自扫描并获得信号 1 次', t.locks, 1, 2, 80, 'hunter')
    task('job', '收集车票', '收集 1 张城市委托纪念票', p.record.tickets.length, 1, 2, 80, 'jobs')
    task('journey', '沿途足迹', '完成 5 座城市的对局', p.record.boards.length, 5, 4, 100)
    task('court', '常换常新', '亲自操作 10 名不同角色', p.record.roles.length, 10, 5, 150)
    task('career', '荣誉乘客', '解锁 10 枚护照荣誉', p.record.badges.length, 10, 5, 150, 'career')
    task('album', '城市剪影', '收集 10 张不同的城市委托纪念票', p.record.tickets.length, 10, 5, 200, 'jobs')
    task('cities', '通行全网', '走遍全部 21 座城市', p.record.boards.length, 21, 10, 300)
    task('all', '全员报到', '亲自操作全部 50 名角色', p.record.roles.length, 50, 10, 300)
    task('jobs', '委托大师', '集齐全部 42 张委托纪念票', p.record.tickets.length, 42, 10, 300, 'jobs')
  }
  return list
}
export const groups: Group[] = ['day', 'week', 'road']
export const ready = (q: Quest) => !q.claimed && q.value >= q.goal
export const unclaimed = (p: Profile) => groups.flatMap((g) => quests(p, g).filter(ready))
export function taskSupplies(q: Quest): Supplies {
  return {
    tickets: q.passes,
    manuals: q.id === 'day-check' ? 2 : q.passes + Number(q.id === 'day-bonus' || !q.id.startsWith('day-')),
    chips: 0,
  }
}
function claim(p: Profile, g: Group, id?: string) {
  const list = quests(p, g).filter((q) => (id === undefined || q.id === id) && ready(q))
  if (!list.length) return p
  const credits = list.reduce((v, q) => v + q.passes, 0)
  const xp = list.reduce((v, q) => v + q.xp, 0)
  const ids = list.map((q) => q.id)
  const heroes = list.reduce((h, q) => supply(h, taskSupplies(q)), p.heroes)
  const result = { ...p, heroes, xp: p.xp + xp, items: { ...p.items, passes: p.items.passes + credits } }
  if (g === 'road') result.road = [...p.road, ...ids]
  else result[g] = { ...p[g], claimed: [...p[g].claimed, ...ids] }
  return result
}
export function refresh(p: Profile, now: number) {
  const { day, week } = periodKeys(now)
  // No backdating or loss of finished tasks if the player misses the reset.
  if (day <= p.day.key) return p
  let next = claim(p, 'day')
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
function settle(p: Profile, match: Session, at: number): Profile {
  const { s, board, humans, runId } = match
  if (!s.winner || s.phase !== 'end' || !runId || !humans.length || p.matches.some((m) => m.id === runId))
    return p
  const people = s.players.filter((v) => humans.includes(v.id))
  if (!people.length) return p
  const side = people.every((v) => v.side === people[0].side) ? people[0].side : 'mixed'
  const result =
    side === 'mixed' ? 'mixed' : s.winner === 'draw' ? 'draw' : side === s.winner ? 'win' : 'loss'
  const record = stamp(p.record, match)
  const scored = score(s)
  const xp = 100 + (result === 'win' ? 40 : result === 'draw' ? 20 : 0) + record.newTickets.length * 50
  const passes = 1 + record.newTickets.length * 2
  const counts = actions(people)
  const resultStory = settleStage(p.story, p.heroes, match)
  // One daily allowance for the entire profile, never one per seat or per
  // game mode. Only a newly settled human game advances day.stats.games.
  const earnings = {
    tickets: 3 + record.newTickets.length * 2,
    manuals: 4,
    chips: todayChips(p.day.stats.games).next,
  }
  const heroes = supply(resultStory.heroes, earnings)
  const entry: Entry = {
    challenge: resultStory.report,
    // Include salvage when a first-clear card exceeds that hero's copy cap.
    payouts: {
      tickets: heroes.tickets - p.heroes.tickets,
      manuals: heroes.manuals - p.heroes.manuals,
      chips: heroes.chips - p.heroes.chips,
    },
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
    passes,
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
    items: { ...p.items, passes: p.items.passes + passes },
    stats: add(p.stats, people, entry, counts),
    day: { ...p.day, stats: add(p.day.stats, people, entry, counts) },
    week: { ...p.week, stats: add(p.week.stats, people, entry, counts) },
    matches: [entry, ...p.matches].slice(0, 24),
  }
}
export type Action =
  | HeroAction
  | { type: 'lesson'; part: number }
  | { type: 'refresh' }
  | { type: 'restore'; profile: Profile }
  | { type: 'settle'; match: Session }
  | { type: 'claim'; group?: Group; id?: string; period?: number }
  | { type: 'draw'; count: 1 | 10; wish: string; expectedTotal: number }
  | { type: 'wear' | 'swap' | 'wish'; id: string }
  | { type: 'showcase' | 'original'; id: string }
  | { type: 'name'; name: string }
  | { type: 'title'; title: string }
export function updateProfile(current: Profile, action: Action, now: number, random?: () => number): Profile {
  const p = refresh(current, now)
  switch (action.type) {
    case 'refresh':
      return p
    case 'restore':
      return refresh(action.profile, now)
    case 'settle':
      return settle(p, action.match, now)
    case 'target':
    case 'equip':
    case 'upgrade':
    case 'recruit': {
      const heroes = handleHero(p.heroes, action, now, random)
      return heroes === p.heroes ? p : { ...p, heroes }
    }
    case 'lesson': {
      if (action.part !== p.story.lesson || action.part >= tutorialParts) return p
      const lesson = action.part + 1
      const heroes =
        lesson === tutorialParts ? grantHero(supply(p.heroes, trainingPrize), 'swift').next : p.heroes
      return { ...p, story: { ...p.story, lesson }, heroes }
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
    case 'showcase':
      return Object.hasOwn(p.heroes.units, action.id) && p.items.showcase !== action.id
        ? { ...p, items: { ...p.items, showcase: action.id } }
        : p
    case 'original': {
      if (!Object.hasOwn(p.heroes.units, action.id)) return p
      const items = originalOutfit(p.items, action.id)
      return items === p.items ? p : { ...p, items, wearCount: p.wearCount + 1 }
    }
    case 'draw': {
      if (action.wish !== p.items.wish || action.expectedTotal !== p.items.total) return p
      const items = redeem(p.items, action.count, now, random)
      return items === p.items ? p : { ...p, items }
    }
    default: {
      const t = byId[action.id]
      if (action.type === 'wear' && t?.kind === 'star' && !p.heroes.units[t.role!]) return p
      const items = changeItem(p.items, action.type, action.id)
      return items === p.items ? p : { ...p, items, wearCount: p.wearCount + Number(action.type === 'wear') }
    }
  }
}
