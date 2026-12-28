import { readFile, writeFile } from 'node:fs/promises'
import { boards, modeIds, modes } from '../src/maps/catalog'
import { roles } from '../src/game/roles'
import { abilities, equipped } from '../src/game/abilities'
import type { Mode, Settings, Side } from '../src/game/types'

const tips: Record<Mode, string[]> = {
  full: [
    '第一次玩可以从这里开始。全网追逃支持小队、标准和大队三套人数预设。偶数逃方可能打平。小队为 2 逃 3 追，大队为 4 逃 6 追。下表为标准规模。',
    '开局先把地图缩到全网，分别看几个出口的方向。只盯着最近的一站，可能和队友争同一个一次性出口。追方分散到相邻的换乘站，可以从不同方向缩小候选范围。',
  ],
  express: [
    '每次换线的基础费用减 1，最低 0。原本要 1 点的换乘可以把点数全用在乘车上。免费换乘不会消耗免票次数。一次行动中真正切换两次或以上线路，技能冷却缩短 1 轮。游戏按线路计算换线，同号线的支线不刷次数。',
    '机会站约为全网追逃的 1.24 倍，每两轮刷新。选择终点后查看不同的到达线路。两条同价走法，下一轮接出的方向也可能不同。',
  ],
  night: [
    '第 4 轮开始，每隔 3 轮换一次出口，通常替换两处，候补不足时减少。可提前看到要关闭和将开放的站。如果先从即将关闭的出口撤离，该出口配对的候补也会被取消。使用过的出口永久退出抽签。',
    '每轮确认目标前先看改道时间。即将关闭的站若赶不上，可以先向两条路线共用的换乘站移动。追方出动前也要看新开的出口。',
  ],
  relay: [
    '验票站从距棋盘中心 3–7 站的候选站抽出，优先分散在换乘站和各出生区附近，目标数量为 10–15 个。验票站经过即可领证，联络站仍需停靠。若已完成联络，可以在同一次行动中经由验票站抵达黄色出口。',
    '每名逃跑者都要独立验票。首次验票会给仍在场的下一位队友一次换乘优惠。具体领证情况只有本队知道。提前到达出口但未验票不会撤离，追方可以在这里抓人。',
  ],
  orbit: [
    '在各城线网外叠加一条明示为虚构的双向环线。按多个方位挑选彼此分散、适合换乘的车站。一次连续乘坐 1–3 站需 1 点，4–6 站需 2 点。换入星环仍须支付该站的换乘费。',
    '推荐每人完成两处联络，选点时留意最短间距。星环可以跨越大片城区。追方可借此转向另一侧的扫描区，逃方也可转向无人看守的支线。乘坐和途经是两种条件，个人委托若要求乘坐，必须至少跨过一站。具体环线站序见[棋盘交路总表](full-regions.md)。',
  ],
}
const out = [
  '# 五种赛制和开局参数',
  '',
  '在「新对局 → 地图与赛制」切换。每个城市与赛制组合均单独保存参数，可恢复推荐值。所有赛制沿用[同一套情报、费用和结算规则](rules.md)，有差异的地方列在各表前。上海的五局外部模型试验见[实测记录](playtest.md)。',
  '',
  '下表按出厂推荐值列出。骰面是每次掷骰的最大值，范围从 1 开始。扫描基准结合各地图站点密度决定圆圈大小。联络按每名逃方各自停靠的站数计算。追方优先区按距中心参考首站的线网最短站数划分。系统会过滤距离逃方候选区、出口和联络站过近的位置，必要时向外扩展。机会站列同时标注数量和刷新间隔。',
  '',
  '盲选时，己方推荐阵容中每名角色默认用自己的主动技能。改带组织技能或通用技能时，名称附在括号中。点击角色头像可以自行替换。角色被动和联动见[随车图鉴](handbook.md)。',
  '',
]
function line(s: Settings, side: Side) {
  const slots = side === 'runner' ? s.runnerRoles : s.hunterRoles
  const n = side === 'runner' ? s.runners : s.hunters
  if (!slots || slots.length < n) throw Error('阵容不足')
  return slots
    .slice(0, n)
    .map((id, i) => {
      const a = equipped(id, s.abilities?.[side + (i + 1)])
      return roles[id].name + (a === id ? '' : '（' + abilities[a].name + '）')
    })
    .join('、')
}
for (const mode of modeIds) {
  const rows = boards.filter((b) => b.mode === mode).map((b) => b.board)
  out.push(
    '## ' + modes[mode].name,
    '',
    ...tips[mode].flatMap((t) => [t, '']),
    '|城市|逃 / 追|骰面 逃 / 追|每人联络|扫描基准|追方优先区|出口|机会站 / 间隔|轮数上限|',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
  )
  for (const { name, settings: s, deployment: d } of rows) {
    out.push(
      '|' +
        [
          name,
          s.runners + ' / ' + s.hunters,
          s.runnerDie + ' / ' + s.hunterDie,
          s.contacts ?? 1,
          s.radius,
          d!.min + '–' + d!.max,
          s.gates,
          s.chances + ' / ' + s.refresh,
          s.rounds,
        ].join('|') +
        '|',
    )
  }
  out.push(
    '',
    '<details><summary>展开' + modes[mode].name + '推荐阵容与技能</summary>',
    '',
    '|城市|逃跑者|追踪者|',
    '|---|---|---|',
  )
  for (const { name, settings } of rows)
    out.push('|' + name + '|' + line(settings, 'runner') + '|' + line(settings, 'hunter') + '|')
  out.push('', '</details>', '')
}
out.push('本页由游戏配置生成。修改推荐参数、角色或技能后运行 `npm run formats`。', '')
const file = 'docs/variants.md',
  body = out.join('\n')
if (process.argv.includes('--check')) {
  if ((await readFile(file, 'utf8')) !== body) throw Error('赛制表已过期，请运行 npm run formats')
} else await writeFile(file, body)
