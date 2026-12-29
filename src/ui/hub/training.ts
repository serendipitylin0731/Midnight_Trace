import { cityBoard } from '../../maps/catalog'
import { createGame, legalMoves } from '../../game/engine'
import { deployment } from '../../game/setup'
import type { Roster } from '../../game/availability'
import type { GameState } from '../../game/types'

export const openingSeed = 72103

// Each lesson fixes a small position, never a player's saved match. Station
// names, fares, dice, turn effects and victory all use the installed board.
export function trainingBoard(part: number, roster?: Roster) {
  const map = cityBoard('上海')
  const stealth = part === 1 || part === 2
  const settings = {
    ...map.settings,
    interval: 0,
    chances: 0,
    contacts: 1 as const,
    runners: 3,
    hunters: 5,
    runnerRoles: [stealth ? 'scout' : 'swift', 'guide', 'lucky'],
    hunterRoles: ['hound', 'dispatch', 'ace', 'guard', 'radar'],
    abilities: {},
  }
  const seats =
    part === 0
      ? {
          runners: ['人民广场', '静安寺', '陆家嘴'],
          hunters: deployment(map, settings, openingSeed).hunters,
        }
      : undefined
  const game = createGame(map, settings, openingSeed, seats, roster)
  game.round = [1, 2, 2, 8][part]
  game.meetings = [stealth ? '中山公园' : '豫园']
  if (part > 0) {
    game.exits = ['花桥', '封浜', '滴水湖']
    game.logs = []
    game.sightings = {}
  }
  const stops = ['人民广场', '嘉定新城', '五角场', '陆家嘴', '老西门', '虹桥火车站', '龙阳路', '徐家汇']
  if (stealth) {
    stops[0] = '南京东路'
    stops[3] = '人民广场'
  }
  if (part === 3) {
    stops[0] = '兆丰路'
    stops[1] = '滴水湖'
    stops[2] = '中山公园'
  }
  if (part > 0) for (const [i, p] of game.players.entries()) p.station = stops[i]
  const actor = game.players[0]
  actor.line = part === 3 ? '11B' : stealth ? '10A' : '2'
  // Three private training snapshots deliberately start at later turns.
  if (part === 1) {
    game.chances = ['豫园']
    game.sites = { 豫园: 'market' }
  } else if (part === 2) {
    game.turn = game.settings.runners
    actor.station = '豫园'
    actor.hidden = true
    game.intel.echoes = [{ station: '南京东路', kind: 'decoy', through: 3, path: [] }]
    game.intel.energy = 6
    game.players[game.turn + 1].line = '10A'
  } else if (part === 3) {
    actor.visits = ['豫园']
    game.players[1].escaped = true
    game.players[1].visits = ['豫园']
    game.players[1].retiredAt = 6
    game.players[2].captured = true
    game.players[2].retiredAt = 7
    game.exits = game.exits.filter((n) => n !== '滴水湖')
  }
  // The first random number of stream 0 rolls a 2 on the Shanghai D4.
  // Stream 1 gives the same fixed 2 on the hunter D3.
  game.seed = part === 2 ? 1 : 0
  return game
}

export function itinerary(game: GameState, part: number) {
  const to = ['豫园', '豫园', '南京东路', '花桥'][part]
  const mid = ['南京东路', '豫园', '豫园', '光明路'][part]
  return legalMoves(game).find((m) => m.to === to && m.path[0] === mid)
}

// UI steps let the original component handle the click. Map steps wait for
// its actual selection. Only an accepted engine action advances a turn.
export type Instruction = {
  action:
    | 'seat'
    | 'specialist'
    | 'equip'
    | 'confirm'
    | 'lock'
    | 'deploy'
    | 'assign'
    | 'depart'
    | 'roll'
    | 'hand'
    | 'transfer'
    | 'use'
    | 'skill'
    | 'cast'
    | 'decoy'
    | 'route'
    | 'move'
    | 'market'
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

const roll = (title: string, detail: string): Instruction => ({
  action: 'roll',
  title,
  detail,
  target: '.action .primary.big',
})
const route = (station: string, detail: string): Instruction => ({
  action: 'route',
  title: '点选' + station + '站',
  detail,
  target: '[data-stop="' + station + '"] .station-hit',
  station,
})
const move = (title: string, detail: string): Instruction => ({
  action: 'move',
  title,
  detail,
  target: '.picked button.go',
})
const done = (title: string, detail: string): Instruction => ({
  action: 'done',
  title,
  detail,
  target: '.finish-lesson',
})
const hand: Instruction = {
  action: 'hand',
  title: '打开道具栏',
  detail: '点「道具」查看手牌。每人最多持有三张，每次行动可以用一张。',
  target: '.quick-panel .show-hand',
  ui: true,
}

export const instructions: Instruction[][] = [
  [
    {
      action: 'seat',
      title: '打开你的席位',
      detail: '你在夜渡盟 01 席，目标是从外围撤离。双方秘密编队，点自己的席位选择特员和技能。',
      target: '.blind-seat[data-seat="runner1"]',
      ui: true,
    },
    {
      action: 'specialist',
      title: '选择飞影',
      detail: '飞影擅长赶路。特员自带被动技能，主动技能可以在出发前挑选。',
      target: '[data-cast="swift"]',
      ui: true,
    },
    {
      action: 'equip',
      title: '带上折光步',
      detail: '点选「折光步」。每场只能带一项主动技能，A级及以上特员可通过升级解锁更多选择。',
      target: '[data-ability="swift"]',
      ui: true,
    },
    {
      action: 'confirm',
      title: '确认装配',
      detail: '在特员档案用同名卡激活搭档特性，下一席来自对应组织时生效。确认后回到本队阵容。',
      target: '.dialog-foot .primary',
      ui: true,
    },
    {
      action: 'lock',
      title: '锁定本队阵容',
      detail: '夜渡盟 3 人负责撤离，巡轨署 5 人负责拦截。锁定后，双方分别在自己的候选区域选站。',
      target: '.blind-lock .primary',
      ui: true,
    },
    {
      action: 'deploy',
      title: '点选人民广场',
      detail: '夜渡盟从中心区出发，巡轨署从外围出发。地图上的亮点是本队候选站。',
      target: '[data-chart-stop="人民广场"]',
      station: '人民广场',
    },
    {
      action: 'assign',
      title: '把飞影部署到这里',
      detail: '人民广场能换乘多条线路。同一站只能部署一名队员。',
      target: '.birth-site button',
      ui: true,
    },
    {
      action: 'depart',
      title: '锁定落点并出发',
      detail: '队友已经就位。开局后你能看见巡轨署全员，对方要靠视野和情报找你。',
      target: '.blind-lock .primary',
    },
    roll('掷骰获得行动点', '轮到飞影了。掷骰看看能走多远，沿途要避开红色的巡轨署特员。'),
    hand,
    {
      action: 'transfer',
      title: '还差 1 点，找换乘卡',
      detail: '你有 2 点。去豫园要坐两站，在南京东路换线还需 1 点。点开换乘卡。',
      target: '[data-card="transfer"]',
      ui: true,
    },
    {
      action: 'use',
      title: '免掉这次换乘费',
      detail: '打出换乘卡，首次付费换线免费。每站的换乘费取决于通道距离。',
      target: '.item-detail .primary',
    },
    route('豫园', '蓝色菱形是联络站。点它预览路线，可以少走几站，也可以在途中换线。'),
    move('经南京东路换乘', '从 2 号线换到 10 号线，共用 2 点。确认前往豫园，停靠才能完成联络。'),
    done('飞影已完成联络', '每名夜渡盟特员都要各自完成联络任务。下一节用隐身和假人甩开巡轨署。'),
  ],
  [
    roll('夜猫被盯上了', '夜猫在南京东路。巡轨署靠近时能发现站内信号。先掷骰，再想办法脱身。'),
    {
      action: 'skill',
      title: '查看夜行衣',
      detail: '主动技能从第 2 轮起可用。点开夜行衣，看看它的效果和冷却时间。',
      target: '.skill-launch',
      ui: true,
    },
    {
      action: 'cast',
      title: '发动夜行衣',
      detail: '夜猫会在移动后隐身。技能不占道具次数，这次还能再用一张卡。',
      target: '.dialog-foot .primary',
    },
    hand,
    {
      action: 'decoy',
      title: '点开全息假人',
      detail: '巡轨署会追着信号走。用假人在出发站留下线索，掩护真身离开。',
      target: '[data-card="decoy"]',
      ui: true,
    },
    {
      action: 'use',
      title: '把假人留在南京东路',
      detail: '假人会发出一个信号，持续到下一轮结束。打出这张卡。',
      target: '.item-detail .primary',
    },
    route('豫园', '紫色标记是机会站。停靠后可能获得道具，也可能遇到事件或需要做出选择。'),
    move('只走一站', '这次用 1 点就够了。隐身能避开视野和扫描，巡轨署经过你所在的站仍会抓到你。'),
    {
      action: 'market',
      title: '领取重掷卡',
      detail: '机会站开启了交换窗口。选第一张卡，留到骰面不理想时再用。',
      target: '.station-story .story-choice',
    },
    done('夜猫隐身，假人留下', '真身停在豫园，假人还在南京东路。现在换到巡轨署视角，看看他们能收到什么情报。'),
  ],
  [
    roll('换到猎犬的视角', '猎犬有 2 站视野。蓝环内的橙色叹号表示有信号，身份和人数未知。掷骰后可以扫描。'),
    {
      action: 'scope',
      title: '打开区域扫描',
      detail: '从第 2 轮起可以放弃整次移动换取情报。扫描会消耗团队共享的情报点。',
      target: '.probe-control .probe',
    },
    {
      action: 'center',
      title: '把圆心放在南京东路',
      detail: '猎犬能在 5 站内放圈。蓝环标出可选圆心，绿色区域是实际扫描范围。',
      target: '.scan-plot [data-chart-stop="南京东路"]',
      station: '南京东路',
    },
    {
      action: 'review',
      title: '核对扫描代价',
      detail: '小圈覆盖南京东路、豫园等站。点亮起的按钮核对代价。线路监听只覆盖一段。',
      target: '.scan-commit[data-armed="false"] .primary',
      ui: true,
    },
    {
      action: 'scan',
      title: '确认扫描',
      detail: '放弃移动并花费 3 点情报。全队第 4 轮才能再扫，猎犬本人要等到第 5 轮。',
      target: '.scan-commit[data-armed="true"] .primary',
    },
    {
      action: 'receipt',
      title: '圈内有 1 个信号',
      detail: '报告只给总数。假人算一个信号，隐身者不计。收起报告换人。',
      target: '.scan-receipt .primary',
    },
    roll('调度员接班', '全队扫描仍在冷却。调度员在老西门，沿 10 号线就能穿过两个可疑车站。'),
    route('南京东路', '沿途会经过豫园。巡轨署途中经过夜渡盟队员所在的站就能抓到对方，即使目标已隐身。'),
    move('沿线拦截', '确认出发。一旦途中抓到人，巡轨署特员就会在抓捕站提前下车。'),
    done('在豫园截获夜猫', '调度员提前下车了。刚才的信号来自南京东路的假人，夜猫本人藏在豫园。'),
  ],
  [
    roll('夜渡盟最后一人', '一名队友已撤离，另一名被捕。你已完成联络，正站在 11 号线兆丰路站。掷骰冲线。'),
    route('花桥', '金色标记是本局开放的出口。每局的出口会变化，用过的出口会关闭。'),
    move('经光明路撤离', '在花桥停靠就能撤离。同队三人中需要两人成功，你这一趟将决定胜负。'),
    done('多数突围', '三人中两人成功撤离，夜渡盟获胜。恰好一半撤离算平局，不足一半时巡轨署获胜。'),
  ],
]
