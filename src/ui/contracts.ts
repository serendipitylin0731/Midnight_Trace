import { cityBoard } from '../maps/catalog'
import type { BoardMap, GameState, Mode, Player, Side } from '../game/types'
import { baseLine } from '../game/rail'
import { destinations } from '../game/planner'
import type { Footage, TravelStep } from './review'

// Commissions are post-game collectibles. They do not enter a player's
// observation, the game engine, or its random streams.
interface Journey {
  p: Player
  trips: TravelStep[]
  lines: Set<string>
  winner: GameState['winner']
  map: BoardMap
}
type Goal = {
  text: string
  target: number
  services?: string[]
  value: (journey: Journey) => number
}
export type Contract = {
  id: string
  city: string
  side: Side
  name: string
  goals: [Goal, Goal]
  mode?: Mode
}
function check(text: string, test: (j: Journey) => boolean): Goal {
  return { text, target: 1, value: (j) => Number(test(j)) }
}
function count(key: keyof Player['stats'], target: number, text: string): Goal {
  return { text, target, value: ({ p }) => p.stats[key] }
}
const escape = check('亲自撤离', ({ p }) => p.escaped)
const win = check('本方获胜', ({ winner, p }) => winner === p.side)
const catchOne = count('catches', 1, '亲自抓获 1 人')
const stamps = check('取得通行证', ({ p }) => p.ticket)
const lock = (n: number) => count('locks', n, '扫描有信号 ' + n + ' 次')
const cards = (n: number) => count('cards', n, '打出 ' + n + ' 张道具')
const changes = (n: number) => count('changes', n, '完成 ' + n + ' 次换线')
const skills = (n: number) => count('skills', n, '施放 ' + n + ' 次技能')
const travel = (n: number) => count('stops', n, '累计行进 ' + n + ' 站')
const gifts = (n: number) => count('finds', n, '领取 ' + n + ' 次机会')
const sprint = (n: number): Goal => ({
  text: '单次行进 ' + n + ' 站',
  target: n,
  value: ({ trips }) => Math.max(0, ...trips.map((t) => t.stops.length - 1)),
})
const variety = (n: number): Goal => ({
  text: '乘坐 ' + n + ' 条不同线路',
  target: n,
  value: ({ lines }) => lines.size,
})
const transfer = check('单次行程中途换线', ({ trips }) =>
  trips.some((t) => new Set(t.lines.map(baseLine)).size >= 2),
)
const late = check('第 4 轮起亲自撤离', ({ p }) => p.escaped && p.retiredAt >= 4)
const ride = (text: string, ...ids: string[]): Goal => ({
  ...check('乘坐' + text, ({ lines }) => ids.some((id) => lines.has(id))),
  services: ids,
})
const star: Goal = {
  ...check('经过一座 7 号线环线站', ({ map, trips }) => {
    const stops = map.lines.find((l) => l.service === 'orbit')?.stops ?? []
    return trips.some((t) => t.stops.slice(1).some((n) => stops.includes(n)))
  }),
  services: ['7'],
}
function request(city: string, side: Side, name: string, a: Goal, b: Goal): Contract {
  return { city, id: city + '-' + side, side, name, goals: [a, b], mode: cityBoard(city).mode }
}

export const contracts: Contract[] = [
  request('shanghai', 'runner', '浦江跳板', transfer, escape),
  request('shanghai', 'hunter', '环线收网', ride(' 4 号线', '4'), catchOne),
  request('guangzhou', 'runner', '珠江夜渡', changes(1), late),
  request('guangzhou', 'hunter', '羊城回声', ride(' 3 或 11 号线', '3', '11'), lock(1)),
  request('beijing', 'runner', '双环信使', ride(' 2 或 10 号线', '2', '10'), win),
  request('beijing', 'hunter', '京城调度', changes(3), lock(1)),
  request('shenzhen', 'runner', '湾岸快递', ride(' 2/8 或 11 号线', '2/8', '11'), travel(10)),
  request('shenzhen', 'hunter', '疾行坐标', sprint(5), lock(1)),
  request('chengdu', 'runner', '天府绕城', star, escape),
  request('chengdu', 'hunter', '蓉城哨兵', ride(' 7、18 或 19 号线', '7', '18', '19'), skills(2)),
  request('chongqing', 'runner', '穿楼过江', ride(' 2 或 3 号线', '2', '3'), escape),
  request('chongqing', 'hunter', '山城折返', changes(2), catchOne),
  request('hangzhou', 'runner', '钱塘通票', ride(' 3 或 19 号线', '3', '19'), stamps),
  request('hangzhou', 'hunter', '西湖暗号', cards(2), lock(1)),
  request('wuhan', 'runner', '三镇奇遇', gifts(2), cards(2)),
  request('wuhan', 'hunter', '江城巡线', ride(' 2、4 或 12 号线', '2', '4', '12'), win),
  request('nanjing', 'runner', '金陵远道', sprint(5), escape),
  request('nanjing', 'hunter', '换乘密令', transfer, skills(2)),
  request('xian', 'runner', '城郭留影', ride(' 8 号线', '8'), gifts(1)),
  request('xian', 'hunter', '长安夜巡', travel(12), win),
  request('changsha', 'runner', '橘洲来信', ride(' 2 号线或长株潭城际', '2', '长株潭'), skills(2)),
  request('changsha', 'hunter', '湘江磁迹', ride('长沙磁浮快线', 'S2'), lock(1)),
  request('zhengzhou', 'runner', '中原交汇', variety(3), escape),
  request('zhengzhou', 'hunter', '枢纽接应', gifts(1), catchOne),
  request('suzhou', 'runner', '姑苏借道', stamps, variety(3)),
  request('suzhou', 'hunter', '园林伏线', ride(' 1 或 5 号线', '1', '5'), lock(1)),
  request('tianjin', 'runner', '津门补给', cards(3), win),
  request('tianjin', 'hunter', '海河听潮', lock(1), skills(2)),
  request('qingdao', 'runner', '海湾跳岛', sprint(6), win),
  request('qingdao', 'hunter', '岛城望灯', ride(' 1 或 3 号线', '1', '3'), catchOne),
  request('ningbo', 'runner', '甬江市域', ride(' 10 或 12 号线', '10', '12'), travel(12)),
  request('ningbo', 'hunter', '港城追缉', variety(3), catchOne),
  request('shijiazhuang', 'runner', '解放广场来客', ride(' 1 号线', '1'), escape),
  request('shijiazhuang', 'hunter', '三角布防', variety(2), win),
  request('xuzhou', 'runner', '彭城接驳', transfer, escape),
  request('xuzhou', 'hunter', '东站回转', ride(' 1 或 6 号线', '1', '6'), skills(1)),
  request('wuxi', 'runner', '锡澄旅客', ride(' 1 号线或市域 S1', '1', 'S1'), travel(8)),
  request('wuxi', 'hunter', '蠡湖追影', ride(' 4 号线', '4'), cards(2)),
  request('nanning', 'runner', '邕江两岸', changes(1), escape),
  request('nanning', 'hunter', '绿城守望', variety(2), gifts(1)),
  request('nanchang', 'runner', '赣江通票', stamps, escape),
  request('nanchang', 'hunter', '豫章信使', ride(' 1 或 2 号线', '1', '2'), win),
]
export function localContract(map: BoardMap, side: Side) {
  return contracts.find((c) => c.side === side && map.id === c.city + '-' + (map.mode ?? 'full'))
}
export function progress(contract: Contract, s: GameState, p: Player, history?: Footage) {
  const slot = s.players.indexOf(p)
  const active =
    slot >= 0 && localContract(s.map, p.side) === contract && (!contract.mode || contract.mode === s.map.mode)
  // Pure platform switches and unrealized legs beyond a capture do not count as rides.
  const trips = history?.steps.filter((t) => t.turn === slot && t.stops.length > 1) ?? []
  const lines = new Set(trips.flatMap((t) => t.lines.map(baseLine)))
  const marks = contract.goals.map((g) => {
    const value = active ? g.value({ p, trips, lines, winner: s.winner, map: s.map }) : 0
    return { text: g.text, done: value >= g.target, value: Math.min(g.target, value), target: g.target }
  })
  return { active, marks, completed: marks.every((m) => m.done) }
}

// Work from the same public timetable as the route planner. The nearest
// relevant stops must not depend on an adversary's position or hand.
export function directions(map: BoardMap, p: Player, modifier: number, goal: Goal) {
  const lines = map.lines.filter((l) => goal.services?.includes(baseLine(l.id)))
  const at = lines.find((l) => l.stops.includes(p.station))
  const targets = new Set(lines.flatMap((l) => l.stops))
  if (at && goal !== star) return { here: baseLine(at.id), options: [] }
  targets.delete(p.station)
  const options = destinations(map, p.station, p.line, [...targets], modifier)
    .filter((d) => d.trip)
    .slice(0, 2)
  return { here: null, options }
}
