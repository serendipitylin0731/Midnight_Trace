import { test } from 'node:test'
import { strict as assert } from 'node:assert'
import { formationCard, stageFormation, readCards, collectionLimit, cardKey } from '../src/ui/teams'
import { draftLineup } from '../src/game/lineup'
import { cityBoard } from '../src/maps/catalog'
import { resizeTeams } from '../src/teamSizes'
import { validSettings } from '../src/ui/saves'
import { createGame } from '../src/game/engine'

const sh = cityBoard('shanghai')
const gz = cityBoard('guangzhou')
const small = draftLineup(resizeTeams(sh, sh.settings, { runners: 2, hunters: 3 }), 891)
const large = draftLineup(resizeTeams(gz, gz.settings, { runners: 4, hunters: 5 }), 14819)
test('常用阵容跨城只搬本队技能与顺序，对方配置、人数和费用保留', () => {
  const before = structuredClone(large)
  for (const side of ['runner', 'hunter'] as const) {
    const other = side === 'hunter' ? 'runner' : 'hunter'
    const card = formationCard(small, side, '  月台信使  ')
    assert.equal(card.name, '月台信使')
    const s = stageFormation(large, card)
    assert.deepEqual(formationCard(s, other, '').members, formationCard(large, other, '').members)
    assert.deepEqual(formationCard(s, side, '').members.slice(0, card.members.length), card.members)
    assert.ok(validSettings(s, gz))
    const actual = createGame(gz, s, 414).players.filter((p) => p.side === side)
    assert.deepEqual(
      actual.slice(0, card.members.length).map((p) => ({ role: p.role, skill: p.ability })),
      card.members,
    )
    assert.equal(new Set(actual.map((p) => p.role)).size, actual.length)
    assert.equal(s.runners, large.runners)
    assert.equal(s.hunters, large.hunters)
    assert.equal(s.transfer, large.transfer)
    assert.deepEqual(before, large)
  }
})
test('较大阵容载入小队只让前几人出场，再次载入不重复角色', () => {
  const card = formationCard(large, 'hunter', '')
  const s = stageFormation(small, card)
  assert.deepEqual(formationCard(s, 'hunter', '').members, card.members.slice(0, small.hunters))
  assert.ok(validSettings(s, sh))
  assert.deepEqual(stageFormation(s, card), s)
  assert.equal(new Set(s.hunterRoles).size, s.hunterRoles!.length)
})
test('归档按角色与技能去重，隔离阵营，过滤异常项并限制总量', () => {
  const a = formationCard(small, 'runner', 'A')
  const b = formationCard(small, 'hunter', 'B')
  const extra = Array.from({ length: collectionLimit * 3 }, (_, i) =>
    formationCard(draftLineup(small, 100 * i), 'runner', ''),
  )
  const invalid = [
    null,
    {},
    b,
    { ...a, members: [a.members[0], a.members[0]] },
    { ...a, members: a.members.map((m) => ({ ...m, skill: 'missing' })) },
    { ...a, members: [] },
  ]
  assert.deepEqual(readCards(invalid, 'runner'), [])
  assert.deepEqual(readCards([a, { ...a, name: 'other' }], 'runner'), [a])
  const list = readCards([...invalid, a, ...extra], 'runner')
  assert.equal(list.length, collectionLimit)
  assert.equal(cardKey(a), cardKey(list[0]))
  assert.equal(
    cardKey(a),
    cardKey(formationCard(stageFormation(large, a), 'runner', 'A'))
      .split('/')
      .slice(0, 2)
      .join('/'),
  )
  assert.deepEqual(readCards(undefined, 'hunter'), [])
})
