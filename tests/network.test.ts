import { teamOptions } from '../src/teamSizes'
import { boards, cityBoard } from '../src/maps/catalog'
import { passages } from '../src/maps/passages'
import test from 'node:test'
import assert from 'node:assert/strict'
import { fullMaps } from '../src/maps/full'
import { plan, destinations } from '../src/game/planner'
import { bearing, distances, changeFare, baseLine, network, fast } from '../src/game/rail'
import { createGame } from '../src/game/engine'
import { opening, deployment } from '../src/game/setup'

test('青岛的公开终点池和外围区域不随人数切换', () => {
  const m = cityBoard('qingdao')
  assert.ok(!m.exits.includes('四川路(轮渡)'))
  const base = opening(m, m.settings, 8452)
  for (const counts of teamOptions(m)) {
    const other = opening(m, { ...m.settings, ...counts }, 8452)
    assert.deepEqual(other.exits, base.exits)
    assert.deepEqual(other.runners, base.runners)
    assert.deepEqual(other.hunters, base.hunters)
  }
})
test('地图按系统划分，上海与苏州均到花桥但不会跨网', () => {
  assert.equal(fullMaps.length, 21)
  const [sh, gz, bj, sz] = fullMaps
  const su = fullMaps.find((m) => m.name === '苏州')!
  assert.equal(Object.keys(sh.stations).length, 465)
  assert.equal(sh.lines.find((l) => l.id === '11B')!.stops.at(-1), '花桥')
  assert.equal(su.lines.find((l) => l.id === '11')!.stops.at(-1), '花桥')
  assert.equal(sh.stations['唯亭'], undefined)
  assert.equal(su.stations['安亭'], undefined)
  assert.ok(sh.exits.includes('花桥'))
  assert.ok(su.exits.includes('花桥'))
  assert.ok(!su.exits.includes('唯亭'))
  assert.ok(plan(su, '唯亭', '3', '花桥', 0))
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
    for (const n of map.exits) {
      assert.ok(ends.has(n))
      assert.equal(network(map).adjacent.get(n)?.size, 1, map.name + ' · ' + n + ' 仍可换向续行')
    }
    assert.ok(map.exits.length > map.settings.gates)
    const choices = new Set<string>()
    const center = distances(map, map.runnerStarts[0])
    const { min, max } = map.deployment!
    const sets = { runners: new Set<string>(), hunters: new Set<string>() }
    for (const seed of [0, 32, 874, 0xffffffff]) {
      const draw = opening(map, map.settings, seed)
      const a = deployment(map, map.settings, seed)
      const reserved = new Set([...draw.meetings, ...draw.checkpoints, ...draw.exits])
      for (const side of ['runners', 'hunters'] as const) {
        sets[side].add(draw[side].slice().sort().join('|'))
        assert.equal(new Set(draw[side]).size, draw[side].length)
        assert.ok(draw[side].length > map.settings[side])
        assert.ok(a[side].every((n) => draw[side].includes(n)))
        for (const n of draw[side]) {
          assert.ok(!reserved.has(n), map.title + ' · ' + n)
          const d = center.get(n)!
          assert.ok(side === 'runners' ? d < min : d >= min && d <= max)
        }
      }
      assert.deepEqual(deployment(map, map.settings, seed), a)
      const all = [...a.exits, ...a.runners, ...a.hunters]
      assert.equal(new Set(all).size, all.length)
      assert.equal(a.exits.length, map.settings.gates)
      assert.ok(a.exits.length >= a.hunters.length + a.runners.length)
      assert.ok(new Set(a.exits.map((n) => bearing(map, map.runnerStarts[0], n))).size >= 4)
      choices.add(a.exits.slice().sort().join('|'))
    }
    assert.ok(choices.size > 1)
    assert.ok(sets.runners.size > 1 && sets.hunters.size > 1)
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
  const [tj, qd, nb] = ['天津', '青岛', '宁波'].map(cityBoard)
  assert.ok(tj.lines.some((l) => l.id === 'Z4' && l.stops.includes('北塘')))
  assert.equal(plan(tj, '东海路', '9', '北塘', 0)?.cost, 3)
  assert.equal(qd.lines.find((l) => l.service === 'tram')?.stops.length, 12)
  assert.ok(qd.lines.find((l) => l.id === '8')?.stops.includes('胶东机场'))
  assert.deepEqual(nb.lines.find((l) => l.id === '甬余')?.stops, ['宁波火车站', '余姚站', '牟山站'])
  assert.equal(nb.stations['杭州南站'], undefined)
  assert.equal(
    fullMaps.reduce((n, m) => n + Object.keys(m.stations).length, 0),
    5328,
  )
  assert.equal(
    fullMaps.reduce((n, m) => n + m.lines.length, 0),
    326,
  )
})

test('苏州有轨电车双向分岔，共线站不重复收费或虚增换乘站', () => {
  const m = cityBoard('苏州')
  const stops = (id: string) => m.lines.find((l) => l.id === id)!.stops
  const a = stops('苏T2A'),
    b = stops('苏T2B')
  assert.deepEqual(stops('苏T1').slice(5, 12), [
    '苏州乐园',
    '高新区管委会',
    '稼先路',
    '龙山路',
    '嘉陵江路',
    '龙康路',
    '南京大学南',
  ])
  assert.deepEqual(a.slice(0, 3), ['龙康路', '航船浜', '漓江路'])
  assert.deepEqual(b.slice(0, 3), ['南京大学东', '龙塘港路', '航船浜'])
  assert.deepEqual(a.slice(1, -1), b.slice(2, -1))
  assert.equal(new Set([...a, ...b]).size, 16)
  assert.deepEqual(a.slice(-2), ['鸿福路', '文昌路'])
  assert.deepEqual(b.slice(-2), ['鸿福路', '苏州新区火车站'])
  assert.equal(network(m).hubs.has('通安'), false)
  assert.equal(changeFare(m, '航船浜', '苏T2A', '苏T2B'), 0)
  assert.equal(changeFare(m, '龙康路', '苏T1', '苏T2A'), 1)
})

test('贯通交路按停靠站计费，越行站和暂缓站不能落脚', () => {
  const stops = (city: string, id: string) => cityBoard(city).lines.find((l) => l.id === id)!.stops
  assert.deepEqual(
    stops('杭州', '10').slice(0, 11),
    '德清高铁站 浙工大莫干山校区 德清体育中心 春晖公园 地信小镇 启航路 仁和 东山漾 云会 双陈 逸盛路'.split(
      ' ',
    ),
  )
  assert.equal(stops('北京', '亦T1').at(-1), '屈庄')
  assert.deepEqual(stops('广州', '4').slice(7, 10), ['新造', '官桥', '石碁'])
  assert.deepEqual(
    stops('广州', '12').slice(8, 17),
    '广州体育馆 景泰 柯子岭 中医药大学 麓湖 建设六马路 烈士陵园 东湖 二沙岛'.split(' '),
  )
  assert.equal(stops('广州', '13').length, 34)
  assert.ok(stops('广州', '13').includes('建设六马路'))
  assert.equal(stops('重庆', '璧云').length, 15)
  assert.equal(stops('武汉', '光L3').length, 15)
  assert.ok(stops('武汉', '光L1').includes('华夏学院'))
  assert.ok(!stops('武汉', '光L2').includes('光谷大道'))
  assert.equal(plan(cityBoard('成都'), '龙泉驿火车站', '2', '龙泉驿火车站南', 0)?.cost, 2)
})

test('接续站不可撤离，共用最后一段轨道的实际尽头可撤离', () => {
  const wx = cityBoard('无锡')
  assert.ok(!wx.exits.includes('堰桥'))
  assert.ok(wx.exits.includes('江阴外滩'))
  assert.ok(!cityBoard('徐州').exits.includes('徐州东站'))
  assert.ok(!cityBoard('上海').exits.includes('沈杜公路'))
  assert.ok(!cityBoard('天津').exits.includes('东海路'))
  assert.ok(!cityBoard('广州').exits.includes('海傍'))
  const su = cityBoard('苏州')
  assert.ok(network(su).hubs.has('桑田岛'))
  assert.ok(su.exits.includes('桑田岛'))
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
        assert.equal(
          changeFare(m, n, from, to),
          fee + Number(fast(network(m).services.get(to))) - Number(m.mode === 'express'),
        )
        assert.equal(
          changeFare(m, n, to, from),
          fee + Number(fast(network(m).services.get(from))) - Number(m.mode === 'express'),
        )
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
  for (let i = 0; i < 3; i++) {
    const h = opening(m, m.settings, i).hunters
    for (const n of ['机场', '福永', '机场北', '福海西', '宝安中心', '前湾', '南油'])
      assert.ok(!h.includes(n), n)
  }
})

test('逐赛制推荐技能可直接装备，最大人数开局也有足够的独立撤离点', () => {
  for (const { board: m } of boards) {
    const { settings } = m
    const cast = createGame(m, settings, 5127).players
    for (const p of cast) assert.equal(p.ability, settings.abilities?.[p.id] ?? p.role, m.id + ' ' + p.id)
    const largest = { ...settings, ...teamOptions(m).at(-1)! }
    assert.ok(m.exits.length > largest.gates)
    for (const opts of [settings, largest]) {
      const sets = new Set<string>()
      for (let seed = 705; seed < 715; seed++) {
        const { exits, hunters, runners } = deployment(m, opts, seed)
        assert.equal(hunters.length, opts.hunters, m.id)
        assert.equal(runners.length, opts.runners, m.id)
        assert.equal(exits.length, opts.gates, m.id)
        assert.equal(
          new Set([...exits, ...hunters, ...runners]).size,
          opts.hunters + opts.runners + opts.gates,
          m.id,
        )
        assert.ok(exits.length >= runners.length + hunters.length, m.id)
        assert.ok(new Set(exits.map((n) => bearing(m, m.runnerStarts[0], n))).size >= 4, m.id)
        sets.add([...exits].sort().join('/'))
      }
      assert.ok(sets.size >= 2, m.id)
    }
  }
})

test('五座小城分别保留本地完整交路、站数和两端，城市规则只出现一次', () => {
  const names = new Set(boards.map((b) => b.board.name))
  assert.equal(names.size, boards.length)
  assert.equal(boards.filter((e) => e.board.compact).length, 5)
  for (const [city, n, details] of [
    ['石家庄', 64, ['1 槐安西路 东洋 30', '2 柳辛庄 嘉华路 15', '3 西三庄 乐乡 22']],
    [
      '徐州',
      70,
      ['1 路窝 徐州东站 18', '2 客运北站 新城区东 20', '3 振兴大道 银山 22', '6 徐州东站 铜山中医院 16'],
    ],
    [
      '无锡',
      94,
      [
        'S1 堰桥 江阴外滩 10',
        '1 堰桥 南方泉 27',
        '2 无锡东站 梅园开原寺 21',
        '3 苏庙 硕放机场 21',
        '4 刘潭 锡士路 24',
      ],
    ],
    [
      '南宁',
      95,
      [
        '1 火车东站 石埠 25',
        '2 西津 坛泽 23',
        '3 科园大道 平良立交 23',
        '4 洪运路 龙岗 18',
        '5 国凯大道 金桥客运站 17',
      ],
    ],
    [
      '南昌',
      113,
      ['1 昌北机场 麻丘 34', '2 南路 南昌东站 37', '3 京东大道 银三角北 22', '4 白马山 鱼尾洲 29'],
    ],
  ] as const) {
    const m = cityBoard(city)
    assert.ok(m.compact)
    assert.equal(Object.keys(m.stations).length, n)
    assert.deepEqual(
      m.lines.map((l) => [l.id, l.stops[0], l.stops.at(-1), l.stops.length].join(' ')),
      details,
    )
  }
  assert.equal(cityBoard('无锡').lines.find((l) => l.id === 'S1')?.service, 'regional')
  assert.throws(() => cityBoard('shanghai-orbit'), RangeError)
})
test('各城候选末端都能入选也能轮休，环线优惠只落到现有环线', () => {
  const loops: string[] = []
  for (const { board: b } of boards) {
    const picked = new Set<string>(),
      spare = new Set<string>()
    for (let seed = 0; seed < 128; seed++) {
      const { exits } = opening(b, b.settings, seed)
      for (const n of b.exits) (exits.includes(n) ? picked : spare).add(n)
      if (picked.size === b.exits.length && spare.size === picked.size) break
    }
    assert.equal(picked.size, b.exits.length, b.name + ' 有无法抽取的出口')
    assert.equal(spare.size, b.exits.length, b.name + ' 有每局必开的出口')
    for (const l of b.lines)
      if (l.service === 'orbit') {
        assert.ok(l.loop)
        loops.push(b.name + l.id)
      }
  }
  assert.deepEqual(loops.sort(), ['成都7', '重庆环', '武汉12'].sort())
})
