import test from 'node:test'
import assert from 'node:assert/strict'
import { draftLineup, switchSeats } from '../src/game/lineup'
import { createGame, roll, visiblePlayers } from '../src/game/engine'
import { observe } from '../src/game/ai'
import { hasBond, type Roster } from '../src/game/availability'
import { cityBoard } from '../src/maps/catalog'
import { pairing } from '../src/game/links'
import { roles } from '../src/game/roles'
import { fresh, packSession, resumeSession } from '../src/ui/session'
import { formationCard, stageFormation } from '../src/ui/teams'
import { stages } from '../src/ui/hub/campaign'
import { startStage } from '../src/ui/hub/endgame'
import { trainingBoard } from '../src/ui/hub/training'
import { baseUnit } from '../src/ui/hub/heroes'
test('席位不动，角色携带已装技能交换，首尾搭档随编排更新', () => {
  const m = cityBoard('shanghai')
  const s = { ...m.settings, abilities: { runner2: 'master-guide', runner3: 'pace' } }
  const edited = switchSeats(s, 'runner', 0, 1)
  const after = createGame(m, edited, 21)
  const [a, b, c] = after.players
  assert.equal(a.role, 'guide')
  assert.equal(a.ability, 'master-guide')
  assert.equal(b.role, 'swift')
  assert.equal(b.ability, 'swift')
  assert.equal(b.id, 'runner2')
  assert.equal(c.partner, a.role)
  assert.equal(c.ability, 'pace')
  assert.equal(pairing(b.role, b.partner)?.name, '追风匿迹')
  assert.deepEqual(switchSeats(edited, 'runner', 1, 0), s)
  assert.equal(switchSeats(s, 'hunter', 1, 25), s)
  assert.deepEqual(s.hunterRoles, edited.hunterRoles)
})
test('随机本方不会改变对方的席位、技能和其他棋盘参数', () => {
  const s = cityBoard('suzhou').settings
  const update = draftLineup(s, 9848, 'hunter')
  assert.deepEqual(update.hunterRoles, s.hunterRoles)
  assert.notDeepEqual(update.runnerRoles, s.runnerRoles)
  assert.equal(update.abilities?.hunter2, s.abilities?.hunter2)
  assert.equal(update.gates, s.gates)
})

test('同名卡未使用前不触发，激活按特员和下一席组织单向判定', () => {
  const m = cityBoard('shanghai')
  const settings = { ...m.settings, runnerRoles: ['swift', 'guide', 'ink'] }
  const roster: Roster = { swift: { ...baseUnit('swift'), copies: 9 }, guide: baseUnit('guide') }
  const bare = createGame(m, settings, 27)
  const before = createGame(m, settings, 27, undefined, roster)
  assert.deepEqual(before, bare)
  roster.swift!.bonds = ['chart']
  assert.equal(hasBond(roster, 'swift', 'guide'), true)
  assert.equal(hasBond(roster, 'swift', 'ink'), true)
  assert.equal(hasBond(roster, 'swift', 'scout'), false)
  assert.equal(hasBond(roster, 'guide', 'swift'), false)
  assert.equal(hasBond(roster, 'comet', 'guide'), false)
  assert.equal(hasBond(roster, 'swift', 'dispatch'), false)
  assert.equal(hasBond(roster, 'swift', 'swift'), false)
  assert.equal(hasBond(roster, 'swift', ''), false)
  const unlocked = createGame(m, settings, 27, undefined, roster)
  const trait = pairing('swift', 'guide')!
  assert.equal(unlocked.players[0].bondUnlocked, true)
  assert.equal(unlocked.players[2].bondUnlocked, false)
  assert.equal(roll({ ...before, round: trait.first }).triggers.includes(trait.name), false)
  assert.equal(roll({ ...unlocked, round: trait.first - 1 }).triggers.includes(trait.name), false)
  for (const round of [trait.first, trait.first + trait.every]) {
    const s = roll({ ...unlocked, round })
    assert.ok(s.triggers.includes(trait.name))
    assert.equal(s.mods.pass, (roll({ ...before, round }).mods.pass ?? 0) + 1)
    assert.ok(!roll({ ...unlocked, round, turn: 2 }).triggers.includes(trait.name))
  }
})

test('常用阵容与换位只影响搭档，实战、主线和教学从同一份出战名册读取已激活特性', () => {
  const m = cityBoard('shanghai')
  const roster: Roster = {
    swift: { ...baseUnit('swift'), bonds: ['chart'] },
    hound: { ...baseUnit('hound'), bonds: ['tower'] },
  }
  const changed = switchSeats(m.settings, 'runner', 1, 2)
  const card = formationCard(m.settings, 'runner', '默认阵容')
  const restored = stageFormation(changed, card)
  assert.equal(createGame(m, changed, 33, undefined, roster).players[0].bondUnlocked, false)
  assert.equal(createGame(m, restored, 33).players[0].bondUnlocked, false)
  const match = fresh(m, restored, ['runner1'], 33, undefined, roster)
  assert.equal(match.s.players[0].bondUnlocked, true)
  const cpu = match.s.players[match.s.settings.runners]
  assert.equal(cpu.bondUnlocked, true)
  assert.equal(visiblePlayers(match.s, 'runner').find((p) => p.id === cpu.id)?.bondUnlocked, undefined)
  assert.equal(observe(match.s, 'runner1').players.find((p) => p.id === cpu.id)?.bondUnlocked, undefined)
  assert.equal(trainingBoard(0, roster).players[0].bondUnlocked, true)
  const first = stages[0]
  const who = first.options[0]
  const base = { [who]: baseUnit(who) }
  const prior = startStage(first, who, base, 99)
  const actor = prior.s.players[prior.s.turn]
  assert.equal(actor.bondUnlocked, false)
  base[who].bonds = [roles[actor.partner].org]
  const stage = startStage(first, who, base, 99)
  assert.equal(stage.s.players[stage.s.turn].bondUnlocked, true)
})

test('联动在对局内固定，读档保留开局判定且旧局无激活记录时不会触发', () => {
  const map = cityBoard('shanghai')
  const swift = baseUnit('swift')
  swift.bonds = ['chart']
  const match = fresh(map, map.settings, ['runner1'], 45, undefined, { swift })
  swift.bonds = []
  const saved = packSession(match)
  assert.equal(resumeSession(saved)?.s.players[0].bondUnlocked, true)
  delete saved.s.players[0].bondUnlocked
  const legacy = resumeSession(saved)!
  assert.equal(roll({ ...legacy.s, round: 2 }).triggers.includes('绿波通行'), false)
  Object.assign(saved.s.players[0], { bondUnlocked: 'false' })
  assert.equal(resumeSession(saved), null)
})
