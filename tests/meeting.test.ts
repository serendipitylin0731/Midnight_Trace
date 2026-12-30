import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard } from '../src/maps/catalog'
import { opening, deployment, fillTeamStarts } from '../src/game/setup'
import { createGame, legalMoves, move, visibleLogs, visiblePlayers } from '../src/game/engine'
import { availableMeetings, needsMeeting, willEscape, meetingRule } from '../src/game/operations'
import { validSave } from '../src/ui/saves'
import { fresh } from '../src/ui/session'

const map = cityBoard('shanghai')
const seed = 421
test('验票图开局时预览与实战共用本局抽选，不能部署在目标站或借用另一局的候选站', () => {
  const board = cityBoard('姑苏水巷')
  const cfg = board.settings
  const draw = opening(board, cfg, seed)
  const other = opening(board, cfg, seed + 1)
  const picks = {
    runners: draw.runners.slice(0, cfg.runners),
    hunters: draw.hunters.slice(0, cfg.hunters),
  }
  const game = createGame(board, cfg, seed, picks)
  assert.ok(draw.checkpoints.length && draw.meetings.length)
  assert.deepEqual(game.ops.checkpoints, draw.checkpoints)
  assert.deepEqual(game.meetings, draw.meetings)
  for (const side of ['runners', 'hunters'] as const) {
    const stale = other[side].find((n) => !draw[side].includes(n))
    assert.ok(stale)
    for (const spot of [draw.meetings[0], draw.checkpoints[0], draw.exits[0], stale]) {
      const invalid = { ...picks, [side]: [spot, ...picks[side].slice(1)] }
      assert.throws(() => createGame(board, cfg, seed, invalid), RangeError)
    }
  }
})

function stage(contacts: number) {
  const s = createGame(map, { ...map.settings, contacts, chances: 0 }, seed)
  s.turn = 0
  s.phase = 'move'
  s.points = 4
  for (const [i, p] of s.players.entries())
    p.station = ['人民广场', '莘庄', '富锦路', '虹桥火车站', '龙阳路', '五角场', '花桥', '东方体育中心'][i]
  s.players[0].line = '2'
  if (contacts) {
    s.meetings = ['南京东路', '世纪大道', '花桥']
    s.gap = 10
  }
  s.exits = ['陆家嘴']
  return s
}
test('只恢复本城要求的联络次数。未完成时可到出口但不能撤离', () => {
  for (const contacts of [0, 1, 2]) {
    const session = fresh(map, { ...map.settings, contacts }, ['runner1'], seed)
    assert.equal(validSave(session, map), contacts === map.settings.contacts)
    assert.equal(!!session.s.meetings.length, contacts > 0)
    assert.match(meetingRule(session.s), /联络/)
    const s = stage(contacts)
    const trip = legalMoves(s).find((m) => m.to === '陆家嘴')!
    assert.ok(trip.path.includes('南京东路'))
    assert.equal(willEscape(s, s.players[0], trip), contacts === 0)
    const t = move(s, trip)
    assert.equal(t.players[0].escaped, contacts === 0)
    assert.deepEqual(t.players[0].visits, [])
  }
  assert.throws(() => createGame(map, { ...map.settings, contacts: 3 }, seed), RangeError)
  assert.equal(map.settings.contacts, 1)
  assert.equal(cityBoard('chengdu').settings.contacts, 2)
})
test('必须停靠才登记，不能原地领、重复领，也不能通过日志偷看进度', () => {
  const s = stage(2)
  const n = move(
    s,
    legalMoves(s).find((m) => m.to === '南京东路')!,
  )
  const p = n.players[0]
  assert.deepEqual(p.visits, ['南京东路'])
  assert.deepEqual(s.players[0].visits, [])
  assert.deepEqual(availableMeetings(n, p), ['花桥'])
  assert.ok(!visibleLogs(n, 'hunter').some((e) => e.text.includes('完成联络')))
  p.revealed = true
  assert.deepEqual(visiblePlayers(n, 'hunter').find((q) => q.id === p.id)!.visits, [])
  const hold = stage(2)
  hold.players[0].station = '南京东路'
  assert.deepEqual(move(hold, legalMoves(hold)[0]).players[0].visits, [])
  const ready = stage(1)
  ready.players[0].visits = ['南京东路']
  assert.equal(needsMeeting(ready, ready.players[0]), false)
  const left = move(
    ready,
    legalMoves(ready).find((m) => m.to === '陆家嘴')!,
  )
  assert.ok(left.players[0].escaped)
  assert.equal(left.winner, null)
  assert.equal(left.exits.length, 0)
})
test('电脑在玩家锁定后补齐空席，保留非首席和不相邻的真人落点', () => {
  const cfg = map.settings
  const zones = opening(map, cfg, seed)
  const manual = {
    runners: ['', zones.runners[1], ''],
    hunters: ['', zones.hunters[5], '', '', zones.hunters[0]],
  }
  const positions = {
    runners: fillTeamStarts(map, 'runner', zones.runners, manual.runners, 7),
    hunters: fillTeamStarts(map, 'hunter', zones.hunters, manual.hunters, 11),
  }
  const game = createGame(map, cfg, seed, positions)
  assert.equal(game.players.find((p) => p.id === 'runner2')!.station, zones.runners[1])
  assert.equal(game.players.find((p) => p.id === 'hunter2')!.station, zones.hunters[5])
  assert.equal(game.players.find((p) => p.id === 'hunter5')!.station, zones.hunters[0])
  assert.equal(new Set(game.players.map((p) => p.station)).size, game.players.length)
  assert.deepEqual(manual.runners, ['', zones.runners[1], ''])
})

test('电脑按公开联络站选点，换随机种子或候选顺序不影响部署', () => {
  const options = ['安亭', '人民广场', '五角场']
  const deploy = (meeting: string, seed: number, pool = options) =>
    fillTeamStarts(map, 'runner', pool, ['', '五角场'], seed, {
      meetings: [meeting],
      exits: ['花桥', '陆家嘴'],
    })
  assert.deepEqual(deploy('南京东路', 12), ['人民广场', '五角场'])
  assert.deepEqual(deploy('南京东路', 55, options.slice().reverse()), ['人民广场', '五角场'])
  assert.deepEqual(deploy('兆丰路', 12), ['安亭', '五角场'])
})

test('出生站须在本方范围且唯一，更改一队的秘密选择不会改变公开布点', () => {
  const cfg = map.settings
  const o = opening(map, cfg, seed)
  const a = deployment(map, cfg, seed)
  const b = { runners: o.runners.slice(-cfg.runners), hunters: a.hunters }
  const first = createGame(map, cfg, seed, a),
    second = createGame(map, cfg, seed, b)
  assert.deepEqual(first.exits, second.exits)
  assert.deepEqual(first.meetings, second.meetings)
  assert.deepEqual(first.chances, second.chances)
  assert.deepEqual(first.ops, second.ops)
  assert.deepEqual(first.players.slice(cfg.runners), second.players.slice(cfg.runners))
  assert.throws(
    () => createGame(map, cfg, seed, { ...b, runners: b.runners.map(() => o.runners[0]) }),
    RangeError,
  )
  assert.throws(
    () => createGame(map, cfg, seed, { ...b, hunters: [o.runners[0], ...a.hunters.slice(1)] }),
    RangeError,
  )
  assert.equal(
    new Set([...a.runners, ...a.hunters, ...a.exits, ...a.meetings]).size,
    cfg.runners + cfg.hunters + cfg.gates + a.meetings.length,
  )
})
