import { scanCost } from '../../game/intel'
import { cityBoard } from '../../maps/catalog'
import { createGame, legalMoves } from '../../game/engine'
import type { Roster } from '../../game/availability'
import type { GameState } from '../../game/types'
import type { RouteKind } from '../RouteIcon'

// Each exercise isolates one mechanic on the real network. The camera and
// the accepted ride use the same route; costs and arrival use normal rules.
const lessonCost = scanCost(cityBoard('上海'))
export const trips = [
  ['人民广场', '南京东路'],
  ['南京东路', '豫园'],
  ['人民广场', '南京东路', '豫园'],
  ['南京东路', '豫园'],
  ['南京东路', '豫园'],
  ['人民广场', '南京东路'],
  ['安亭', '兆丰路', '光明路'],
  ['光明路', '花桥'],
]
export const lessonMarks: Partial<Record<number, RouteKind>> = { 1: 'meeting', 6: 'stamp', 7: 'exit' }

export function trainingBoard(part: number, roster?: Roster) {
  const city = cityBoard('上海')
  const map = part === 6 ? { ...city, mode: 'relay' as const } : city
  const role = part === 3 ? 'scout' : part === 4 ? 'tide' : 'swift'
  const game = createGame(
    map,
    {
      ...map.settings,
      interval: 0,
      chances: 0,
      contacts: 1,
      runners: 3,
      hunters: 5,
      hunterDie: 3,
      runnerRoles: [role, 'guide', 'lucky'],
      hunterRoles: ['hound', 'dispatch', 'ace', 'guard', 'radar'],
      abilities: {},
    },
    72103,
    undefined,
    roster,
  )
  game.round = [1, 1, 1, 4, 1, 2, 5, 8][part]
  game.meetings = [part === 1 || part >= 6 ? '豫园' : '中山公园']
  game.exits = ['花桥', '封浜', '滴水湖']
  game.initialExits = game.exits.slice()
  game.logs = []
  game.sightings = {}
  game.ops = { now: null, next: null, shift: null, checkpoints: part === 6 ? ['兆丰路'] : [] }
  const stops = [
    trips[part][0],
    '嘉定新城',
    '五角场',
    '徐家汇',
    '虹桥火车站',
    '世纪大道',
    '龙阳路',
    '中山公园',
  ]
  if (part === 5) {
    game.turn = game.settings.runners
    stops[game.turn] = '人民广场'
    stops[0] = '南京东路'
    game.sightings.runner1 = { round: 1, station: '豫园', line: null, origin: true }
    game.intel.energy = 6
  }
  for (const [i, p] of game.players.entries()) p.station = stops[i]
  const actor = game.players[game.turn]
  actor.line = part >= 6 ? '11B' : actor.station === '人民广场' ? '2' : '10A'
  if (part >= 6) actor.visits = ['豫园']
  if (part === 7) {
    Object.assign(game.players[1], { escaped: true, visits: ['豫园'], station: '滴水湖', retiredAt: 6 })
    Object.assign(game.players[2], { captured: true, retiredAt: 7 })
    game.exits = game.exits.filter((n) => n !== '滴水湖')
  }
  game.seed = part === 2 ? 1 : part === 5 ? 2 : 0
  return game
}

export function itinerary(game: GameState, part: number) {
  const path = trips[part].slice(1)
  return legalMoves(game).find((m) => m.path.length === path.length && path.every((n, i) => m.path[i] === n))
}

export type Instruction = {
  action:
    | 'roll'
    | 'hand'
    | 'use'
    | 'skill'
    | 'cast'
    | 'decoy'
    | 'route'
    | 'move'
    | 'scope'
    | 'center'
    | 'review'
    | 'scan'
    | 'receipt'
    | 'done'
  title: string
  detail: string
  target: string
  ui?: boolean
  station?: string
}

const roll = (detail: string): Instruction => ({
  action: 'roll',
  title: '点「掷骰子」',
  detail,
  target: '.action .primary.big',
})
const route = (part: number, detail: string): Instruction => {
  const station = trips[part].at(-1)!
  return {
    action: 'route',
    title: '点地图上的「' + station + '」',
    detail,
    target: '[data-stop="' + station + '"] .station-hit',
    station,
  }
}
const move = (detail: string): Instruction => ({
  action: 'move',
  title: '点「前往」确认路线',
  detail,
  target: '.picked button.go',
})
const done = (title: string, detail: string): Instruction => ({
  action: 'done',
  title,
  detail,
  target: '.finish-lesson',
})

export const instructions: Instruction[][] = [
  [
    roll('你在人民广场。骰子决定这回合有多少行动点。'),
    route(0, '你有 2 点。相邻一站只用 1 点，剩下的点可以不用。'),
    move('先看高亮的路线。确认后，飞影才会坐车过去。'),
    done('你到南京东路了', '用 1 点走了 1 站。以后也可以提前下车，选好落点再确认。'),
  ],
  [
    roll('看一眼地图上的蓝色菱形。那是接头人等你的地方。'),
    route(1, '豫园距你一站。把它选为这次的终点。'),
    move('联络要停在蓝色菱形上。只从这里经过，接头人可等不到你。'),
    done('联络成功', '飞影停在豫园，完成了自己的联络。队友也要各自停站。'),
  ],
  [
    roll('这次要坐两站。去豫园的路上，得在南京东路换到 10 号线。'),
    route(2, '直接点终点，系统会帮你找出中途换线的路线。'),
    move('坐两站用 2 点，换线再用 1 点，正好 3 点。'),
    done('一次行动，坐了两条线', '换乘不用等下一轮。不同车站的换乘费不同，确认前可以在路线里查看。'),
  ],
  [
    roll('这次操作夜猫。先掷骰，再用隐身技能。'),
    {
      action: 'skill',
      title: '点技能「夜行衣」',
      detail: '打开技能说明，先看效果再决定是否发动。',
      target: '.skill-launch',
      ui: true,
    },
    {
      action: 'cast',
      title: '发动「夜行衣」',
      detail: '现在发动，等夜猫下车后，巡轨署就扫不到夜猫了。',
      target: '.dialog-foot .primary',
    },
    route(3, '选一站外的豫园，带着隐身效果离开。'),
    move('确认前往豫园。夜猫到站时就会隐身。'),
    done('夜猫已经隐身', '隐身能避开扫描。巡轨署经过夜猫所在的站时，仍然能抓到夜猫。'),
  ],
  [
    roll('暗潮的天赋自带一张全息假人。先掷骰，准备在出发站留下假信号。'),
    {
      action: 'hand',
      title: '点「道具」',
      detail: '打开暗潮的手牌。',
      target: '.quick-panel .show-hand',
      ui: true,
    },
    {
      action: 'decoy',
      title: '点「全息假人」',
      detail: '假人会留在你现在所在的南京东路。',
      target: '[data-card="decoy"]',
      ui: true,
    },
    {
      action: 'use',
      title: '点「使用道具」',
      detail: '巡轨署扫描这里时，假人也会被算作一个信号。',
      target: '.item-detail .primary',
    },
    route(4, '把假人留在这里，暗潮本人去豫园。'),
    move('乘一站到豫园，把真假信号分开。'),
    done('假人留在了南京东路', '暗潮本人到了豫园。对手在南京东路扫到信号，也不能确定那里有人。'),
  ],
  [
    roll('猎犬在人民广场。对方从豫园出发，现在可能已经换站了。'),
    {
      action: 'scope',
      title: '打开「区域扫描」',
      detail: `这回合有 3 点。扫描用 ${lessonCost} 点，还能留 ${3 - lessonCost} 点追过去。`,
      target: '.probe-control .probe',
    },
    {
      action: 'center',
      title: '点「南京东路」放圈',
      detail: '蓝环内可以选圆心。选好后，绿色区域就是能查到的范围。',
      target: '.scan-plot [data-chart-stop="南京东路"]',
      station: '南京东路',
    },
    {
      action: 'review',
      title: '点「核对消耗」',
      detail: '放圈预览免费。现在看看确认扫描要花什么。',
      target: '.scan-commit[data-armed="false"] .primary',
      ui: true,
    },
    {
      action: 'scan',
      title: '确认扫描',
      detail: `这次小圈要用 ${lessonCost} 点行动点和 3 点团队情报。`,
      target: '.scan-commit[data-armed="true"] .primary',
    },
    {
      action: 'receipt',
      title: '圈内有 1 个信号',
      detail: '报告只告诉你总数。收起报告，去附近找人。',
      target: '.scan-receipt .primary',
    },
    route(5, `还剩 ${3 - lessonCost} 点。南京东路离你一站，去那里试试。`),
    move('猎犬亲自到站，才能确认信号是不是夜渡盟的人。'),
    done('扫描后，猎犬追上了飞影', '扫描只查范围。只要还有行动点，同一名特员就能继续追。'),
  ],
  [
    roll('你在安亭。绿色车票标在兆丰路，这次要从那里经过。'),
    route(6, '点更远的光明路。看路线是不是穿过了绿色车票。'),
    move('安亭 → 兆丰路 → 光明路。途中经过兆丰路就能验票。'),
    done('验票成功', '飞影在光明路下车，经过兆丰路时就已验票。记住，联络要停，验票经过即可。'),
  ],
  [
    roll('一名队友已经撤离，一名被捕。你在光明路，距离出口只差一站。'),
    route(7, '金色箭头是开放的出口。选花桥作为终点。'),
    move('停在花桥就能撤离，你会是队里第二个出去的人。'),
    done('两人撤离，夜渡盟获胜', '3 人中有 2 人撤离，超过一半就获胜。只逃出 1 人还不够。'),
  ],
]
