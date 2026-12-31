import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { createGame, visiblePlayers } from '../src/game/engine'
import { boardFrame, clearLayout, getLayout, trackPath } from '../src/ui/layout'
import { clearSearchIndex, findStops } from '../src/ui/lineIndex'
import { network } from '../src/game/rail'

test('远景下人物连续缩放，站名保留可读字号，选路仍能辨认自己的位置', () => {
  const map = fullMaps.find((m) => m.name === '上海')!
  const s = createGame(map, map.settings, 2702)
  const units = visiblePlayers(s, 'runner')
  const marked = [...s.meetings, ...s.exits, ...s.ops.checkpoints]
  for (const [w, h] of [
    [1440, 707],
    [844, 266],
  ]) {
    const at = (z: number, reach: string[] = []) =>
      getLayout(map, w, h, units, s.chances, z, marked, '', true, reach)
    const a = at(1)
    assert.ok(a.modelScale >= (h < 400 ? 0.58 : 0.79))
    assert.ok(Math.abs(at(1.479).modelScale - at(1.481).modelScale) < 0.01)
    const picking = at(1, [units[0].station, '人民广场'])
    assert.ok(picking.modelScale >= 0.5)
    for (const plane of [a, picking]) {
      for (const n of [...marked, ...units.map((p) => p.station)])
        assert.ok(plane.labels[n].font >= (h < 400 ? 13 : 14))
      assert.ok(Object.values(plane.labels).every((l) => l.font >= (h < 400 ? 11 : 12)))
    }
  }
})

test('布局只缓存固定的地理位置，站名随缩放和可见角色更新', () => {
  for (const map of fullMaps) {
    const s = createGame(map, map.settings, 36081)
    const units = visiblePlayers(s, 'runner')
    const a = getLayout(map, 1040, 740, units, s.chances, 1, s.exits)
    const b = getLayout(map, 1040, 740, units, s.chances, 3.2, s.exits)
    assert.equal(a.positions, b.positions)
    const sample = units[0].station
    const search = findStops(map, sample)
    clearLayout(map)
    clearSearchIndex(map)
    const resumed = getLayout(map, 1040, 740, units, s.chances, 3.2, s.exits)
    assert.notEqual(resumed.positions, b.positions)
    assert.deepEqual(resumed.positions, b.positions)
    assert.deepEqual(findStops(map, sample), search)
    assert.equal(a.interchange, network(map).hubs)
    assert.ok(Object.keys(b.labels).length > Object.keys(a.labels).length)
    assert.equal(Object.keys(b.positions).length, Object.keys(map.stations).length)
    for (const n of [...s.exits, ...units.map((p) => p.station)]) assert.ok(a.labels[n], map.name + n)
    const c = getLayout(map, 380, 450, units, s.chances, 3.2, s.exits)
    assert.notEqual(b.positions, c.positions)
    for (const l of map.lines) {
      const d = trackPath(
        l.stops.map((n) => c.positions[n]),
        l.loop,
      )
      assert.ok(d.startsWith('M') && !d.includes('NaN'))
    }
  }
})

test('line badges reserve space for long names and avoid station labels and markers', () => {
  for (const m of fullMaps) {
    const s = createGame(m, m.settings, 43771)
    for (const [w, h, z] of [
      [1072, 828, 4],
      [1072, 828, 2.35],
      [390, 506, 6.25],
      [390, 506, 3.3],
    ]) {
      const { positions, k, numbers, labels } = getLayout(m, w, h, s.players, s.chances, z, s.exits)
      const names = Object.values(labels)
      if (w * z >= 2500) assert.ok(names.length > 0.9 * Object.keys(m.stations).length, m.id)
      for (const { id, x, y, width } of numbers) {
        const half = (width * k) / 2
        assert.ok(width >= 18)
        const blocker = names.find(
          (b) =>
            Math.abs(x - b.x - b.w / 2) < half + b.w / 2 && Math.abs(y - b.y - b.h / 2) < 8 * k + b.h / 2,
        )
        assert.equal(blocker, undefined, m.id + ' ' + id + ' covers a label')
        const station = Object.values(positions).find(
          (p) => Math.abs(x - p.x) < half + 5 * k && Math.abs(y - p.y) < 13 * k,
        )
        assert.equal(station, undefined, m.id + ' ' + id + ' covers a station')
      }
    }
  }
})

test('每个城市有独立地景，小图全景为图例和工具预留边距', async () => {
  const { districts } = await import('../src/ui/districts')
  assert.deepEqual(Object.keys(districts).sort(), fullMaps.map((m) => m.name).sort())
  assert.equal(new Set(Object.values(districts).map((d) => d.water)).size, fullMaps.length)
  for (const m of fullMaps.filter((m) => m.compact)) {
    for (const [w, h] of [
      [1068, 828],
      [390, 462],
      [320, 370],
    ]) {
      const frame = boardFrame(m, w, h)
      const layout = getLayout(m, w, h, [], [], 1)
      for (const name of m.exits) {
        const p = layout.positions[name],
          screen = m.stations[name]
        assert.ok(Math.abs(p.y - frame.y - (frame.h * screen[1]) / 740) < 0.001)
        const label = layout.labels[name]
        assert.ok(label)
        assert.ok(
          label.y >= (w < 680 ? 40 : 60) && label.y + label.h <= h - (w < 680 ? 39 : 59) && p.x < w - 30,
          m.id + ' ' + name,
        )
      }
    }
  }
})

test('小图相邻的棋子标签避开彼此和公共目标，优先保留自己的名字', async () => {
  const { pawnTags } = await import('../src/ui/layout')
  const m = fullMaps.find((b) => b.name === '石家庄')!
  const players = createGame(m, m.settings, 111).players.slice(0, 2)
  const [a, b] = players
  const screen = {
    [a.station]: { x: 250, y: 252 },
    [b.station]: { x: 293, y: 252 },
    goal: { x: 293, y: 177 },
  }
  const tags = pawnTags(players, screen, a.id, true, 0.75, 640, 480, ['goal'], () => '角色')
  assert.equal(tags[0].p, a)
  assert.equal(tags.length, 2)
  assert.ok(tags[1].left > tags[0].left + 60)
})

test('同高横屏拓宽时只延伸街区，保持全网各站的相对距离', () => {
  for (const map of fullMaps) {
    for (const [width, height] of [
      [844, 270],
      [1440, 630],
    ]) {
      const frame = boardFrame(map, width, height)
      const wider = boardFrame(map, width + 400, height)
      assert.equal(frame.w, wider.w, map.title)
      assert.equal(frame.h, wider.h, map.title)
      assert.equal(frame.y, wider.y)
      assert.ok(Math.abs(wider.x - frame.x - 200) < 1e-6)
      const pos = (w: number) => getLayout(map, w, height, [], [], 1).positions
      const before = pos(width),
        after = pos(width + 400)
      for (const name of Object.keys(map.stations)) {
        assert.ok(Math.abs(after[name].x - before[name].x - 200) < 1e-6, map.title + name)
        assert.equal(after[name].y, before[name].y)
      }
    }
    clearLayout(map)
  }
})
