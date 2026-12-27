import { baseLine, changeFare, network } from '../game/rail'
import type { BoardMap } from '../game/types'

export function Passages({ map, station, modifier }: { map: BoardMap; station: string; modifier: number }) {
  const local = network(map).lines.get(station) ?? []
  const lines = Array.from(
    new Set(
      local.map((l) =>
        local.some((m) => baseLine(m.id) === baseLine(l.id) && m.service !== l.service)
          ? l.id
          : baseLine(l.id),
      ),
    ),
  )
  if (lines.length < 2) return null
  const costs = lines.flatMap((a, i) =>
    lines.slice(i + 1).map((b) => ({
      a,
      b,
      cost: changeFare(map, station, a, b, modifier),
      reverse: changeFare(map, station, b, a, modifier),
    })),
  )
  const all = costs.flatMap((c) => [c.cost, c.reverse])
  const min = Math.min(...all),
    max = Math.max(...all)
  if (max === min) return <span> · 换乘 {min} 点</span>
  return (
    <details key={station} className="passage-fares">
      <summary>
        换乘 {min}–{max} 点 · 查看通道
      </summary>
      {costs.map(({ a, b, cost, reverse }) => (
        <div key={a + '|' + b}>
          {a} {cost === reverse ? '↔' : '→'} {b} <b>{cost} 点</b>
          {cost !== reverse && (
            <>
              {' '}
              · 反向 <b>{reverse} 点</b>
            </>
          )}
        </div>
      ))}
      <small>未计入个人技能和道具减免</small>
    </details>
  )
}
