import test from 'node:test'
import { strict as assert } from 'node:assert'
import { cityBoard } from '../src/maps/catalog'
import { roll, move, legalMoves } from '../src/game/engine'
import { recordTrip, usableFootage } from '../src/ui/review'
import { park, saveRecent, readRecent, slots, type Recent } from '../src/ui/recent'
import { fresh, packSession, read, resumeSession, save, storageKey } from '../src/ui/session'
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

test('切换对局时保留独立的未完和赛后名额，双人读档遮蔽视野，零进度不入档', () => {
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
      rows = park(rows, ended, undefined, 2 * i)
      rows = park(rows, ongoing(i), undefined, 2 * i + 1)
    }
    assert.equal(rows.length, slots * 2)
    assert.equal(park(rows, fresh(map, map.settings)), rows)
    assert.equal(saveRecent(rows), true)
    assert.equal(disk.size, 1)
    const stored = read<Recent[]>('recent', [])
    assert.equal(stored.length, slots * 2)
    assert.ok(stored.every((row) => !row.match.s.map))
    const archive = readRecent()
    assert.deepEqual(
      archive.map((row) => row.match.seed),
      [5, 25, 4, 24, 3, 23],
    )
    for (const { match } of archive) {
      assert.equal(match.s.map, map)
      assert.equal(match.pass, !match.s.winner)
      if (match.s.winner) {
        assert.ok(usableFootage(match.history, match.s))
        assert.ok(match.history.steps.length)
      }
    }
    const picked = archive[2]
    const swapped = park(archive, ongoing(8), picked)
    assert.deepEqual(
      swapped.map((row) => row.match.seed),
      [8, 5, 25, 24, 3, 23],
    )
    assert.equal(park(swapped, fresh(map, map.settings), swapped[0]).length, slots * 2 - 1)
    const next = resumeSession(picked.match)
    assert.deepEqual(next, picked.match)
    assert.equal(archive.length, slots * 2)
  })
})

test('档案逐局校验，损坏时间戳和无效站点不影响其他存档及其待选事件', () => {
  onDevice((disk) => {
    const p = ongoing(559)
    p.s.phase = 'choice'
    p.s.pending = stories[0]
    const match = packSession(p)
    const bad = ongoing(98)
    bad.s.players[0].station = '无此站'
    save('recent', [
      null,
      { at: Number.MAX_SAFE_INTEGER, match },
      { at: 3, match: packSession(bad) },
      { at: 4, match },
      { at: 5, match: { s: { turn: 'x' } } },
    ])
    const valid = readRecent()
    assert.equal(valid.length, 1)
    assert.ok(valid[0].match.pass)
    assert.deepEqual(valid[0].match.s.pending, stories[0])
    assert.deepEqual(valid[0].match.s, p.s)
    save('recent', {})
    assert.deepEqual(readRecent(), [])
    disk.set(storageKey('recent'), '{broken')
    assert.deepEqual(readRecent(), [])
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Quota')
      },
    })
    assert.equal(saveRecent(valid), false)
    assert.equal(save('current', match), false)
    assert.deepEqual(readRecent(), [])
  })
})

test('单城固定规则与旧局分开写入，护照和常用阵容仍可读取', () => {
  onDevice((disk) => {
    const previous = JSON.stringify({ s: { settings: { contacts: 0 } } })
    disk.set('metro:3.0:current', previous)
    disk.set('metro:3.0:recent', '[{}]')
    disk.set('metro:2.0:passport', '{"miles":27}')
    disk.set('metro:2.0:formations-runner', '[1]')
    assert.equal(read('current', null), null)
    assert.deepEqual(readRecent(), [])
    assert.deepEqual(read('passport', null), { miles: 27 })
    assert.deepEqual(read('formations-runner', null), [1])
    assert.ok(save('current', packSession(fresh(map, map.settings))))
    assert.ok(saveRecent([]))
    assert.equal(disk.get('metro:3.0:current'), previous)
    assert.equal(disk.get('metro:3.0:recent'), '[{}]')
    assert.ok(disk.get(storageKey('current')))
  })
})
