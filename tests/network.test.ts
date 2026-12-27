import { boards, cityBoard } from '../src/maps/catalog'
import { passages } from '../src/maps/passages'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { plan, destinations } from '../src/game/planner'
import { bearing, distances, changeFare, baseLine, network, fast } from '../src/game/rail'
import { createGame } from '../src/game/engine'
import { deployment, deploymentZone, eligibleExits } from '../src/game/setup'

test('青岛大队与标准局使用各自的集结区，来回切换不污染出生站', () => {
  const map = cityBoard('qingdao', 'full')
  const main = map.settings
  const large = { ...main, runners: 4, hunters: 6, gates: 11 }
  assert.equal(deploymentZone(map, main), map.deployment)
  assert.deepEqual(deploymentZone(map, large), {
    min: 17,
    max: 23,
    buffer: 5,
    near: { pool: ['胶州北站', '苗岭路', '四川路(轮渡)'], count: 2 },
  })
  const range = distances(map, map.runnerStarts[0])
  const mainSet = eligibleExits(map, main),
    bigSet = eligibleExits(map, large),
    near = deploymentZone(map, large)!.near!
  assert.ok(bigSet.includes('四川路(轮渡)') && !mainSet.includes('四川路(轮渡)'))
  assert.deepEqual(bigSet, eligibleExits(map))
  const options = new Set<string>()
  for (let seed = 0; seed < 120; seed++) {
    const first = deployment(map, large, seed)
    const second = deployment(map, main, seed)
    assert.deepEqual(first, deployment(map, large, seed))
    assert.equal(first.hunters.length, 6)
    const group = first.exits.filter((n) => near.pool.includes(n))
    assert.equal(group.length, 2)
    options.add(group.sort().join(' '))
    assert.ok(first.exits.every((n) => bigSet.includes(n)))
    assert.ok(!second.exits.includes('四川路(轮渡)'))
    assert.equal(new Set([...first.exits, ...first.hunters, ...first.runners]).size, 21)
    assert.ok(new Set(first.exits.map((n) => bearing(map, map.runnerStarts[0], n))).size >= 4)
    assert.ok(
      first.hunters.every((n) => range.get(n)! >= 17 && range.get(n)! <= 23 && !first.exits.includes(n)),
    )
    assert.ok(second.hunters.every((n) => range.get(n)! >= 8 && range.get(n)! <= 12))
    assert.deepEqual(first.runners.slice(0, 3), second.runners)
  }
  assert.equal(options.size, 3)
  for (const { board, mode } of boards) {
    if (board !== map || mode !== 'full') assert.equal(deploymentZone(board, large), board.deployment)
  }
})

test('地图按系统划分，上海与苏州均到花桥但不会跨网', () => {
  assert.equal(fullMaps.length, 16)
  const [sh, gz, bj, sz] = fullMaps
  const su = fullMaps.find((m) => m.name === '苏州')!
  assert.equal(Object.keys(sh.stations).length, 465)
  assert.equal(sh.lines.find((l) => l.id === '11B')!.stops.at(-1), '花桥')
  assert.equal(su.lines.find((l) => l.id === '11')!.stops.at(-1), '花桥')
  assert.equal(sh.stations['唯亭'], undefined)
  assert.equal(su.stations['安亭'], undefined)
  assert.ok(sh.exits.includes('花桥'))
  assert.ok(!sh.stations['南京站'] && !sh.stations['苏州站'] && !sh.stations['杭州东站'])
  assert.ok(!sz.stations['东莞西站'] && !gz.stations['佛山西站'] && !bj.stations['天津站'])
  assert.deepEqual(sh.lines.find((l) => l.id === '机场')!.stops, [
    '虹桥2号航站楼',
    '中春路',
    '景洪路',
    '三林南',
    '康桥东',
    '上海国际旅游度假区',
    '浦东1号2号航站楼',
  ])
  assert.equal(sh.lines.find((l) => l.id === '金山')!.stops.length, 9)
  assert.equal(plan(sh, '龙阳路', '磁浮', '浦东1号2号航站楼', 0)!.cost, 1)
  assert.equal(plan(sh, '人民广场', '1', '南京东路', 0)?.cost, 3)
  assert.equal(plan(sh, '人民广场', null, '人民广场', 0), null)
  assert.ok(bj.lines.some((l) => l.id === '大兴') && bj.lines.some((l) => l.id === '首机'))
})
for (const map of fullMaps)
  test(map.name + ' 全图连通，随机开局端点分散且不与出生站重叠', () => {
    const stations = Object.keys(map.stations)
    assert.equal(distances(map, map.runnerStarts[0]).size, stations.length)
    assert.equal(map.lines.length, new Set(map.lines.map((l) => l.id)).size)
    for (const line of map.lines) {
      assert.equal(line.stops.length, new Set(line.stops).size)
      assert.ok(line.stops.every((n) => map.stations[n]))
    }
    const ends = new Set(map.lines.filter((l) => !l.loop).flatMap((l) => [l.stops[0], l.stops.at(-1)]))
    assert.ok(map.exits.every((s) => ends.has(s)))
    assert.ok(map.exits.length > map.settings.gates)
    const frequency = new Map<string, number>()
    const choices = new Set<string>(),
      seen = new Set<string>(),
      closed = new Set<string>()
    for (let seed = 0; seed < 400; seed++) {
      const a = deployment(map, map.settings, seed)
      assert.deepEqual(deployment(map, map.settings, seed), a)
      const all = [...a.exits, ...a.runners, ...a.hunters]
      assert.equal(new Set(all).size, all.length)
      assert.equal(a.exits.length, map.settings.gates)
      assert.ok(a.exits.length >= a.hunters.length + a.runners.length)
      assert.ok(new Set(a.exits.map((n) => bearing(map, map.runnerStarts[0], n))).size >= 4)
      for (const n of a.exits) frequency.set(n, (frequency.get(n) ?? 0) + 1)
      choices.add(a.exits.slice().sort().join('|'))
      for (const n of map.exits) (a.exits.includes(n) ? seen : closed).add(n)
    }
    assert.ok(Math.max(...frequency.values()) < 340, map.name + ' 的出口不应接近固定')
    assert.ok(choices.size >= 145)
    assert.equal(seen.size, map.exits.length)
    assert.equal(closed.size, map.exits.length)
    const s = createGame(map, map.settings, 90909)
    assert.ok(s.chances.every((n) => !s.exits.includes(n)))
    const from = s.players[0].station
    for (const { to, trip } of destinations(map, from, null, s.exits, map.settings.transfer)) {
      assert.ok(trip?.legs.length)
      assert.equal(trip.stops.at(-1), to)
      assert.equal(
        trip.cost,
        trip.legs.reduce((sum, l) => sum + l.transfer + l.ride, 0),
      )
    }
  })

test('城市补充交通按本地网络算，地面接驳与真实线路分开标注', () => {
  const [tj, qd, nb] = fullMaps.slice(-3)
  assert.ok(tj.lines.some((l) => l.id === 'Z4' && l.stops.includes('北塘')))
  assert.equal(plan(tj, '东海路', '9', '北塘', 0)?.cost, 3)
  assert.equal(qd.lines.find((l) => l.service === 'tram')?.stops.length, 12)
  assert.ok(qd.lines.find((l) => l.id === '8')?.stops.includes('胶东机场'))
  assert.deepEqual(nb.lines.find((l) => l.id === '甬余')?.stops, ['宁波火车站', '余姚站'])
  assert.equal(nb.stations['杭州南站'], undefined)
  assert.equal(
    fullMaps.reduce((n, m) => n + Object.keys(m.stations).length, 0),
    4840,
  )
  assert.equal(
    fullMaps.reduce((n, m) => n + m.lines.length, 0),
    297,
  )
})

test('快速线的中途站也是其他线路终点，不能当作三点直达的开局出口', () => {
  const m = fullMaps.find((x) => x.name === '青岛')!
  assert.equal(plan(m, '五四广场', null, '青岛北站', 0)?.cost, 3)
  assert.ok(!m.exits.includes('青岛北站'))
})

test('同站有不同的换乘通道，支线共用通道，附加费只在换入时收', () => {
  for (const [city, lines] of Object.entries(passages)) {
    const m = fullMaps.find((m) => m.name === city)!
    for (const [names, a, b, fee] of lines)
      for (const n of names.split(' ')) {
        const ids = network(m)
          .lines.get(n)!
          .map((l) => l.id)
        const from = ids.find((x) => baseLine(x) === a),
          to = ids.find((x) => baseLine(x) === b)
        assert.ok(from && to, city + n)
        assert.equal(changeFare(m, n, from, to), fee + Number(fast(network(m).services.get(to))))
        assert.equal(changeFare(m, n, to, from), fee + Number(fast(network(m).services.get(from))))
      }
  }
  const m = fullMaps[0]
  assert.equal(changeFare(m, '徐家汇', '9', '11A'), 1)
  assert.equal(changeFare(m, '徐家汇', '9', '11B'), 1)
  assert.equal(changeFare(m, '徐家汇', '1', '11B'), 3)
  assert.equal(changeFare(m, '徐家汇', '11A', '11B'), 0)
  assert.equal(changeFare(m, '上海火车站', '3', '4'), 1)
  assert.equal(changeFare(m, '上海火车站', '3', '1'), 3)
  assert.equal(changeFare(m, '虹桥2号航站楼', '2', '机场'), 4)
  assert.equal(changeFare(m, '虹桥2号航站楼', '机场', '2'), 3)
  assert.equal(changeFare({ ...m, mode: 'express' }, '徐家汇', '9', '11A'), 0)
  assert.equal(changeFare(m, '徐家汇', '9', '11A', 1), 2)
})

test('深圳部署避开由福田乘快线再免费换乘即可触达的外围站', () => {
  const m = fullMaps.find((b) => b.name === '深圳')!
  for (let i = 0; i < 500; i++) {
    const h = deployment(m, m.settings, i).hunters
    for (const n of ['机场', '福永', '机场北', '福海西', '宝安中心', '前湾', '南油'])
      assert.ok(!h.includes(n), n)
  }
})

test('逐赛制推荐技能可直接装备，最大人数开局也有足够的独立撤离点', () => {
  for (const { board: m } of boards) {
    const { settings } = m
    const cast = createGame(m, settings, 5127).players
    for (const p of cast) assert.equal(p.ability, settings.abilities?.[p.id] ?? p.role, m.id + ' ' + p.id)
    const largest = { ...settings, runners: 4, hunters: 7, gates: 12 }
    assert.ok(m.exits.length > largest.gates)
    for (const opts of [settings, largest]) {
      const sets = new Set<string>()
      for (let seed = 705; seed < 740; seed++) {
        const { exits, hunters, runners } = deployment(m, opts, seed)
        assert.equal(hunters.length, opts.hunters, m.id)
        assert.equal(runners.length, opts.runners, m.id)
        assert.equal(exits.length, opts.gates, m.id)
        assert.equal(
          new Set([...exits, ...hunters, ...runners]).size,
          opts.hunters + opts.runners + opts.gates,
          m.id,
        )
        assert.ok(exits.length > runners.length + hunters.length, m.id)
        assert.ok(new Set(exits.map((n) => bearing(m, m.runnerStarts[0], n))).size >= 4, m.id)
        sets.add([...exits].sort().join('/'))
      }
      assert.ok(sets.size >= 6, m.id)
    }
  }
})
