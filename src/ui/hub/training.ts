import { cityBoard } from '../../maps/catalog'
import { createGame, legalMoves } from '../../game/engine'
import type { GameState } from '../../game/types'

// Each lesson fixes a small position, never a player's saved match. Station
// names, fares, dice, turn effects and victory all use the installed board.
export function trainingBoard(part: number) {
  const map = cityBoard('上海')
  const stealth = part === 1 || part === 2
  const game = createGame(
    map,
    {
      ...map.settings,
      interval: 0,
      chances: 0,
      contacts: 1,
      runners: 3,
      hunters: 5,
      runnerRoles: [stealth ? 'scout' : 'swift', 'guide', 'lucky'],
      hunterRoles: ['hound', 'dispatch', 'ace', 'falcon', 'radar'],
      abilities: {},
    },
    72103,
  )
  game.round = [1, 2, 2, 8][part]
  game.meetings = [stealth ? '中山公园' : '豫园']
  game.exits = ['花桥', '封浜', '滴水湖']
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
  for (const [i, p] of game.players.entries()) p.station = stops[i]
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

export type Instruction = {
  title: string
  detail: string
  action:
    | 'deploy'
    | 'roll'
    | 'choice'
    | 'transfer'
    | 'skill'
    | 'decoy'
    | 'route'
    | 'move'
    | 'market'
    | 'scope'
    | 'scan'
    | 'done'
  station?: string
  answers?: [string, string]
  correct?: number
  reason?: string
}
export const instructions: Instruction[][] = [
  [
    {
      action: 'deploy',
      title: '选一个起点',
      detail: '你是逃跑者。开局时双方先盲选阵容，再从各自区域秘密选站。请点亮中心区的人民广场。',
      station: '人民广场',
    },
    {
      action: 'roll',
      title: '掷骰获得行动点',
      detail: '红色是追踪者。你能看见他们，不能经过他们所在的站。轮到你时先掷骰，这次训练固定掷出 2。',
    },
    {
      action: 'choice',
      title: '先算一下车费',
      detail: '沿 2 号线到南京东路，换 10 号线到豫园。两站各要 1 点，途中换乘再付 1 点。共需多少点？',
      answers: ['2 点', '3 点'],
      correct: 1,
      reason: '还要加 1 点换乘费。不同站点的换乘费可能不同。',
    },
    {
      action: 'transfer',
      title: '差一点就能到',
      detail: '只有 2 点。打出换乘卡，可免本次行程第一次付费换线的费用。每次行动至多使用一张道具。',
    },
    {
      action: 'route',
      title: '在途中换乘',
      detail: '现在两点就够了。直接点击蓝色联络站「豫园」预览行程。你可以少走，也可以原地等候。',
      station: '豫园',
    },
    {
      action: 'move',
      title: '核对路线，再出发',
      detail: '在南京东路自动换乘，这次不扣点。联络站必须停靠才算，光是路过不行。',
    },
    {
      action: 'done',
      title: '联络成功',
      detail: '本次联络已记在飞影名下。正式对局中，每名逃跑者都要独立完成地图要求，才能去出口撤离。',
    },
  ],
  [
    {
      action: 'roll',
      title: '甩掉追踪',
      detail:
        '第 2 轮，夜猫从南京东路出发。你看得见所有追踪者，身边的追踪者也能发现本站有信号，先想办法隐身。',
    },
    {
      action: 'skill',
      title: '发动主动技能',
      detail:
        '夜猫的被动要求本轮不用道具。今天我们还要放假人，先发动「夜行衣」，保证移动后隐身。主动技能有冷却。',
    },
    {
      action: 'decoy',
      title: '给对手留个假目标',
      detail: '技能和道具可以在同一次行动里各用一次。打出假人卡，在出发站留下可被探测的信号。',
    },
    {
      action: 'route',
      title: '前往机会站',
      detail: '假人留在南京东路。点豫园，前往紫色的交换窗口。机会站可能提供道具、选择或随机事件。',
      station: '豫园',
    },
    {
      action: 'move',
      title: '把真假信号分开',
      detail: '本次只走 1 站。移动结束后，技能会把你从探测数字中隐藏，但不会阻止追踪者经过本站时抓人。',
    },
    {
      action: 'market',
      title: '挑一个奖励',
      detail: '你停在了机会站。选一张道具或换成下一次的额外点数。这里的选择只在教学中生效。',
    },
    {
      action: 'done',
      title: '真身隐去，假人留下',
      detail: '夜猫已隐身，假人一直保留到下一轮结束。换到追踪者视角，再看看这两样东西如何影响扫描。',
    },
  ],
  [
    {
      action: 'roll',
      title: '换到追踪者视角',
      detail:
        '你有 2 站个人视野。蓝环标出近处站点，橙色叹号表示有信号。南京东路亮了，能看见信号，无法判断身份和人数。',
    },
    {
      action: 'scope',
      title: '准备放圈',
      detail:
        '第 2 轮起掷骰后可放弃移动，用 3 点共享情报扫个小圈。你能在 5 站内选中心，换乘不多算站数。线路监听也有这个限制。',
    },
    {
      action: 'scan',
      title: '选择扫描区域',
      detail: '扫描图的蓝环标出可选中心。先试试花桥，再选南京东路，让绿色范围同时覆盖南京东路和豫园。',
    },
    {
      action: 'choice',
      title: '报告是 1 个信号',
      detail: '本次行动结束。队伍第 4 轮可再探测，刚才的追踪者要等到第 5 轮。现在能确定圈内有一名逃跑者吗？',
      answers: ['一定有一人', '可能是假人'],
      correct: 1,
      reason: '隐身者不计入报告，假人会加 1。这个数字不能直接当成人数。',
    },
    {
      action: 'roll',
      title: '换另一名队员行动',
      detail: '第二名追踪者已在老西门。全队探测冷却中，沿 10 号线穿过两个可疑车站，比等在终点更有机会。',
    },
    {
      action: 'route',
      title: '选择拦截线路',
      detail: '点击南京东路，计划先经过豫园。追踪者只要经过逃跑者所在站就会抓住对方，即便对方隐身。',
      station: '南京东路',
    },
    {
      action: 'move',
      title: '执行拦截',
      detail: '目标是南京东路。途中如有抓捕，行程立即终止。探测给你线索，实际行动才会抓到人。',
    },
    {
      action: 'done',
      title: '在豫园截获夜猫',
      detail:
        '追踪者提前在豫园下车。上一份报告里的 1 个信号，来自南京东路的假人。隐身可以骗过探测，不能穿过对手。',
    },
  ],
  [
    {
      action: 'roll',
      title: '轮到你冲线',
      detail: '回到逃方。三名队员中，一人已撤离，一人被捕。你已完成联络，现在站在 11 号线兆丰路站。',
    },
    {
      action: 'route',
      title: '找到本局开放的出口',
      detail: '点亮金色的花桥站。本局有多个撤离点，用过一个就关闭一个。重开会重新选取出口。',
      station: '花桥',
    },
    {
      action: 'move',
      title: '沿 11 号线撤离',
      detail: '经过光明路，到花桥停靠。每个出口只能使用一次，多人撤离要提前分配不同的终点。',
    },
    {
      action: 'choice',
      title: '两人撤离，一人被捕',
      detail: '本局 3 名逃跑者里有 2 人撤离。过半逃方胜，正好一半是平局，不足一半追方胜。这局的结果是？',
      answers: ['逃方获胜', '平局'],
      correct: 0,
      reason: '三个人里撤离两人，已经超过一半。若四人撤离两人才是平局。',
    },
    {
      action: 'done',
      title: '多数突围',
      detail: '你让第二名队员顺利出站。正式对局将根据每座城市的规则和你的主线目标分别结算。第 1 章等你出发。',
    },
  ],
]
