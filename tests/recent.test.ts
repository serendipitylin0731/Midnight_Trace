import test from 'node:test'
import { strict as assert } from 'node:assert'
import { cityBoard } from '../src/maps/catalog'
import { roll, move, legalMoves } from '../src/game/engine'
import { recordTrip, usableFootage } from '../src/ui/review'
import { rememberResult, slots, type Recent } from '../src/ui/recent'
import { fresh, lobbySession, packSession, read, resumeSession, storageKey } from '../src/ui/session'
import { stories } from '../src/game/stories'

function onDevice(run: (disk: Map<string, string>) => void) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  const disk = new Map<string, string>()
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => disk.get(key),
      setItem: (key: string, data: string) => disk.set(key, data),
    },
  })
  try {
    run(disk)
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
}

const map = cityBoard('shanghai')
function ongoing(seed: number) {
  const game = fresh(map, map.settings, ['runner1', 'hunter1'], seed)
  game.s = roll(game.s)
  game.pass = false
  return game
}

test('只在内存保留已结束对局的复盘，未结束和投降对局不入档', () => {
  onDevice((disk) => {
    let rows: Recent[] = []
    for (let i = 0; i < slots + 3; i++) {
      const ended = ongoing(i + 20)
      // A single final action suffices to exercise real end-of-game saves.
      const raw = ended.s
      raw.turn = raw.players.length - 1
      raw.round = raw.settings.rounds
      const step = legalMoves(raw)[0]
      ended.s = move(raw, step)
      ended.history = recordTrip(ended.history, raw, ended.s, step)
      assert.equal(ended.s.phase, 'end')
      rows = rememberResult(rows, ended, 2 * i)
      assert.equal(rememberResult(rows, ended), rows)
      assert.equal(rememberResult(rows, ongoing(i)), rows)
      assert.equal(rememberResult(rows, { ...ended, surrendered: 'runner', runId: 'skip' }), rows)
    }
    assert.equal(rows.length, slots)
    assert.deepEqual(
      rows.map((r) => r.match.seed),
      [25, 24, 23],
    )
    assert.ok(rows.every(({ match }) => usableFootage(match.history, match.s)))
    assert.equal(disk.size, 0)
  })
})

test('不恢复上次比赛，不删除旧版本进度和收藏', () =>
  onDevice((disk) => {
    const past = ongoing(832)
    past.s.pending = stories[0]
    past.s.phase = 'choice'
    const serialized = JSON.stringify(packSession(past))
    disk.set(storageKey('current'), serialized)
    disk.set(storageKey('recent'), 'invalid')
    disk.set(storageKey('passport'), '{"miles":22}')
    const next = lobbySession()
    assert.notEqual(next.runId, past.runId)
    assert.equal(next.s.phase, 'roll')
    assert.deepEqual(read('passport', null), { miles: 22 })
    assert.equal(disk.get(storageKey('current')), serialized)
    assert.equal(disk.get(storageKey('recent')), 'invalid')
    assert.equal(disk.size, 3)
    const asFixture = resumeSession(JSON.parse(serialized))!
    assert.deepEqual(asFixture.s.pending, stories[0])
    assert.equal(asFixture.pass, true)
    assert.equal(resumeSession({ s: { turn: 'x' } }), null)
  }))
