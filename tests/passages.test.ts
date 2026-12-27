import test from 'node:test'
import assert from 'node:assert/strict'
import { boards, cityBoard } from '../src/maps/catalog'
import { baseLine, changeFare, network, sameLine } from '../src/game/rail'
import { passageTable } from '../src/ui/Passages'

test('广州嘉禾望岗即使只有机场支线，通道列表仍保留 3B 的方向附加费', () => {
  const m = cityBoard('广州', 'full')
  const pair = passageTable(m, '嘉禾望岗', 0).find((l) => l.a === '2' && l.b === '3B')!
  assert.equal(pair.cost, 2)
  assert.equal(pair.reverse, 1)
  assert.match(pair.info, /分线通道/)
})
test('逐城对照站点弹窗与裁判逐方向换乘费', () => {
  for (const { board: m } of boards) {
    const net = network(m)
    for (const station of net.hubs) {
      const entries = passageTable(m, station, m.settings.transfer)
      for (const x of net.lines.get(station)!)
        for (const y of net.lines.get(station)!) {
          if (sameLine(x.id, y.id)) continue
          const fits = (label: string, key: string) => label === key || label === baseLine(key)
          const match = entries.find(
            (z) => (fits(z.a, x.id) && fits(z.b, y.id)) || (fits(z.b, x.id) && fits(z.a, y.id)),
          )!
          const shown = fits(match.a, x.id) ? match.cost : match.reverse
          assert.equal(
            shown,
            changeFare(m, station, x.id, y.id, m.settings.transfer),
            m.id + station + x.id + '→' + y.id,
          )
        }
    }
  }
})
