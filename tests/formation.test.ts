import test from 'node:test'
import assert from 'node:assert/strict'
import { draftLineup, switchSeats } from '../src/game/lineup'
import { createGame } from '../src/game/engine'
import { cityBoard } from '../src/maps/catalog'
import { pairing } from '../src/game/links'
test('席位不动，角色携带已装技能交换，首尾搭档随编排更新', () => {
  const m = cityBoard('shanghai', 'full')
  const s = { ...m.settings, abilities: { runner1: 'pace', runner3: 'assist' } }
  const edited = switchSeats(s, 'runner', 0, 1)
  const after = createGame(m, edited, 21)
  const [a, b, c] = after.players
  assert.equal(a.role, 'guide')
  assert.equal(a.ability, 'guide')
  assert.equal(b.role, 'swift')
  assert.equal(b.ability, 'pace')
  assert.equal(b.id, 'runner2')
  assert.equal(c.partner, a.role)
  assert.equal(c.ability, 'assist')
  assert.equal(pairing(b.role, b.partner)?.name, '追风匿迹')
  assert.deepEqual(switchSeats(edited, 'runner', 1, 0), s)
  assert.equal(switchSeats(s, 'hunter', 1, 25), s)
  assert.deepEqual(s.hunterRoles, edited.hunterRoles)
})
test('随机本方不会改变对方的席位、技能和其他棋盘参数', () => {
  const s = cityBoard('suzhou', 'express').settings
  const update = draftLineup(s, 9848, 'hunter')
  assert.deepEqual(update.hunterRoles, s.hunterRoles)
  assert.notDeepEqual(update.runnerRoles, s.runnerRoles)
  assert.equal(update.abilities?.hunter2, s.abilities?.hunter2)
  assert.equal(update.gates, s.gates)
})
