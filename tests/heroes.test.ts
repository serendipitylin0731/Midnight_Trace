import assert from 'node:assert/strict'
import test from 'node:test'
import { roles } from '../src/game/roles'
import { badgeCode, profiles } from '../src/ui/hub/profiles'
import { skillChoices } from '../src/game/abilities'
import { allowedLineup, knownSkills, pool } from '../src/game/availability'
import { draftLineup } from '../src/game/lineup'
import { boards } from '../src/maps/catalog'
import { teamOptions } from '../src/teamSizes'
import {
  checkedHeroes,
  heroIds,
  grantHero,
  handleHero,
  newHeroes,
  ownedCount,
  prices,
  readyUpgrade,
  remaining,
  supply,
  type Heroes,
} from '../src/ui/hub/heroes'
import { newProfile, updateProfile } from '../src/ui/hub/progress'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import { emptyPassport } from '../src/ui/passport'
import { seats } from '../src/ui/session'
const at = Date.now()
function single(h: Heroes, side: 'runner' | 'hunter', chance = 0.8) {
  return handleHero(
    h,
    { type: 'recruit', side, count: 1, target: h.target[side], expectedTotal: h.total },
    at,
    () => chance,
  )
}
test('新档案含 13 名起始英雄，所有地图和人数选项的私密阵容都能填满', () => {
  const h = newHeroes()
  assert.equal(ownedCount(h), 13)
  assert.equal(pool('runner', h.units).length, 5)
  assert.equal(pool('hunter', h.units).length, 8)
  for (const { board } of boards)
    for (const team of teamOptions(board)) {
      const options = { ...board.settings, ...team }
      for (const legal of [allowedLineup(options, h.units), draftLineup(options, 2741, undefined, h.units)]) {
        const players = seats(legal)
        assert.equal(new Set(players.map((v) => v.role)).size, team.runners + team.hunters)
        for (const p of players) {
          assert.equal(roles[p.role].side, p.side)
          assert.ok(h.units[p.role])
          assert.equal(legal.abilities?.[p.id], p.role)
        }
      }
    }
})
test('两池保底独立，更换目标不丢次数，保底命中后重计', () => {
  const start = newHeroes()
  let h = start
  for (let i = 0; i < 4; i++) h = single(h, 'runner')
  h = single(h, 'hunter')
  assert.deepEqual(h.misses, { hunter: 1, runner: 4 })
  assert.equal(h.units.crane, undefined)
  h = handleHero(h, { type: 'target', id: 'tide' }, at)
  h = single(h, 'runner')
  assert.equal(h.journal[0].id, 'tide')
  assert.ok(h.journal[0].guaranteed)
  assert.equal(h.journal[0].result, 'new')
  assert.deepEqual(h.misses, { runner: 0, hunter: 1 })
  assert.equal(h.units.tide?.level, 1)
  h = single(h, 'runner', 0)
  assert.equal(h.journal[0].guaranteed, false)
  assert.equal(h.journal[0].result, 'copy')
  assert.equal(h.units.tide?.copies, 1)
  assert.equal(start.total, 0)
  assert.equal(start.journal.length, 0)
  assert.equal(start.tickets, 10)
})
test('英雄池只出对应阵营英雄，外观池和招募券完全分开，拦截重复请求', () => {
  const start = newProfile(at)
  for (const side of ['runner', 'hunter'] as const) {
    const target = start.heroes.target[side]
    const ask = { type: 'recruit', side, count: 10, target, expectedTotal: 0 } as const
    const p = updateProfile(start, ask, at, () => 0.99999)
    assert.equal(p.items, start.items)
    assert.equal(p.heroes.tickets, 0)
    assert.equal(p.heroes.journal.filter((d) => d.id === target).length, 2)
    assert.equal(p.heroes.units[target]?.copies, 1)
    assert.ok(!readyUpgrade(p.heroes, target))
    assert.ok(p.heroes.journal.every((d) => roles[d.id].side === side))
    assert.equal(updateProfile(p, ask, at), p)
    assert.equal(updateProfile(p, { ...ask, expectedTotal: 10 }, at), p)
    assert.equal(
      updateProfile(
        start,
        { ...ask, target: start.heroes.target[side === 'runner' ? 'hunter' : 'runner'] },
        at,
      ),
      start,
    )
    const dressed = updateProfile(
      p,
      { type: 'draw', count: 10, expectedTotal: 0, wish: p.items.wish },
      at,
      () => 0.7,
    )
    assert.equal(dressed.heroes, p.heroes)
    assert.equal(dressed.items.passes, 0)
  }
})
test('全部 50 名英雄逐级消耗自己的同名卡，手册和芯片，每一级多开放一项技能', () => {
  for (const id of heroIds) {
    let h = supply(newHeroes([id]), { chips: 35, manuals: 203 })
    const keys = skillChoices(id)
    assert.equal(remaining(1), 23)
    assert.equal(new Set(keys).size, 5)
    for (let level = 1; level < 5; level++) {
      const bill = prices[level - 1]
      assert.deepEqual(knownSkills(id, h.units), keys.slice(0, level))
      assert.equal(handleHero(h, { type: 'equip', id, skill: keys[level] }, at), h)
      const upgrade = { type: 'upgrade', id, level } as const
      for (let j = 0; j < bill.copies; j++) {
        assert.equal(readyUpgrade(h, id), false)
        assert.equal(handleHero(h, upgrade, at), h)
        h = grantHero(h, id).next
      }
      for (const currency of ['manuals', 'chips'] as const) {
        const missing = { ...h, [currency]: bill[currency] - 1 }
        assert.equal(handleHero(missing, upgrade, at), missing)
      }
      assert.ok(readyUpgrade(h, id))
      const previous = h
      h = handleHero(h, upgrade, at)
      assert.equal(h.units[id]?.level, level + 1)
      assert.equal(h.manuals, previous.manuals - bill.manuals)
      assert.equal(h.chips, previous.chips - bill.chips)
      assert.equal(h.units[id]?.copies, 0)
      assert.equal(handleHero(h, upgrade, at), h)
      h = handleHero(h, { type: 'equip', id, skill: keys[level] }, at)
      assert.equal(h.units[id]?.ability, keys[level])
    }
    assert.equal(readyUpgrade(h, id), false)
    const extra = grantHero(h, id)
    assert.equal(extra.result, 'recycled')
    assert.equal(extra.next.chips, h.chips)
    assert.equal(extra.next.manuals, h.manuals + 4)
  }
})
test('多余同名卡转换材料，招募记录仅保留 50 张，旧阵容不能带入未解锁技能', () => {
  let h = supply(newHeroes(), { tickets: 50, chips: 2 })
  for (let i = 0; i < 60; i++) h = single(h, 'runner', 0)
  assert.equal(h.journal.length, 50)
  assert.equal(h.units.crane?.copies, 23)
  assert.equal(h.journal[0].result, 'recycled')
  const choice = skillChoices('crane')
  h = handleHero(h, { type: 'upgrade', id: 'crane', level: 1 }, at)
  h = handleHero(h, { type: 'equip', id: 'crane', skill: choice[1] }, at)
  const config = allowedLineup(
    {
      ...boards[0].board.settings,
      runnerRoles: ['tide', 'crane', 'lucky', 'swift'],
      abilities: { runner2: choice[4] },
    },
    h.units,
  )
  assert.equal(config.runnerRoles?.[0], 'crane')
  assert.equal(config.abilities?.runner1, choice[1])
  assert.deepEqual(checkedHeroes(h), h)
})
test('旧存档和导出包迁移已用英雄，损坏字段不会越级开技能或改变保底', () => {
  const profile = newProfile(at)
  profile.record.roles = ['crane', 'moon', 'infra']
  const { heroes, story, ...rest } = profile
  const old = { ...rest, version: 1 as const }
  const a = checkedProfile(old, emptyPassport(), at)
  assert.equal(ownedCount(a.heroes), 16)
  assert.deepEqual(a.heroes.units.infra, { level: 1, copies: 0, ability: 'infra' })
  const backup = JSON.stringify({ format: 'metro-chase-career-v1', at, profile: old })
  assert.deepEqual(parseBackup(backup)?.profile, a)
  const broken = structuredClone(a)
  broken.heroes.units.crane = { copies: 10000, ability: 'pace', level: 1 }
  broken.heroes.units.unknown = { copies: 1, ability: 'hero', level: 10 }
  broken.heroes.target.hunter = 'crane'
  broken.heroes.misses.runner = 60
  const h = checkedProfile(broken, emptyPassport(), at).heroes
  assert.equal(h.units.crane?.ability, 'crane')
  assert.equal(h.units.crane?.copies, 23)
  assert.equal(h.units.unknown, undefined)
  assert.equal(h.target.hunter, 'infra')
  assert.equal(h.misses.runner, 0)
  const next = updateProfile(
    a,
    { type: 'recruit', count: 10, target: 'crane', side: 'runner', expectedTotal: 0 },
    at,
    () => 0.9,
  )
  assert.deepEqual(parseBackup(backupData(next, at))?.profile, checkedProfile(next, emptyPassport(), at))
})

test('每名英雄都有独立编号、定位、登场台词和实战建议', () => {
  assert.deepEqual(Object.keys(profiles).sort(), [...heroIds].sort())
  assert.equal(new Set(heroIds.map(badgeCode)).size, heroIds.length)
  for (const i of [0, 1, 2]) {
    assert.equal(new Set(heroIds.map((id) => profiles[id][i])).size, heroIds.length)
    assert.ok(heroIds.every((id) => profiles[id][i].trim()))
  }
})
