import { cityBoard } from '../../maps/catalog'
import type { Player, Side } from '../../game/types'
import type { Session } from '../session'
import { grantHero, supply, type CardResult, type Heroes, type Supplies } from './heroes'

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
export const tutorialParts = 4
export type Story = { lesson: number; flags: Record<string, number> }
export const initialStory = (): Story => ({ lesson: 0, flags: {} })
type Objective = { text: string; target: number; count: (p: Player, g: Session) => number }
function test(text: string, check: (p: Player, g: Session) => boolean): Objective {
  return { text, target: 1, count: (p, g) => Number(check(p, g)) }
}
function total(field: keyof Player['stats'], target: number, text: string): Objective {
  return { text, target, count: (p) => p.stats[field] }
}
const stops = (n: number) => total('stops', n, '累计前进 ' + n + ' 站')
const uses = (n: number) => total('skills', n, '发动 ' + n + ' 次主动技能')
const items = (n: number) => total('cards', n, '使用 ' + n + ' 张道具')
const changes = (n: number) => total('changes', n, '完成 ' + n + ' 次换乘')
const scans = (n: number) => total('probes', n, '放圈或监听 ' + n + ' 次')
const signal = total('locks', 1, '亲自探测到信号')
const catchOne = total('catches', 1, '亲自抓获 1 人')
const loot = total('finds', 1, '领取 1 处机会站')
const visit = test('停靠 1 个联络站', (p) => p.visits.length > 0)
const ticket = test('途经验票站取得通行证', (p) => p.ticket)
const win = test('本阵营获胜', (p, g) => g.s.winner === p.side)
const escape = test('亲自撤离', (p) => p.escaped)
const breakOut = test('亲自撤离或逃方获胜', (p, g) => p.escaped || g.s.winner === 'runner')
const defend = test('亲自抓获或追方获胜', (p, g) => !!p.stats.catches || g.s.winner === 'hunter')
const intact = test('全体逃方都撤离', (_, g) => g.s.players.every((q) => q.side === 'hunter' || q.escaped))
const shut = test('没有人成功撤离', (_, g) => !!g.s.winner && g.s.players.every((q) => !q.escaped))
const stamp = test('联络和验票均已完成', (p) => p.ticket && p.visits.length > 0)

const trips = (p: Player, g: Session) =>
  g.history?.steps.filter((t) => g.s.players[t.turn]?.id === p.id) ?? []
const sprint = (n: number) =>
  test('单次走过 ' + n + ' 站', (p, g) => trips(p, g).some((t) => t.stops.length > n))
const orbit = test('搭乘一次环线快车', (p, g) =>
  trips(p, g).some((t) =>
    t.lines.some((l) => g.s.map.lines.some((line) => line.id === l && line.service === 'orbit')),
  ))
const midChange = test('一次行程搭乘两条线路', (p, g) => trips(p, g).some((t) => new Set(t.lines).size > 1))
export interface Stage {
  id: string
  chapter: number
  index: number
  city: string
  side: Side
  title: string
  story: string
  clue: string
  reward: string
  goals: [Objective, Objective, Objective]
}
const stageList: Omit<Stage, 'id' | 'chapter' | 'index'>[] = []
function stage(
  city: string,
  side: Side,
  title: string,
  story: string,
  clue: string,
  reward: string,
  ...goals: Stage['goals']
) {
  stageList.push({ city, side, title, story, clue, reward, goals })
}
stage(
  '石家庄',
  'runner',
  '第一个孔',
  '飞影在旧站钟楼下捡到半张车票。去蓝色菱形站台等候传信人。',
  '联络完成，票背现出一条换乘通道。',
  'ink',
  visit,
  changes(1),
  escape,
)
stage(
  '徐州',
  'hunter',
  '岔路口',
  '调度台收到了同一张车票的两次进站记录。利用换乘优惠，在人流分岔处布防。',
  '出站闸机拍到的竟是一只纸鸢。',
  'matrix',
  test('换乘并前进至少 4 站', (p) => p.stats.changes >= 1 && p.stats.stops >= 4),
  scans(1),
  catchOne,
)
stage(
  '无锡',
  'runner',
  '塔下接头',
  '把纸鸢带到运河尽头。这一回，得有人真正搭上出城的车。',
  '纸鸢展开后，是一份被涂黑的末班车表。',
  'crane',
  test('本队至少撤离 1 人', (_, g) => g.s.players.some((p) => p.escaped)),
  loot,
  win,
)

stage(
  '南宁',
  'hunter',
  '雨幕中的圈',
  '雨声淹没了站台播报。选好扫描中心，别把宝贵的情报花在空旷的终点。',
  '扫描录音里夹着三声短促的验票音。',
  'infra',
  test('亲自探测或抓获 1 次', (p) => p.stats.probes + p.stats.catches >= 1),
  signal,
  win,
)
stage(
  '南昌',
  'runner',
  '双重盖印',
  '阁楼里的值班员只认双印车票。你要穿过验票站，停在联络站。',
  '两枚印记拼成了湘江边的坐标。',
  'swallow',
  stamp,
  uses(2),
  escape,
)
stage(
  '长沙',
  'hunter',
  '烟火盲区',
  '焰火照亮湘江，出站的人却消失在桥下。赶在下一列车到站前封住出口。',
  '有人把出口编号改成了另一个城市的发车时间。',
  'falcon',
  defend,
  stops(10),
  catchOne,
)

stage(
  '宁波',
  'runner',
  '码头暗号',
  '码头最后一艘货船即将离港。带上通行证，把调度记录交给船上的信使。',
  '记录上出现了一条重复的湖畔线路。',
  'ferry',
  stamp,
  changes(2),
  escape,
)
stage(
  '苏州',
  'hunter',
  '镜中闸口',
  '月色下的倒影让信号成了两份。守住验票站之间的狭口，别追着假人跑。',
  '你扣下了伪造的车票，纸纹来自西湖。',
  'sonar',
  defend,
  signal,
  shut,
)
stage(
  '杭州',
  'runner',
  '逆流而上',
  '湖畔的信箱藏有第三份记录。验票、联络，然后从边缘车站带它离开。',
  '三份记录的零点时间完全相同。有人向北发出了密电。',
  'tide',
  escape,
  items(2),
  win,
)

stage(
  '西安',
  'hunter',
  '更鼓三响',
  '第三声钟响时出口即将换位。追踪者必须先判断对方会把哪条线当作退路。',
  '截获的纸条写着下一班车不停靠终点。',
  'judge',
  defend,
  uses(2),
  catchOne,
)
stage(
  '郑州',
  'runner',
  '空白中转单',
  '从最繁忙的交汇处送出密电。换线两次的行程可以提前恢复技能。',
  '电文被拆成两段。一段在「海河追风」，另一段绕进了环线。',
  'bridge',
  breakOut,
  changes(3),
  sprint(5),
)
stage(
  '天津',
  'hunter',
  '摩天轮的影子',
  '海河桥下的空车厢里只有一张假人卡。守住改道后的新出口。',
  '你终于看清密电里那枚环形的标记。',
  'fox',
  win,
  scans(2),
  catchOne,
)

stage(
  '武汉',
  'runner',
  '逆时针',
  '从长江一侧绕往另一侧。借环线快车的连续区间优惠冲出包围。',
  '江面上的倒影给出了下一座城市的方向。',
  'skater',
  breakOut,
  orbit,
  sprint(6),
)
stage(
  '重庆',
  'hunter',
  '楼中站',
  '追踪信号在楼群中反复折返。利用环线迅速换位，堵住高处的岔路。',
  '反复出现的信号来自同一块损坏的调度芯片。',
  'outpost',
  defend,
  orbit,
  catchOne,
)
stage(
  '成都',
  'runner',
  '双塔同步',
  '双子塔的灯号只在列车完成整圈运行时同步。把芯片送到城外的维修点。',
  '修好的芯片中藏着一串港口编号。',
  'clock',
  escape,
  orbit,
  uses(3),
)

stage(
  '青岛',
  'hunter',
  '潮汐预报',
  '港口列车提前到达。选择靠近多条线路的站点探测，拦下走错线路的信使。',
  '海风吹开信封，里面的通行证少了一个角。',
  'nova',
  win,
  items(2),
  signal,
)
stage(
  '深圳',
  'runner',
  '湾区快件',
  '用一张折角通行证换取下一条指令。优先找距离追踪者较远的联络站。',
  '调度室同意开门，但时间只剩最后一班车。',
  'pilot',
  escape,
  sprint(5),
  changes(3),
)
stage(
  '广州',
  'hunter',
  '珠江封航',
  '倒计时只剩一分钟，桥面上的光点却越来越多。出口会轮换，保留足够情报应对最后一次改道。',
  '门后是一间空机房。墙上挂着三张未发出的列车命令。',
  'bastion',
  win,
  catchOne,
  shut,
)

stage(
  '南京',
  'runner',
  '第一道命令',
  '第一张命令要求原地待命。沿城市交汇线连续换乘，越过那道假指令。',
  '两张命令的印章相同，真正的发令站在「双环围猎」。',
  'compass',
  breakOut,
  midChange,
  escape,
)
stage(
  '北京',
  'hunter',
  '最后的发令员',
  '在两条环路之间分兵布防。你必须控制撤离人数，才能找回被偷走的发车钥匙。',
  '发令员交出了钥匙。零点试车从未取消。',
  'heart',
  win,
  changes(3),
  catchOne,
)
stage(
  '上海',
  'runner',
  '零点发车',
  '回到最初的站台。完成本城的联络要求，和队友分别走向不同的终点，让正确的时刻表重新生效。',
  '零点的列车准时驶入站台。车票上的第三个孔，终于亮了。',
  'moon',
  win,
  escape,
  intact,
)

export const stages: Stage[] = stageList.map((stage, i) => {
  const chapter = Math.floor(i / 3) + 1,
    index = (i % 3) + 1
  return { ...stage, chapter, index, id: chapter + '-' + index }
})
export const stageById = (id?: string) => stages.find((t) => t.id === id)
export const stars = (flags: number) => Number(!!(flags & 1)) + Number(!!(flags & 2)) + Number(!!(flags & 4))
export const storyStars = (s: Story) => Object.values(s.flags).reduce((a, x) => a + stars(x), 0)
export const passed = (s: Story) => Object.keys(s.flags).length
export const frontier = (s: Story) =>
  s.lesson < tutorialParts ? undefined : (stages.find((t) => !s.flags[t.id]) ?? stages[stages.length - 1])
export function unlocked(s: Story, t: Stage) {
  const i = stages.findIndex((q) => q.id === t.id)
  return i >= 0 && s.lesson === tutorialParts && (i === 0 || !!s.flags[stages[i - 1].id])
}
export function checkedStory(raw: Story | undefined) {
  const s = initialStory()
  if (!raw) return s
  if (Number.isInteger(raw.lesson) && raw.lesson >= 0 && raw.lesson <= tutorialParts) s.lesson = raw.lesson
  if (s.lesson === tutorialParts)
    for (const t of stages) {
      const bits = raw.flags?.[t.id]
      if (![1, 3, 5, 7].includes(bits)) break
      s.flags[t.id] = bits
    }
  return s
}
export function validStage(g: Session) {
  const t = stageById(g.stage)
  if (!t) return
  const map = cityBoard(t.city)
  if (
    g.board === map.id &&
    g.s.map.id === map.id &&
    g.humans.length === 1 &&
    g.humans[0] === t.side + '1' &&
    g.s.settings.runners === map.settings.runners &&
    g.s.settings.hunters === map.settings.hunters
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
  hero?: CardResult
}
export function starReward(bits: number): Supplies {
  return {
    tickets: (bits & 1 ? 3 : 0) + (bits & 4 ? 2 : 0),
    manuals: (bits & 1 ? 4 : 0) + (bits & 2 ? 3 : 0),
    chips: (bits & 1 ? 1 : 0) + (bits & 4 ? 1 : 0),
  }
}
export const trainingPrize: Supplies = { tickets: 5, manuals: 3, chips: 1 }
export function settleStage(
  story: Story,
  heroes: Heroes,
  g: Session,
): { story: Story; heroes: Heroes; report?: StoryReport } {
  const stage = validStage(g)
  if (!g.s.winner || g.s.phase !== 'end' || !stage || !unlocked(story, stage)) return { story, heroes }
  const goals = objectives(g)
  const earned = goals[0].done ? 1 + (goals[1].done ? 2 : 0) + (goals[2].done ? 4 : 0) : 0
  const previous = story.flags[stage.id] ?? 0
  const added = earned & ~previous
  const report: StoryReport = { id: stage.id, earned, added }
  if (!added) return { story, heroes, report }
  const loot = supply(heroes, starReward(added))
  let updated = loot
  if (added & 1) {
    const { next, result } = grantHero(loot, stage.reward)
    updated = next
    report.hero = result
  }
  return {
    story: { ...story, flags: { ...story.flags, [stage.id]: previous | added } },
    heroes: updated,
    report,
  }
}
