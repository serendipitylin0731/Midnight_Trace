import test from 'node:test'
import { strict as assert } from 'node:assert'
import { experimentCrew, runTrial, difference, mergeTrials } from '../scripts/skillSample'
import { cityBoard } from '../src/maps/catalog'
import { roles } from '../src/game/roles'
import { skillChoices } from '../src/game/abilities'
import { createGame } from '../src/game/engine'
import { validSettings } from '../src/ui/saves'
import { clearRouteCache } from '../src/game/ai'

test('技能试验每个组合只改变轮值席的主动技能，其他角色、顺序、技能、开局一致', () => {
  const m = cityBoard('shanghai', 'full')
  for (const role of Object.keys(roles)) {
    const count = roles[role].side === 'hunter' ? m.settings.hunters : m.settings.runners
    for (let i = 0; i < count; i++) {
      const seed = 193497 + i
      const { slot, variants } = experimentCrew(m.settings, role, i, seed)
      const baseline = createGame(m, variants[0], seed)
      const expected = skillChoices(role)
      assert.equal(new Set(expected).size, 4)
      for (const [j, settings] of variants.entries()) {
        assert.ok(validSettings(settings, m))
        const s = createGame(m, settings, seed)
        assert.equal(s.players[slot].role, role)
        assert.equal(s.players[slot].ability, expected[j])
        assert.deepEqual(s.exits, baseline.exits)
        assert.deepEqual(s.chances, baseline.chances)
        assert.deepEqual(
          s.players.map((p, k) => (k === slot ? { ...p, ability: expected[0] } : p)),
          baseline.players,
        )
      }
    }
  }
})
test('配对差保留胜负分歧，城市加总不改变每局分母', () => {
  const m = cityBoard('changsha', 'full')
  const a = runTrial(m, 'swallow', 8, 2738796)
  const b = mergeTrials([a, a])
  assert.equal(b.n, 16)
  for (let i = 0; i < 4; i++) {
    assert.equal(b.arms[i].wins, a.arms[i].wins * 2)
    assert.equal(b.arms[i].uses, a.arms[i].uses * 2)
    for (let k = i + 1; k < 4; k++) {
      assert.ok(b.split[4 * i + k] <= b.n)
      assert.ok(b.split[4 * i + k] >= Math.abs(b.arms[i].wins - b.arms[k].wins))
      assert.equal(difference(b, i, k).delta + difference(b, k, i).delta, 0)
    }
  }
  clearRouteCache(m)
})
