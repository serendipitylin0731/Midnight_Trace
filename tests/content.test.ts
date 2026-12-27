import test from 'node:test'
import assert from 'node:assert/strict'
import { cards } from '../src/game/cards'
import { events, stories, sites } from '../src/game/stories'
import { award } from '../src/game/chance'
import { visibleDevices, place } from '../src/game/devices'
import {
  legalMoves,
  createGame,
  roll,
  move,
  decide,
  visibleLogs,
  visibleChances,
  canUseCard,
  useCard,
  probe,
} from '../src/game/engine'
import { createAgents, takeTurn } from '../src/game/ai'
import { draftLineup } from '../src/game/lineup'
import { fullMaps } from '../src/maps/full'
import type { BoardMap, CardId, GameState } from '../src/game/types'

const board: BoardMap = {
  id: 'line',
  name: '单线',
  title: '',
  description: '',
  stations: {
    A: [0, 0],
    B: [1, 0],
    C: [2, 0],
    D: [3, 0, 'n', 2],
    E: [4, 0],
    F: [5, 0],
    G: [6, 0],
    X: [3, 1],
    Y: [3, 2],
  },
  lines: [
    { id: '1', color: '#ddd', stops: ['A', 'B', 'C', 'D', 'E', 'F', 'G'] },
    { id: '2', color: '#f00', stops: ['D', 'X', 'Y'] },
  ],
  runnerStarts: ['A', 'C'],
  hunterStarts: ['G', 'F'],
  chanceStarts: ['B'],
  exits: ['Y', 'F'],
  settings: {
    runners: 1,
    hunters: 1,
    runnerDie: 4,
    hunterDie: 4,
    rounds: 8,
    radius: 2,
    transfer: 0,
    gates: 2,
    chances: 1,
    refresh: 4,
  },
}
function initial() {
  return createGame(board, board.settings, 2270)
}
function go(state: GameState, to: string) {
  const s = roll(state)
  const path = legalMoves(s).find((m) => m.to === to)
  assert.ok(path)
  return move(s, path)
}
test('52 张道具均可合法使用，阵营限制、技能条件和每次一张独立检查', () => {
  const ids = Object.keys(cards) as CardId[]
  assert.equal(ids.length, 52)
  assert.equal(new Set(ids.map((k) => cards[k].name)).size, ids.length)
  for (const id of ids) {
    const card = cards[id],
      raw = initial()
    raw.turn = card.side === 'hunter' ? 1 : 0
    const actor = raw.players[raw.turn]
    actor.station = id === 'locker' ? 'E' : 'D'
    actor.line = '1'
    actor.ready = 4
    actor.hand = [id, 'jam']
    actor.shield = card.effect.payment === 'shield'
    raw.players[0].revealed = true
    let s = roll(raw)
    s.die = 1
    s.points = 4
    if (id === 'trace') {
      s = probe(s)
      s.locked = false
    }
    assert.ok(canUseCard(s, id), id)
    const t = useCard(s, id)
    assert.equal(t.usedCard, id)
    assert.equal(t.players[t.turn].stats.cards, 1)
    assert.ok(!canUseCard(t, 'jam'))
    assert.ok(t.players.every((p) => p.hand.length <= 3))
    assert.ok(legalMoves(t).length > 0)
    if (card.side !== 'both') {
      s.turn = 1 - s.turn
      s.players[s.turn].hand = [id]
      assert.equal(useCard(s, id), s)
    }
  }
})
test('各类装置只对指定阵营生效。陷阱不会在主人侧暴露目标触发行踪', () => {
  const s = initial()
  place(s, s.players[1], 'snare')
  s.devices[0].station = 'B'
  assert.deepEqual(visibleDevices(s, 'runner'), [])
  const before = visibleDevices(s, 'hunter')
  const t = go({ ...roll(s), points: 3 }, 'C')
  assert.equal(t.players[0].bonus, -1)
  assert.deepEqual(visibleDevices(t, 'hunter'), before)
  assert.ok(!visibleLogs(t, 'hunter').some((l) => l.text.includes('黏胶')))
  const shield = structuredClone(s)
  shield.players[0].shield = true
  assert.equal(go({ ...roll(shield), points: 3 }, 'C').players[0].bonus, 0)
  const friend = initial()
  place(friend, friend.players[0], 'store')
  friend.devices[0].station = 'B'
  const picked = go({ ...roll(friend), points: 3 }, 'C')
  assert.ok(picked.players[0].shield && picked.players[0].hand.length === 3)
  assert.equal(picked.devices.length, 0)
  let tick = t
  while (tick.round < 4) tick = go(tick, tick.players[tick.turn].station)
  assert.equal(tick.devices.length, 0)
})
test('车站事件总数与效果，24 种分支任选且不可重复结算，读档后保持同一结果', () => {
  assert.equal(events.length, 24)
  assert.equal(stories.length, 24)
  assert.equal(new Set([...events, ...stories].map((e) => e.id)).size, 48)
  const raw = initial()
  raw.sites.B = 'choice'
  const s = go(raw, 'B')
  assert.ok(s.phase === 'choice' && s.pending)
  assert.equal(s.turn, 0)
  assert.equal(roll(s), s)
  assert.equal(decide(s, -1), s)
  assert.equal(decide(s, 3), s)
  assert.equal(
    visibleLogs(s, 'hunter').some((l) => l.type === 'chance'),
    false,
  )
  assert.deepEqual(visibleChances(s, 'hunter'), ['B'])
  for (const story of stories) {
    assert.equal(story.options.length, 2)
    const offer = { ...s, pending: story }
    for (const n of [0, 1]) {
      const t = decide(offer, n)
      assert.deepEqual(t, decide(JSON.parse(JSON.stringify(offer)), n))
      assert.equal(t.pending, null)
      assert.equal(t.turn, 1)
      assert.equal(decide(t, 1 - n), t)
      assert.ok(t.players.every((p) => p.hand.length <= 3))
      assert.ok(visibleLogs(t, 'runner').some((l) => l.text.includes(story.options[n].label)))
    }
  }
  const trial = initial()
  trial.players[0].shield = true
  award(trial, trial.players[0], { bad: true, alert: true, lock: 2 }, '延误')
  assert.equal(trial.players[0].revealed, false)
  assert.equal(trial.players[0].ready, 1)
  assert.equal(trial.players[0].shield, false)
})
test('交换窗口展示互异且阵营合法的牌，满手牌时只换最后一张，也能折现', () => {
  const raw = initial()
  raw.sites.B = 'market'
  raw.players[0].hand = ['boost', 'transfer', 'cloak']
  const s = go(raw, 'B')
  const offers = s.pending!.options
  const ids = offers.slice(0, 2).map((o) => o.effect.card!)
  assert.equal(offers.length, 3)
  assert.notEqual(ids[0], ids[1])
  for (const [i, id] of ids.entries()) {
    assert.ok(cards[id].side !== 'hunter' && !s.players[0].hand.includes(id))
    assert.deepEqual(decide(s, i).players[0].hand, ['boost', 'transfer', id])
  }
  const cash = decide(s, 2)
  assert.equal(cash.players[0].bonus, 1)
  assert.deepEqual(cash.players[0].hand, s.players[0].hand)
})
test('随车取货只使用经过的第一处机会，停止后不能再次获得沿途奖励', () => {
  const s = roll(initial())
  s.points = 5
  s.chances = ['B', 'C', 'D']
  s.sites = { B: 'supply', C: 'supply', D: 'event' }
  s.players[0].hand = ['collector']
  const next = go(useCard(s, 'collector'), 'E')
  assert.equal(next.players[0].stats.finds, 1)
  assert.deepEqual(next.claimed.runner, ['B'])
  assert.equal(next.players[0].hand.length, 1)
  const back = go(useCard(s, 'collector'), 'A')
  assert.equal(back.players[0].stats.finds, 0)
})
test('随机阵容与机会完整模拟。双方自动选择事件，所有席位状态可重放', () => {
  for (const map of fullMaps) {
    const lineup = draftLineup(map.settings, 112)
    assert.deepEqual(draftLineup(map.settings, 112), lineup)
    const run = () => {
      let s = createGame(map, lineup, 7891)
      assert.equal(new Set(Object.values(s.sites)).size, Object.keys(sites).length)
      const ai = createAgents(s)
      let n = 0
      while (!s.winner) {
        const p = s.players[s.turn]
        assert.ok(++n <= s.settings.rounds * s.players.length)
        s = takeTurn(s, ai[p.id]).next
        assert.ok(!s.pending)
        assert.ok(s.players.every((q) => q.hand.length <= 3 && !!s.map.stations[q.station]))
      }
      return s
    }
    assert.deepEqual(run(), run())
  }
})
