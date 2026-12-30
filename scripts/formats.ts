import { typicalScans, scanRadius, scanCost } from '../src/game/intel'
import { readFile, writeFile } from 'node:fs/promises'
import { boards, modeIds, modes, scaleOf } from '../src/maps/catalog'
import { teamOptions, runnerCounts } from '../src/teamSizes'
import { roles, roleIds } from '../src/game/roles'
import { reachFor } from '../src/game/sight'
import { allowedLineup } from '../src/game/availability'
import { newHeroes } from '../src/ui/hub/heroes'
import { abilities, equipped } from '../src/game/abilities'
import type { BoardMap, Settings, Side } from '../src/game/types'

function range(map: BoardMap, runners: number) {
  const list = teamOptions(map)
    .filter((s) => s.runners === runners)
    .map((s) => s.hunters)
  if (!list.length) return '—'
  return list.length === 1 ? String(list[0]) : list[0] + '–' + list.at(-1)
}
const combinations = boards.reduce((n, { board }) => n + teamOptions(board).length, 0)
const out = [
  '# 每张地图的玩法和人数',
  '',
  '在大厅点击当前地图打开全国选图页，点地图名预览线路。确认后点「新对局」调整人数、席位和地图种子。下文的逃方指夜渡盟，追方指巡轨署。每局从中心区和外围区分别抽取出生候选站。相同地图和种子的出口、联络站、验票站与候选名单在调整人数后保持不变。特员、主动技能与实际落点由双方盲选。',
  '',
  '共 ' +
    boards.length +
    ' 张地图，按图分别计数有 ' +
    combinations +
    ' 种人数搭配。下表的「2 逃」「3 逃」「4 逃」列给出相应的追方人数。横线表示这张图没有足够的出口或不支持该规模。追方人数超过逃方两倍会标为挑战组合，配队建议只用于开局参考。过半数撤离才算逃方胜，恰好一半平局。',
  '',
  '每名逃方都要亲自停靠联络站，且每处开放出口只能使用一次。表中「出口」按候选末端总数和开局抽取数列出。每张地图有独立的线网、推荐阵容和数值，五类规则分布在不同地图上。',
  '',
]
for (const size of ['小型', '中型', '大型']) {
  const rows = boards.map((e) => e.board).filter((m) => scaleOf(m) === size)
  out.push(
    '## ' + size + '地图 · ' + rows.length + ' 张',
    '',
    '|地图|站数|固定规则|默认逃 / 追|2 逃配追方|3 逃配追方|4 逃配追方|出口|轮数上限|',
    '|---|---:|---|---:|---:|---:|---:|---:|---:|',
  )
  for (const m of rows) {
    const s = m.settings
    out.push(
      '|' +
        [
          '[' + m.title + '](full-regions.md#' + m.name + ')',
          Object.keys(m.stations).length,
          modes[m.mode!].name,
          s.runners + ' / ' + s.hunters,
          ...runnerCounts.map((n) => range(m, n)),
          m.exits.length + ' 选 ' + s.gates,
          s.rounds,
        ].join('|') +
        '|',
    )
  }
  out.push('')
  for (const m of rows) out.push('- **' + m.title + '**　' + m.description)
  out.push('')
}
out.push('## 五类地图规则', '')
for (const mode of modeIds) {
  const group = boards.filter((b) => b.mode === mode).map((b) => b.board.title)
  out.push('- **' + modes[mode].name + '**（' + group.join('、') + '）　' + modes[mode].desc)
}
out.push(
  '',
  '环线快车只作用于「蓉城双翼」7 号线、「山城叠影」环线和「两江合围」12 号线。末班改道每次最多换两处，「三角突围」和「邕江换岸」各有一个候补，每次最多换一处。提前使用待关闭的出口会取消对应的替换。',
  '',
  '## 各地规则数值',
  '',
  '骰面为从 1 开始的最大掷骰值。追方的个人视野和投放距离按轨道最短站数计算，表中给出各特员在本图的最小值与最大值。扫描列表示以各站为圆心，小圈、区域和广域分别覆盖多少站，取中位数。监听列是沿所选交路从中心站向单侧延伸的基础上限。强化后每侧至多 5 站，含中心站合计不超过该交路的一半，不足 6 站的交路不能监听。两者均未计技能、道具和事件。追方出生范围以第一座参考站为中心，按线网最短站数计算，区内排除联络站、验票站和距逃方候选站或出口过近的站，再随机抽选。机会站数量与刷新间隔合列。全城事件从第 2 轮起按表中间隔发生。',
  '',
  '|地图|骰面 逃 / 追|每人联络|追方视野|追方投放|扫描行动点|扫描覆盖站数|监听 / 侧|追方出生范围|机会站 / 间隔|全城事件间隔|',
  '|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|',
)
for (const { board: m } of boards) {
  const s = m.settings,
    d = m.deployment!
  const ranges = roleIds('hunter').map((id) => reachFor(id, m))
  const band = (field: 'sight' | 'cast') => {
    const values = ranges.map((r) => r[field])
    return Math.min(...values) + '–' + Math.max(...values) + ' 站'
  }
  out.push(
    '|' +
      [
        m.title,
        s.runnerDie + ' / ' + s.hunterDie,
        s.contacts,
        band('sight'),
        band('cast'),
        scanCost(m),
        typicalScans(m).join(' / '),
        scanRadius(m, 'line'),
        m.runnerStarts[0] + ' ' + d.min + '–' + d.max + ' 站',
        s.chances + ' / ' + s.refresh + ' 轮',
        s.interval + ' 轮',
      ].join('|') +
      '|',
  )
}
out.push(
  '',
  '## 推荐阵容和技能',
  '',
  '以下示例每方仅第一席为玩家，其他席位由电脑补齐。真人只能派遣已拥有的特员。初始特员均为 1 级，携带个人主动。招募新特员、升级和调整默认技能后，盲选时会按现有阵容和技能重排。详见[随车图鉴](handbook.md)、[共同规则](rules.md)和[旧版五局实测](playtest.md)。',
  '',
  '|地图|逃方|追方|',
  '|---|---|---|',
)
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
const roster = newHeroes().units
for (const { board: m } of boards) {
  const settings = allowedLineup({ ...m.settings, abilities: {} }, roster, ['runner1', 'hunter1'])
  out.push('|' + m.title + '|' + line(settings, 'runner') + '|' + line(settings, 'hunter') + '|')
}
out.push('', '本页由游戏配置生成。修改规则、特员或技能后运行 `npm run formats`。', '')
const file = 'docs/variants.md',
  body = out.join('\n')
if (process.argv.includes('--check')) {
  if ((await readFile(file, 'utf8')) !== body) throw Error('城市规则表已过期，请运行 npm run formats')
} else await writeFile(file, body)
