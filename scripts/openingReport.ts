import { modes } from '../src/maps/catalog'
import type { batch } from './sample'

type Result = ReturnType<typeof batch>
type Counts = Pick<Result, 'n' | 'wins' | 'draws' | 'gates' | 'gatePoints'>
export function openingGaps(rows: Counts[]) {
  const n = rows.reduce((t, r) => t + r.n, 0)
  const total = rows.reduce((t, r) => t + r.wins + r.draws / 2, 0)
  const names = [...new Set(rows.flatMap((r) => Object.keys(r.gates)))]
  return names
    .flatMap((station) => {
      const opened = rows.reduce((t, r) => t + (r.gates[station] ?? 0), 0)
      const points = rows.reduce((t, r) => t + (r.gatePoints[station] ?? 0), 0)
      const absent = n - opened
      if (!opened || !absent) return []
      const whenOpen = points / opened,
        whenClosed = (total - points) / absent
      return [{ station, opened, absent, whenOpen, whenClosed, difference: whenOpen - whenClosed }]
    })
    .sort((a, b) => Math.abs(b.difference) - Math.abs(a.difference))
}
const format = (n: number) => (100 * n).toFixed(1) + '%'
const count = (n: number) => n.toLocaleString('en-US')
export function openingReport(series: Result[]) {
  const games = series.filter((r) => r.strategy === 'base')
  const buckets = new Map<string, Result[]>()
  for (const game of games) {
    const key = game.id + '-' + game.completed.length
    const bucket = buckets.get(key) ?? []
    bucket.push(game)
    buckets.set(key, bucket)
  }
  const deposits = games.reduce((a, r) => a + r.deposits, 0),
    changes = games.reduce((a, r) => a + r.redeemed, 0)
  const table = [
    '## 开局与得分',
    '',
    '将每张棋盘的推荐和随机阵容合并，仅使用正常追捕局。按某个出口是否在第一轮开放拆成两组，比较逃方的得分率（胜计 1，平计 0.5）。每行列出该设置下两组差值绝对值最大的一站。正数表示开局抽到它的局里逃方平均得分更高。',
    '',
    '这是从多个候选站挑出的极值，容易高估一般差异。出口会成组抽取，也会影响追方出生位置。差值仅用于发现可能偏向单方的开局，不代表单独开关这个站的效果。末班改道后续的出口变化仍按第一轮分组。',
    '',
    '|城市|赛制|逃方人数|出口|开局有此站|得分率|无此站|得分率|差值（百分点）|',
    '|---|---|---:|---|---:|---:|---:|---:|---:|',
  ]
  for (const rows of buckets.values()) {
    const best = openingGaps(rows)[0]
    if (!best) continue
    const r = rows[0]
    table.push(
      '|' +
        [
          r.map,
          modes[r.scenario ?? 'full'].name,
          r.completed.length - 1,
          best.station,
          count(best.opened),
          format(best.whenOpen),
          count(best.absent),
          format(best.whenClosed),
          (best.difference > 0 ? '+' : '') + (100 * best.difference).toFixed(1),
        ].join('|') +
        '|',
    )
  }
  table.push(
    '',
    '正常追捕局中共发生 ' +
      count(deposits) +
      ' 次原地预付，有 ' +
      count(changes) +
      ' 次从预付站起步换线。连续预付可以合并抵扣，沿原线离站也会清空预付。',
    '',
  )
  return table
}
