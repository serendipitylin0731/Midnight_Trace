import { highlight } from '../src/ui/alerts'
import test from 'node:test'
import { strict as assert } from 'node:assert'
import { fresh, resumeSession, lobbySession, save, settingsFor, type Session } from '../src/ui/session'
import { cityRules, validSave, validSettings } from '../src/ui/saves'
import { checkedPassport, emptyPassport } from '../src/ui/passport'
import { boards, cityBoard } from '../src/maps/catalog'
import { probe, roll } from '../src/game/engine'
import { openPatrol } from '../src/game/patrol'
import { stories } from '../src/game/stories'
import { draftLineup } from '../src/game/lineup'
function persisted(v: Session): Session {
  return JSON.parse(JSON.stringify({ ...v, s: { ...v.s, map: undefined } }))
}
test('all city presets and randomized seats are valid after serialization', () => {
  for (const { board: m } of boards) {
    assert.ok(validSettings(m.settings, m), m.id)
    const g = fresh(m, draftLineup(m.settings, 12), [], 12)
    assert.ok(validSave(persisted(g), m), m.id)
  }
})
test('旧版改道预告不能把接续站重新加入撤离点', () => {
  const map = cityBoard('广州')
  const game = persisted(fresh(map, map.settings, [], 19))
  assert.ok(validSave(game, map))
  game.s.ops.shift!.opening[0] = '海傍'
  assert.ok(!validSave(game, map))
})
test('probed turns, choice screens and completed games survive reload', () => {
  for (const { board: m } of boards.slice(0, 5)) {
    const g = fresh(m, m.settings, [], 14140)
    g.s.round = 2
    g.s.turn = g.s.settings.runners
    openPatrol(g.s)
    g.s = probe({ ...roll(g.s), points: 4 }, { kind: 'focus', center: g.s.players[g.s.turn].station })
    assert.ok(validSave(persisted(g), m))
    const emptyFrame = persisted(g)
    emptyFrame.s.intel.patrols![0].circles = []
    assert.ok(!validSave(emptyFrame, m))
    const broken = persisted(g)
    broken.s.intel.reports[0].center = '不存在'
    assert.ok(!validSave(broken, m))
    g.s.winner = 'hunter'
    g.s.phase = 'end'
    assert.ok(validSave(persisted(g), m))
  }
  const m = boards[0].board
  const g = fresh(m, m.settings)
  g.s = roll(g.s)
  g.s.phase = 'choice'
  g.s.pending = stories[0]
  assert.ok(validSave(persisted(g), m))
})
test('the lobby never restores saved games and malformed test fixtures fail validation', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const storage = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: (k: string) => storage.get(k), setItem: (k: string, v: string) => storage.set(k, v) },
    configurable: true,
  })
  try {
    const m = cityBoard('chengdu')
    const game = fresh(m, m.settings, ['runner1', 'hunter2'], 72)
    game.pass = false
    save('current', persisted(game))
    const active = resumeSession(persisted(game))!
    assert.equal(lobbySession().board, boards[0].id)
    assert.equal(active.pass, true)
    assert.equal(active.seed, 72)
    assert.equal(active.s.map, m)
    for (const data of [
      {},
      '',
      { board: m.id, s: { players: {} } },
      { ...game, s: { ...game.s, turn: -1 } },
      { ...game, humans: undefined },
    ]) {
      save('current', data)
      assert.equal(resumeSession(data), null)
      assert.equal(lobbySession().board, boards[0].id)
    }
    for (const data of [
      { ...m.settings, runners: 90 },
      { ...m.settings, hunters: 2 },
      { ...m.settings, hunterRoles: ['bad'] },
    ]) {
      save('settings:' + m.id, data)
      assert.equal(settingsFor(m), m.settings)
    }
    const g = persisted(game)
    g.s.players[0].station = '失效的站名'
    assert.ok(!validSave(g, m))
    assert.deepEqual(checkedPassport({ ...emptyPassport(), roles: ['retired'] }), emptyPassport())
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('board notifications exclude hidden routes, unannounced cards and other players’ chance draws', () => {
  const m = boards[0].board
  const { s } = fresh(m, m.settings, ['runner1'], 73)
  const p = s.players[0]
  const privateEvent = {
    ...s,
    logs: [
      ...s.logs,
      { round: 1, type: 'chance' as const, audience: 'runner' as const, text: p.name + ' 得到专属道具' },
    ],
  }
  assert.ok(highlight(s, privateEvent, p)?.text.includes('飞影'))
  for (const other of s.players.slice(1)) assert.equal(highlight(s, privateEvent, other), null)
  const publicEvent = {
    ...privateEvent,
    logs: [
      ...privateEvent.logs,
      { round: 1, type: 'escape' as const, audience: 'both' as const, text: p.name + ' 撤离' },
    ],
  }
  for (const viewer of s.players) assert.equal(highlight(s, publicEvent, viewer)?.text, '飞影 撤离')
})

test('同城读档不会继承其他规则，调整人数和技能仍可恢复', () => {
  for (const { board } of boards) {
    const s = draftLineup(board.settings, 85)
    assert.ok(validSettings(s, board))
    for (const field of cityRules) {
      assert.equal(validSettings({ ...s, [field]: s[field]! + 1 }, board), false, board.name + field)
    }
  }
})
