// Opening sets are counted without regard to the order of the drawn gates.
// Keep at most one board's histogram, never serialize an opening or a seed list.
import { writeFile } from 'node:fs/promises'
import { boards, modes, modeIds } from '../src/maps/catalog'
import { teamSetup } from '../src/teamSizes'
import { deployment, eligibleExits } from '../src/game/setup'
import { network } from '../src/game/rail'
const samples = 2500,
  seed = 500010091,
  stride = 65543
function measure({ board, mode }: (typeof boards)[number], size: 2 | 3 | 4) {
  const settings = mode === 'full' ? { ...board.settings, ...teamSetup(board, size) } : board.settings
  const pool = eligibleExits(board, settings)
  const openings = new Map<string, number>()
  const gates = Object.fromEntries(pool.map((n) => [n, 0]))
  for (let i = 0; i < samples; i++) {
    const { exits, hunters, runners } = deployment(board, settings, (seed + i * stride) >>> 0)
    if (
      new Set([...exits, ...hunters, ...runners]).size !== settings.gates + settings.hunters + size ||
      exits.length !== settings.gates
    )
      throw Error('开局重叠或缺少出口 ' + board.id)
    for (const name of exits) gates[name]++
    const key = exits.sort().join('|')
    openings.set(key, (openings.get(key) ?? 0) + 1)
  }
  let entropy = 0
  for (const hits of openings.values()) {
    const rate = hits / samples
    entropy -= rate * Math.log2(rate)
  }
  const count = Object.values(gates)
  const smallest = Math.min(...count),
    largest = Math.max(...count)
  if (!smallest || largest === samples) throw Error('有未抽中或必开的候选站 ' + board.id)
  network(board).distances.clear()
  return {
    mode,
    name: board.name,
    size,
    hunters: settings.hunters,
    gates: settings.gates,
    pool: pool.length,
    unique: openings.size,
    effective: Math.round(2 ** entropy),
    smallest,
    largest,
  }
}
const rows = boards.flatMap((b) =>
  b.mode === 'full' ? ([2, 3, 4] as const).map((k) => measure(b, k)) : [measure(b, 3)],
)
const ratio = (n: number) => ((100 * n) / samples).toFixed(2) + '%'
const summary = [
  '# 出口抽签检查',
  '',
  '16 座城市各含三种全网队伍规模和四种特殊赛制，共 ' +
    rows.length +
    ' 套推荐设置。每组抽 ' +
    samples.toLocaleString('en-US') +
    ' 个开局，共 ' +
    (rows.length * samples).toLocaleString('en-US') +
    ' 次。每次都检查了出口数量，以及出口、出生站之间是否重叠。这里仅抽开局，没有把它们计入实战或模拟胜负。',
  '',
  '所有候选站都出现过，也都至少缺席过一次。单站开放比例在 ' +
    ratio(Math.min(...rows.map((r) => r.smallest))) +
    ' 至 ' +
    ratio(Math.max(...rows.map((r) => r.largest))) +
    ' 之间。抽签会优先顾及不同方向和站距，开放概率并不完全相同。同一座城市、相同候选池和抽取数使用同一组种子，方便比较。',
  '',
  '组合只按开局开放的站名集合去重。末班改道只看第一批出口。「有效组合」用于观察重复是否集中，把样本频率的香农熵按以 2 为底的指数换算，四舍五入为整数。若每一种组合出现次数都相同，两列相等。某些组合反复出现时，有效组合会更低。两列均受抽样数限制，不能直接用来估算所有可能的组合。',
  '',
  '一处出口开放的机会，和实际有人从那里离场的比例是两个问题。最近的出口往往更受青睐。守点收益分别见[全员守点](balance.md)、[其他人数](sizes.md)与[混合守点](tactics.md)。',
  '',
]
for (const mode of modeIds) {
  summary.push(
    '## ' + modes[mode].name,
    '',
    '|城市|逃 / 追|开 / 候选|不同组合|有效组合|最低开放率|最高开放率|',
    '|---|---:|---:|---:|---:|---:|---:|',
  )
  for (const r of rows.filter((e) => e.mode === mode))
    summary.push(
      '|' +
        [
          r.name,
          r.size + ' / ' + r.hunters,
          r.gates + ' / ' + r.pool,
          r.unique,
          r.effective,
          ratio(r.smallest),
          ratio(r.largest),
        ].join('|') +
        '|',
    )
  summary.push('')
}
summary.push(
  '## 复现',
  '',
  '第 i 次的种子为 ' +
    seed.toLocaleString('en-US') +
    ' 加 ' +
    stride.toLocaleString('en-US') +
    ' × i，i 从 0 开始。所有参数和候选站见[赛制表](variants.md)与[交路总表](full-regions.md)。',
  '',
  '```sh',
  'npm run openings',
  '```',
  '',
)
await writeFile('docs/draws.md', summary.join('\n'))
console.log(rows.length + ' 套推荐设置，' + rows.length * samples + ' 次开局')
