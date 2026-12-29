import { cityBoard } from '../../maps/catalog'
import { roles, roleIds, type Organization } from '../../game/roles'
import { knownSkills, type Roster } from '../../game/availability'
import { daySeed, random } from '../../game/random'
import type { Player } from '../../game/types'
import type { Session } from '../session'
import { files, type Brief, type Contract } from './missions'
import { credits, loot, components, materialKey, type Family, type Material, type Tier } from './materials'
import { lessonHeroes, supply, type CardResult, type Heroes, type Supplies } from './heroes'

export const chapters = [
  ['零点试车', '第一次进站，学会在地下铁里消失。'],
  ['遗落的车票', '一张打了三个孔的车票，指向三座互不相邻的车站。'],
  ['过站不停', '末班车在改道。封站之前，找出车票背后的接头人。'],
  ['水面下的线索', '沿江的三份调度记录，记载着同一列不存在的列车。'],
  ['北行密电', '无名列车的下一班指令被截获了。谁在改写时刻表？'],
  ['环城迷踪', '破解三条闭环线路，让消失的班次再次浮现。'],
  ['海岸倒计时', '港湾之间传递着最后一段线路密钥。追逐双方必须分头行动。'],
  ['最后一班车', '循着两处联络信号返回「浦江纵横」，送出唯一正确的时刻表。'],
] as const
export const lessons = [
  ['初次进站', '部署 · 掷骰 · 换乘', '在人民广场上车，经南京东路换乘，前往豫园与接头人会合。'],
  ['亦真亦假', '技能 · 隐身 · 假人', '利用隐身和假信号，让同一块区域的探测结果产生歧义。'],
  ['追查信号', '视野 · 放圈 · 抓捕', '换到巡轨署视角，选择扫描区域，判断报告里的数字意味着什么。'],
  ['最后一班', '联络 · 撤离 · 胜负', '沿 11 号线前往花桥，帮助队伍取得多数撤离。'],
] as const

export const tutorialParts = lessons.length
export type Story = { lesson: number; flags: Record<string, number> }
export const initialStory = (): Story => ({ lesson: 0, flags: {} })
type Objective = { text: string; target: number; count: (p: Player, g: Session) => number }
function test(text: string, check: (p: Player, g: Session) => boolean): Objective {
  return { text, target: 1, count: (p, g) => Number(check(p, g)) }
}
function total(field: keyof Player['stats'], target: number, text: string): Objective {
  return { text, target, count: (p) => p.stats[field] }
}
const contracts: Record<Contract, Objective> = {
  escape: test('亲自撤离', (p) => p.escaped),
  breakOut: test('亲自撤离或夜渡盟获胜', (p, g) => p.escaped || g.s.winner === 'runner'),
  win: test('本阵营获胜', (p, g) => g.s.winner === p.side),
  catch: test('亲自抓获一名夜渡盟特员', (p) => p.stats.catches > 0),
  defend: test('亲自抓获或巡轨署获胜', (p, g) => p.stats.catches > 0 || g.s.winner === 'hunter'),
  seal: test('阻止所有人撤离', (_, g) => !!g.s.winner && g.s.players.every((p) => !p.escaped)),
  escort: test('至少两名特员撤离', (_, g) => g.s.players.filter((p) => p.escaped).length >= 2),
}
const tactic = [
  total('skills', 1, '发动主动技能'),
  total('cards', 1, '使用道具卡'),
  total('stops', 4, '亲自前进 4 站'),
  total('skills', 1, '发动主动技能'),
]
const clean = test('全队无人被捕', (_, g) => !!g.s.winner && g.s.players.every((p) => !p.captured))
const trap = test('巡轨署获胜', (_, g) => g.s.winner === 'hunter')
const lock = total('locks', 1, '亲自探测到信号')
const catchOne = total('catches', 1, '亲自抓获一人')
export const chapterSize = 8
// The six detachments each include an initial or chapter-zero recruit.
const assignments: Record<string, Organization> = {
  '2-5': 'veil',
  '3-2': 'chase',
  '4-2': 'rush',
  '5-4': 'tower',
  '6-1': 'wall',
  '7-1': 'chart',
}
export interface Stage extends Brief {
  organization?: Organization
  id: string
  chapter: number
  index: number
  finale: boolean
  goals: [Objective, Objective, Objective]
}
export const stages: Stage[] = files.flatMap((section, i) =>
  section.map((f, j): Stage => {
    const chapter = i + 1,
      index = j + 1,
      finale = index === chapterSize
    const tacticGoal =
      f.scene === 'trace'
        ? lock
        : f.scene === 'blackout'
          ? total('cards', 1, '使用道具卡')
          : tactic[(i + j) % tactic.length]
    const swift = test('末轮之前亲自撤离', (p, g) => p.escaped && p.retiredAt < g.s.settings.rounds)
    const extra =
      f.side === 'runner'
        ? j % 3 === 0 && f.scene !== 'duel'
          ? clean
          : swift
        : f.contract === 'catch'
          ? j % 2 === 1
            ? trap
            : total('skills', 1, '发动主动技能')
          : catchOne
    const last = extra.text === tacticGoal.text ? total('cards', 1, '使用道具卡') : extra
    return {
      ...f,
      id: chapter + '-' + index,
      organization: assignments[chapter + '-' + index],
      chapter,
      index,
      finale,
      goals: [contracts[f.contract], tacticGoal, last],
    }
  }),
)
export const stageById = (id?: string) => stages.find((t) => t.id === id)
export const stars = (flags: number) => Number(!!(flags & 1)) + Number(!!(flags & 2)) + Number(!!(flags & 4))
export const storyStars = (s: Story) => Object.values(s.flags).reduce((a, x) => a + stars(x), 0)
export const passed = (s: Story) => Object.keys(s.flags).length
export const frontier = (s: Story) =>
  s.lesson < tutorialParts ? undefined : (stages.find((t) => !s.flags[t.id]) ?? stages.at(-1))
export function chapterOpen(s: Story, n: number) {
  if (n === 0) return true
  return (
    Number.isInteger(n) &&
    n > 0 &&
    n < chapters.length &&
    s.lesson === tutorialParts &&
    stages.every((t) => t.chapter >= n || !!(s.flags[t.id] & 1))
  )
}
export function unlocked(s: Story, t: Stage) {
  const i = stages.findIndex((q) => q.id === t.id)
  return i >= 0 && s.lesson === tutorialParts && stages.slice(0, i).every((q) => !!(s.flags[q.id] & 1))
}
export function onDuty(t: Stage, id: string) {
  return roles[id]?.side === t.side && (!t.organization || t.organization === roles[id].org)
}
export function canDeploy(t: Stage, id: string, units: Roster) {
  return onDuty(t, id) && !!units[id]
}
export function availableCrew(t: Stage, units: Roster) {
  return [...new Set([...t.options, ...roleIds(t.side)])].filter((id) => canDeploy(t, id, units))
}
export function checkedStory(raw: Story | undefined) {
  const s = initialStory()
  if (!raw) return s
  if (Number.isInteger(raw.lesson) && raw.lesson >= 0 && raw.lesson <= tutorialParts) s.lesson = raw.lesson
  // Older campaigns had three nodes per chapter. Keep legitimate islands of
  // progress without pre-clearing the additional five missions in each file.
  if (s.lesson === tutorialParts)
    for (const t of stages) {
      const bits = raw.flags?.[t.id]
      if ([1, 3, 5, 7].includes(bits)) s.flags[t.id] = bits
    }
  return s
}
export function validStage(g: Session) {
  const t = stageById(g.stage)
  if (!t) return
  const map = cityBoard(t.city)
  const id = t.side + '1'
  const actor = g.s.players.find((p) => p.id === id)
  if (
    g.board === map.id &&
    g.s.map.id === map.id &&
    g.humans.length === 1 &&
    g.humans[0] === id &&
    actor &&
    onDuty(t, actor.role) &&
    actor.side === t.side &&
    g.s.settings.runners === map.settings.runners &&
    g.s.settings.hunters === map.settings.hunters &&
    g.s.round > map.settings.rounds - t.rounds
  )
    return t
}
export function objectives(g: Session) {
  const t = validStage(g)
  const actor = g.s.players.find((v) => v.id === g.humans[0])
  if (!t || !actor) return []
  return t.goals.map((goal) => {
    const value = Math.min(goal.target, goal.count(actor, g))
    return { text: goal.text, target: goal.target, value, done: value === goal.target }
  })
}
export interface StoryReport {
  id: string
  earned: number
  added: number
  /** Only present in historical reports. */
  hero?: CardResult
}
export const dailyRepeatLimit = 8
export const lessonDropChance = 35
export const lessonDrop = (part: number) => ({
  id: materialKey(roles[lessonHeroes[part]].style, 1),
  chance: lessonDropChance,
})

// One featured workshop per station. The next workshop on that chapter's
// route also supplies a basic part, including the return to the first stop.
const workshops: Family[][] = [
  ['speed', 'supply', 'routes', 'intel', 'logic', 'fiber', 'support', 'optic'],
  ['routes', 'speed', 'power', 'metal', 'logic', 'intel', 'supply', 'support'],
  ['fiber', 'speed', 'metal', 'logic', 'supply', 'routes', 'optic', 'support'],
  ['power', 'fiber', 'optic', 'intel', 'logic', 'support', 'supply', 'routes'],
  ['optic', 'logic', 'support', 'speed', 'routes', 'intel', 'metal', 'power'],
  ['speed', 'fiber', 'power', 'routes', 'optic', 'supply', 'intel', 'metal'],
  ['logic', 'routes', 'supply', 'intel', 'fiber', 'support', 'speed', 'power'],
]
export function repeatDrops(t: Stage): { id: Material; chance: number }[] {
  const row = workshops[t.chapter - 1]
  const focus = row[t.index - 1]
  const common = t.chapter <= 2 ? 1 : 2
  const [main, side, rare] = t.chapter <= 2 ? [35, 15, 5] : t.chapter <= 4 ? [30, 20, 10] : [30, 18, 17]
  const top = t.chapter >= 6 || (t.chapter === 5 && t.finale) ? (t.finale ? 4 : 2) : 0
  const drops = [
    { id: materialKey(focus, common), chance: main + (t.finale ? 15 : 0) },
    { id: materialKey(row[t.index % row.length], 1), chance: side },
    { id: materialKey(focus, common === 1 ? 2 : 3), chance: rare + (t.finale ? 5 : 0) - top },
  ]
  if (top) drops.push({ id: materialKey(focus, 4), chance: top })
  return drops
}

// Percentages are absolute. An unassigned roll means coins only. Previews
// omit the roll so that they never advertise a random item as guaranteed.
export function prizeFor(t: Stage, first: boolean, roll = 100): Supplies {
  if (!first) {
    const result = loot({ coins: credits(t.finale ? 4 : 2) })
    for (const { id, chance } of repeatDrops(t)) {
      if (roll >= 0 && roll < chance) {
        result.stock[id] = 1
        break
      }
      roll -= chance
    }
    return result
  }
  const tier = Math.min(4, Math.ceil(t.chapter / 2) + Number(t.finale)) as Tier
  return loot({
    tickets: t.finale ? 3 : 1,
    coins: credits(4 + t.chapter + (t.finale ? 6 : 0)),
    manuals: t.finale ? 9 : 4,
    chips: t.finale ? 2 : 1,
    stock: components(t.options[(t.index - 1) % t.options.length], tier, t.finale ? 3 : 2),
  })
}
export const trainingPrize = (part: number, first = true, roll = 100) =>
  !first
    ? loot({
        coins: credits(1),
        stock: roll >= 0 && roll < lessonDropChance ? { [lessonDrop(part).id]: 1 } : {},
      })
    : loot({
        tickets: 1,
        coins: credits(4),
        manuals: 3,
        chips: 1,
        stock: components(lessonHeroes[part], 1, 2),
      })
export function settleStage(
  story: Story,
  heroes: Heroes,
  g: Session,
  canDrop = true,
): { story: Story; heroes: Heroes; report?: StoryReport } {
  const stage = validStage(g)
  if (!g.s.winner || g.s.phase !== 'end' || !stage || !unlocked(story, stage)) return { story, heroes }
  const player = g.s.players.find((v) => v.id === g.humans[0])!
  if (
    !canDeploy(stage, player.role, heroes.units) ||
    !knownSkills(player.role, heroes.units).includes(player.ability)
  )
    return { story, heroes }
  const goals = objectives(g)
  const earned = goals[0].done ? 1 + (goals[1].done ? 2 : 0) + (goals[2].done ? 4 : 0) : 0
  const previous = story.flags[stage.id] ?? 0
  const added = earned & ~previous
  const report = { id: stage.id, earned, added }
  if (!earned) return { story, heroes, report }
  const roll =
    previous && canDrop
      ? random({ seed: daySeed(`replay:${stage.id}:${g.runId ?? g.seed}`) }, 100)
      : undefined
  return {
    story: added ? { ...story, flags: { ...story.flags, [stage.id]: previous | added } } : story,
    heroes: supply(heroes, prizeFor(stage, !previous, roll)),
    report,
  }
}
