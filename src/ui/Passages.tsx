import { baseLine, changeFare, connector, fast, network, sameLine } from '../game/rail'
import { passageCost } from '../maps/passages'
import type { BoardMap } from '../game/types'

// Preserve real line IDs when finding fares. Several branches share a
// numeric tag but use different rules (e.g. Guangzhou 3A and airport 3B).
export function passageTable(map: BoardMap, station: string, modifier: number) {
  const net = network(map)
  const local = net.lines.get(station) ?? []
  const entries = new Map<string, string>()
  for (const line of local) {
    const base = baseLine(line.id)
    const varied = map.lines.some(
      (other) => baseLine(other.id) === base && net.services.get(other.id) !== net.services.get(line.id),
    )
    const label = varied || local.filter((q) => baseLine(q.id) === base).length === 1 ? line.id : base
    if (!entries.has(label)) entries.set(label, line.id)
  }
  const legs = [...entries]
  return legs.flatMap(([a, from], i) =>
    legs.slice(i + 1).map(([b, to]) => {
      const left = net.services.get(from),
        right = net.services.get(to)
      const pair = passageCost(map.name, station, baseLine(from), baseLine(to))
      const points = pair ?? map.stations[station]?.[3] ?? 1
      const band = ['', '短', '中', '长'][points]
      const info = sameLine(from, to)
        ? '同号支线'
        : connector(left) || connector(right)
          ? '接驳换入换出免费'
          : (pair ? '分线通道' : '枢纽估算') +
            ' · ' +
            band +
            (fast(left) || fast(right) ? ' · 换入快线 +1' : '') +
            (left === 'tram' || right === 'tram' ? ' · 换入电车 1 点' : '')
      return {
        a,
        b,
        from,
        to,
        info,
        cost: changeFare(map, station, from, to, modifier),
        reverse: changeFare(map, station, to, from, modifier),
      }
    }),
  )
}
export function Passages({ map, station, modifier }: { map: BoardMap; station: string; modifier: number }) {
  const costs = passageTable(map, station, modifier)
  if (!costs.length) return null
  const all = costs.flatMap((c) => [c.cost, c.reverse])
  const min = Math.min(...all),
    max = Math.max(...all)
  return (
    <details key={station} className="passage-fares">
      <summary>换乘 {min === max ? min : min + '–' + max} 点 · 查看通道</summary>
      {costs.map(({ a, b, cost, reverse, info }) => (
        <div key={a + '|' + b}>
          {a} {cost === reverse ? '↔' : '→'} {b} <b>{cost} 点</b>
          {cost !== reverse && (
            <>
              {' '}
              · 反向 <b>{reverse} 点</b>
            </>
          )}
          <small>{info}</small>
        </div>
      ))}
      <small>游戏费用，未计个人减免</small>
    </details>
  )
}
