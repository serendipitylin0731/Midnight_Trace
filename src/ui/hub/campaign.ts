import { cityBoard } from '../../maps/catalog'
import { roles, roleIds, type Organization } from '../../game/roles'
import { knownSkills, type Roster } from '../../game/availability'
import { daySeed, random } from '../../game/random'
import type { Player } from '../../game/types'
import type { Session } from '../session'
import { files, type Brief, type Goal } from './missions'
import { credits, loot, components, materialKey, type Family, type Material, type Tier } from './materials'
import { lessonHeroes, supply, type CardResult, type Heroes, type Supplies } from './heroes'
import { rollCoins } from './coinRewards'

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
  ['先走一站', '夜渡盟 · 移动', '你是飞影。先从人民广场坐一站，到南京东路。'],
  ['停站联络', '夜渡盟 · 联络', '蓝色菱形是联络站。让飞影停在豫园，和接头人见面。'],
  ['途中换线', '夜渡盟 · 换乘', '从人民广场去豫园，途中要换一次线。看看这趟车要用几点。'],
  ['藏起行踪', '夜渡盟 · 隐身', '夜猫要躲开巡轨署的探测。用「夜行衣」隐藏到站后的信号。'],
  ['留下假人', '夜渡盟 · 道具', '暗潮的天赋让他带着全息假人出发。把假信号留在南京东路。'],
  ['放圈追查', '巡轨署 · 扫描', '现在你是猎犬。出发站只记录起点。扫一下南京东路，再用剩下的点数追过去。'],
  ['途经验票', '夜渡盟 · 验票', '有些地图需要验票。让飞影经过绿色车票标出的兆丰路，坐到下一站。'],
  ['到站撤离', '夜渡盟 · 撤离', '飞影已完成联络。停在金色出口花桥，帮队伍拿下第二个撤离名额。'],
] as const

export const tutorialParts = lessons.length
// Two short exercises share one recruit and the old lesson's total supplies.
export const lessonMentor = (part: number) => lessonHeroes[Math.floor(part / 2)]
export const lessonRecruit = (part: number) => (part % 2 === 1 ? lessonMentor(part) : undefined)
export type Story = { lesson: number; flags: Record<string, number>; course?: 2; claimed?: string[] }
export const initialStory = (): Story => ({ lesson: 0, flags: {}, course: 2, claimed: [] })
// Before single-run three-star rewards, every recorded clear paid the first prize.
export function firstPrizeClaimed(story: Story, id: string) {
  return story.claimed ? story.claimed.includes(id) : !!(story.flags[id] & 1)
}

// Goals receive only the human operative and the round limit. Neither the
// team result nor any other seat's progress can award or remove stars.
type Objective = { text: string; target: number; count: (p: Player, lastRound: number) => number }
function total(field: keyof Player['stats'], target: number, text: string): Objective {
  return { text, target, count: (p) => p.stats[field] }
}
const personalGoals: Record<Goal, Objective> = {
  escape: { text: '亲自撤离', target: 1, count: (p) => Number(p.escaped) },
  catch: total('catches', 1, '亲自抓获一人'),
  signal: total('locks', 1, '亲自探测到信号'),
  probe: total('probes', 1, '亲自发起一次探测'),
  skill: total('skills', 1, '发动主动技能'),
  card: total('cards', 1, '使用道具卡'),
  pair: total('cards', 2, '使用 2 张道具卡'),
  advance: total('stops', 4, '亲自前进 4 站'),
  travel: total('stops', 8, '亲自前进 8 站'),
  change: total('changes', 1, '亲自换乘一次'),
  early: {
    text: '末轮之前亲自撤离',
    target: 1,
    count: (p, lastRound) => Number(p.escaped && p.retiredAt < lastRound),
  },
}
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
    const [main, second, third] = f.contract
    return {
      ...f,
      id: chapter + '-' + index,
      organization: assignments[chapter + '-' + index],
      chapter,
      index,
      finale,
      goals: [personalGoals[main], personalGoals[second], personalGoals[third]],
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
  if (Number.isInteger(raw.lesson) && raw.lesson >= 0 && raw.lesson <= tutorialParts)
    s.lesson = raw.course === undefined && raw.lesson <= lessonHeroes.length ? raw.lesson * 2 : raw.lesson
  // Older campaigns had three nodes per chapter. Keep legitimate islands of
  // progress without pre-clearing the additional five missions in each file.
  if (s.lesson === tutorialParts)
    for (const t of stages) {
      const bits = raw.flags?.[t.id]
      if ([1, 3, 5, 7].includes(bits)) s.flags[t.id] = bits
    }
  s.claimed = Object.keys(s.flags).filter((id) => !Array.isArray(raw.claimed) || raw.claimed.includes(id))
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
    const value = Math.min(goal.target, goal.count(actor, g.s.settings.rounds))
    return { text: goal.text, target: goal.target, value, done: value === goal.target }
  })
}
export interface StoryReport {
  id: string
  earned: number
  added: number
  firstPrize?: true
  /** Only present in historical reports. */
  hero?: CardResult
}
export const stageCosts = { regular: 12, finale: 18 } as const
export const stageCost = (t: Stage) => (t.finale ? stageCosts.finale : stageCosts.regular)
export const staminaCap = 120
export const staminaInterval = 6 * 60_000

// Store only the time the last point will recharge. Spending while recharging
// extends this deadline without throwing away progress toward the next point.
export function staminaAt(fullAt: number, now: number) {
  return Math.max(0, staminaCap - Math.ceil(Math.max(0, fullAt - now) / staminaInterval))
}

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
export const trainingPrize = (part: number, first = true) =>
  !first
    ? loot()
    : loot({
        tickets: part % 2,
        coins: credits(2),
        manuals: 1 + (part % 2),
        chips: part % 2,
        stock: components(lessonMentor(part), 1, 1),
      })
export function settleStage(
  story: Story,
  heroes: Heroes,
  g: Session,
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
  const report: StoryReport = { id: stage.id, earned, added }
  if (!earned) return { story, heroes, report }
  const first = earned === 7 && !firstPrizeClaimed(story, stage.id)
  if (first) report.firstPrize = true
  const runId = g.runId ?? String(g.seed)
  const roll = first ? undefined : random({ seed: daySeed(`replay:${stage.id}:${runId}`) }, 100)
  const claimed = story.claimed ?? Object.keys(story.flags)
  return {
    story:
      added || first
        ? {
            ...story,
            flags: { ...story.flags, [stage.id]: previous | added },
            claimed: first ? [...claimed, stage.id] : claimed,
          }
        : story,
    heroes: supply(heroes, rollCoins(prizeFor(stage, first, roll), runId)),
    report,
  }
}
