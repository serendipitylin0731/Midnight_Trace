import { radiusFor } from '../src/game/intel'
import { packages } from '../src/game/supplies'
import { cards } from '../src/game/cards'
import test from 'node:test'
import assert from 'node:assert/strict'
import { abilities, canCast, equipped, skillChoices } from '../src/game/abilities'
import { roles, roleIds, organizations } from '../src/game/roles'
import { links, pairing, linkActive } from '../src/game/links'
import {
  canUseCard,
  castSkill,
  createGame,
  legalMoves,
  move,
  probe,
  roll,
  useCard,
  visiblePlayers,
} from '../src/game/engine'
import { fullMaps } from '../src/maps/full'
import { lineCount } from '../src/game/passives'
import { isInterchange } from '../src/game/rail'
import type { GameState } from '../src/game/types'

const map = fullMaps[0]
function state(id: string, skill?: string) {
  const r = roles[id]
  const s = createGame(
    map,
    { ...map.settings, [r.side + 'Roles']: [id], abilities: { [r.side + '1']: skill ?? id } },
    368,
  )
  s.turn = s.players.findIndex((p) => p.role === id)
  return s
}
function wait(s: GameState) {
  const t = roll(s)
  return move(t, legalMoves(t)[0])
}

test('50 个角色按组织各 5 人，30 组联动有唯一触发条件与合法同阵营配对', () => {
  const used = new Set(links.map((l) => l.name))
  assert.equal(used.size, 30)
  assert.equal(Object.keys(roles).length, 50)
  assert.equal(new Set(Object.values(roles).map((r) => r.name)).size, 50)
  assert.equal(new Set(Object.values(roles).map((r) => r.skill)).size, 50)
  for (const k of Object.keys(organizations))
    assert.equal(Object.values(roles).filter((r) => r.org === k).length, 5)
  for (const [a, x] of Object.entries(roles))
    for (const [b, y] of Object.entries(roles)) {
      assert.equal(!!pairing(a, b), x.side === y.side)
      assert.equal(pairing(a, b), pairing(b, a))
    }
  for (const l of links) {
    assert.ok(linkActive(l, l.first) && linkActive(l, l.first + l.every))
    assert.ok(!linkActive(l, l.first - 1) && !linkActive(l, l.first + 1))
  }
})
test('相邻席位锁定联动，首尾配对，离场后不改组，无效和重复角色自动改正', () => {
  const s = createGame(
    map,
    { ...map.settings, runnerRoles: ['swift', 'swift', 'guide'], hunterRoles: ['guide'] },
    1332,
    undefined,
    { swift: { ability: 'swift', level: 1, copies: 0, bonds: ['luck'] } },
  )
  assert.equal(new Set(s.players.map((p) => p.role)).size, s.players.length)
  assert.equal(s.players[0].partner, s.players[1].role)
  assert.equal(s.players[2].partner, 'swift')
  assert.equal(s.players.at(-1)!.partner, s.players[3].role)
  s.players[1].captured = true
  const r = roll({ ...s, round: 3 })
  assert.ok(r.triggers.includes('公路电台'))
  assert.ok(r.players[0].hand.includes('boost'))
  assert.equal(r.players[0].partner, s.players[1].role)
})
test('按等级装备的 94 项主动均能发动，无效配置不会借用对方技能', () => {
  const fired = new Set<string>()
  for (const side of ['runner', 'hunter'] as const)
    for (const role of roleIds(side)) {
      const choices = skillChoices(role)
      assert.equal(new Set(choices).size, { B: 1, A: 2, S: 3, SR: 4 }[roles[role].rank])
      assert.equal(equipped(role, side === 'runner' ? 'hound' : 'swift'), role)
      for (const id of choices) {
        const raw = state(role, id)
        const p = raw.players[raw.turn],
          skill = abilities[id]
        assert.equal(p.ability, id)
        assert.equal(castSkill(raw), raw)
        const station = Object.keys(map.stations).find(
          (n) =>
            isInterchange(map, n) === (skill.when === 'hub') && !raw.players.some((q) => q.station === n),
        )!
        p.station = station
        raw.round = 2
        const rolled = roll(raw)
        rolled.die = 1
        rolled.points = 1
        const actor = rolled.players[rolled.turn]
        actor.shield = true
        actor.hand = ['shield', 'reroll']
        if (skill.when === 'locked') rolled.players[0].revealed = true
        const before = JSON.stringify(rolled)
        assert.ok(canCast(rolled), id)
        const t = castSkill(rolled)
        assert.equal(before, JSON.stringify(rolled))
        assert.equal(castSkill(t), t)
        assert.ok(t.cast && t.players[t.turn].stats.skills === 1)
        assert.ok(t.players[t.turn].ready > 1)
        assert.ok(legalMoves(t).length >= 1)
        assert.ok(t.players.every((p) => p.hand.length <= 3))
        assert.equal(t.triggers.at(-1), skill.name)
        fired.add(id)
      }
    }
  assert.equal(fired.size, 94)
  assert.deepEqual(fired, new Set(Object.keys(roles).flatMap(skillChoices)))
})
test('技能与道具分开计数，到期恢复。重掷不重复消耗、送牌或触发联动', () => {
  const raw = state('moon', 'pace')
  assert.ok(!canCast(roll(raw)))
  raw.round = 2
  const t = roll(raw),
    heir = t.players[1]
  const hand = heir.hand.slice()
  const u = castSkill(t)
  assert.equal(u.points, t.points + 1)
  assert.equal(u.players[0].ready, 5)
  u.die = 1
  u.players[0].hand = ['reroll']
  assert.equal(canUseCard(u, 'reroll'), true)
  const card = useCard(u, 'reroll')
  assert.ok(card.cast && card.usedCard === 'reroll')
  assert.deepEqual(card.players[1].hand, hand)
  const next = { ...wait(card), round: 3, turn: card.turn }
  assert.ok(!canCast(roll(next)))
  assert.ok(canCast(roll({ ...next, round: 5 })))
})
test('强化探测必须在探测前使用，满级也不会看穿隐身。对方看不到私有状态', () => {
  const s = state('radar')
  s.round = 2
  const hunter = s.players[s.turn],
    runner = s.players[0]
  hunter.station = '人民广场'
  runner.station = '南京东路'
  runner.hidden = true
  const t = roll(s)
  const enhanced = castSkill(t)
  assert.equal(enhanced.mods.radar, (t.mods.radar ?? 0) + 3)
  assert.equal(radiusFor(enhanced, 'line'), 5)
  assert.ok(radiusFor(enhanced, 'focus') > radiusFor(t, 'focus'))
  enhanced.players.filter((p) => p.side === 'runner').forEach((p) => (p.hidden = true))
  const sensed = probe({ ...enhanced, points: 4 }, { kind: 'focus', center: '人民广场' })
  assert.equal(sensed.intel.reports[0].count, 0)
  assert.equal(sensed.turn, t.turn)
  assert.equal(sensed.phase, 'move')
  const v = visiblePlayers(enhanced, 'runner').find((p) => p.id === hunter.id)!
  assert.equal(v.ready, 0)
  assert.equal(v.previous, null)
  assert.deepEqual(v.hand, [])
})
test('一次性被动只结算一次，部分撤离触发援助，三线枢纽按实际线路计', () => {
  const s = state('lamp')
  s.players[1].escaped = true
  const t = roll(s)
  assert.ok(t.players[t.turn].rallied && t.players[t.turn].shield && t.points >= t.die + 2)
  const next = { ...wait(t), round: 2, turn: t.turn }
  assert.ok(!roll(next).triggers.includes('守候'))
  const m = state('matrix')
  m.players[m.turn].station = '人民广场'
  assert.equal(lineCount(m, m.players[m.turn]), 3)
  assert.ok(roll(m).triggers.includes('并网'))
})

test('十组织各有六种对本阵营合法的补给，满手牌折算，下次补给不与手牌重复', () => {
  for (const id of Object.keys(roles)) {
    const pool = packages[roles[id].org]
    assert.equal(new Set(pool).size, 6)
    assert.ok(pool.every((t) => cards[t].side === 'both' || cards[t].side === roles[id].side))
  }
  const s = state('ink')
  s.round = 7
  const e = s.players[0]
  e.partner = 'bridge'
  e.hand = ['wild', 'switchback']
  const after = roll(s).players[0]
  assert.equal(after.hand.length, 3)
  assert.equal(new Set(after.hand).size, 3)
  assert.ok(packages.chart.includes(after.hand[2]))
  e.hand.push('mask')
  const full = roll(s).players[0]
  assert.equal(full.bonus, 1)
  assert.deepEqual(full.hand, e.hand)
})

test('自动获得的换乘优惠可放弃，主动打出换乘卡后不能再改走直行技能', () => {
  const game = state('skater')
  game.round = 2
  const staged = roll(game)
  staged.mods = { pass: 1 }
  staged.points = 6
  assert.ok(canCast(staged))
  const direct = castSkill(staged)
  assert.equal(direct.mods.pass, 0)
  assert.ok(direct.mods.direct)
  assert.ok(legalMoves(direct).every((m) => m.transfer === 0 && m.legs.length <= 1))
  const cardUser = staged.players[staged.turn]
  cardUser.station = '人民广场'
  cardUser.line = '1'
  cardUser.hand = ['transfer']
  staged.mods = {}
  const paid = useCard(staged, 'transfer')
  assert.equal(paid.usedCard, 'transfer')
  assert.equal(canCast(paid), false)
})

test('投递只给下家加速，封存可以在已有两张牌时发动', () => {
  const start = roll({ ...state('swallow'), round: 2 })
  start.players[0].hand = ['shield']
  start.players[0].shield = false
  start.players[1].hand = []
  const sent = castSkill(start)
  assert.deepEqual(sent.players[0].hand, ['shield'])
  assert.equal(sent.players[0].shield, true)
  assert.deepEqual(sent.players[1].hand, ['boost'])
  const amber = roll({ ...state('amber'), round: 2 })
  amber.players[0].hand = ['shield', 'boost']
  const opened = castSkill(amber)
  assert.equal(opened.players[0].hand.length, 3)
  assert.ok(opened.afters.includes('loot'))
  assert.equal(opened.players[0].ready, 5)
})

test('远哨可在扫描前强化范围，也可在扫描后补充行动点', () => {
  const start = { ...roll({ ...state('outpost'), round: 2 }), points: 4 }
  const ally = start.players[start.turn + 1]
  ally.ready = 5
  const sent = castSkill(start)
  assert.equal(sent.points, start.points + 1)
  assert.equal(sent.players[start.turn + 1].ready, 4)
  assert.equal(radiusFor(sent, 'line'), radiusFor(start, 'line') + 1)
  const scanned = probe(start, { kind: 'focus', center: start.players[start.turn].station })
  const follow = castSkill(scanned)
  assert.equal(scanned.points, 3)
  assert.equal(follow.points, 4)
  assert.deepEqual(follow.intel.reports, scanned.intel.reports)
})
