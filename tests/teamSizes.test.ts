import test from 'node:test'
import { strict as assert } from 'node:assert'
import { boards, cityBoard } from '../src/maps/catalog'
import { opening } from '../src/game/setup'
import { draftLineup } from '../src/game/lineup'
import { skillChoices, equipped } from '../src/game/abilities'
import { score } from '../src/game/score'
import { sizePresets, teamSetup, matchup, resizeTeams, runnerCounts,hunterCounts } from '../src/teamSizes'
import { validSave, validSettings } from '../src/ui/saves'
import { fresh, seats } from '../src/ui/session'

test('all ordinary formats support hand-picked characters and a full hotseat game', () => {
  const full = boards.filter(({ mode }) => mode === 'full')
  for (const { board } of full) {
    const selected = draftLineup({ ...board.settings, rounds: 16, transfer: 1, interval: 3 }, 21)
    const options = sizePresets(board, selected)
    assert.equal(options.length, 3)
    assert.deepEqual(
      options.map((o) => o.active),
      [false, true, false],
    )
    for (const { patch } of options) {
      const setup = { ...selected, ...patch }
      assert.equal(setup.hunters > setup.runners, true)
      assert.ok(validSettings(setup, board), board.id)
      assert.equal(setup.rounds, 16)
      assert.equal(setup.interval, 3)
      assert.equal(setup.transfer, 1)
      assert.deepEqual(setup.abilities, selected.abilities)
      assert.deepEqual(setup.runnerRoles, selected.runnerRoles)
      assert.deepEqual(setup.hunterRoles, selected.hunterRoles)
      assert.equal(sizePresets(board, setup).filter((o) => o.active).length, 1)
      const manual = seats(setup).map((seat) => seat.id)
      for (const seed of [0, 112233, 4294967295]) {
        const g = fresh(board, setup, manual, seed)
        assert.equal(g.s.exits.length, patch.gates)
        assert.equal(g.s.players.length, setup.hunters + setup.runners)
        assert.equal(g.pass, true)
        assert.ok(validSave(g, board), board.id)
        assert.equal(score(g.s).majority, Math.floor(setup.runners / 2) + 1)
      }
    }
  }
})
test('changing the odds deselects the preset and special rules retain their own tuning', () => {
  const b = cityBoard('shanghai', 'full')
  const old = sizePresets(b, { ...b.settings, gates: b.settings.gates + 1 })
  assert.equal(
    old.some((o) => o.active),
    false,
  )
  for (const { board, mode } of boards) {
    if (mode === 'full') continue
    assert.deepEqual(sizePresets(board, board.settings), [])
    assert.throws(() => teamSetup(board, 3))
  }
})

test('recommended lineups follow team sizes, but changing even a single skill keeps the whole chosen squad', () => {
  for (const { board: b, mode } of boards) {
    if (mode !== 'full') continue
    let settings = { ...b.settings }
    for (const i of [0, 2, 1, 2, 0, 1]) {
      const selected = sizePresets(b, settings)[i]
      assert.equal(selected.custom, false)
      settings = { ...settings, ...selected.patch }
      assert.ok(validSettings(settings, b))
      assert.deepEqual(settings, { ...b.settings, ...teamSetup(b, ([2, 3, 4] as const)[i]) })
      for (const seat of seats(settings)) {
        const id = settings.abilities?.[seat.id]
        if (id) assert.ok(skillChoices(seat.role).includes(id))
      }
    }
    assert.deepEqual(settings, b.settings)
    const lead = settings.runnerRoles![0]
    const picked = skillChoices(lead).find((id) => id !== equipped(lead, settings.abilities?.runner1))!
    const custom = { ...settings, abilities: { ...settings.abilities, runner1: picked } }
    for (const choice of sizePresets(b, custom)) {
      assert.ok(choice.custom)
      const resized = { ...custom, ...choice.patch }
      assert.deepEqual(resized.abilities, custom.abilities)
      assert.deepEqual(resized.runnerRoles, custom.runnerRoles)
      assert.deepEqual(resized.hunterRoles, custom.hunterRoles)
    }
  }
  const c = cityBoard('changsha', 'full')
  const small = teamSetup(c, 2)
  assert.deepEqual(small.runnerRoles?.slice(0, 2), ['comet', 'bandage'])
  assert.equal(small.abilities?.runner2, 'assist')
})
test('draws require exactly half the runners, with no rounding for odd teams', () => {
  for (const n of [2, 3, 4]) {
    for (let escapes = 0; escapes <= n; escapes++) {
      const players = Array.from({ length: n }, (_, i) => ({
        side: 'runner' as const,
        escaped: i < escapes,
        captured: i >= escapes,
      }))
      assert.equal(
        score({ players }).winner,
        escapes === n / 2 ? 'draw' : escapes > n / 2 ? 'runner' : 'hunter',
      )
    }
  }
})


test('All 12 custom team counts fit the public starting areas of every board', () => {
  let checked=0
  for(const {board} of boards) {
    for (const runners of runnerCounts) for(const hunters of hunterCounts){
      if(hunters<=runners)continue
      const s=resizeTeams(board.settings,{runners,hunters})
      const {min,max,win,draw,challenge,gates}=matchup(s)
      assert.deepEqual([min,max],runners===2?[3,4]:runners===3?[4,6]:[5,7])
      assert.equal(challenge,hunters>max)
      assert.equal(win,Math.floor(runners/2)+1)
      assert.equal(draw,runners%2===0?runners/2:0)
      assert.equal(s.hunters,hunters)
      assert.equal(s.runners,runners)
      assert.equal(s.gates,Math.max(board.settings.gates,gates))
      assert.equal(s.runnerDie,board.settings.runnerDie)
      assert.equal(s.hunterDie,board.settings.hunterDie)
      assert.equal(s.abilities,board.settings.abilities)
      assert.ok(validSettings(s,board),board.id+' '+runners+'v'+hunters)
      // Inspect only the public station lists. No game or agent is created.
      const zones=opening(board,s,33800277)
      assert.ok(zones.runners.length>=runners)
      assert.ok(zones.hunters.length>=hunters)
      assert.equal(zones.exits.length,s.gates)
      assert.ok(zones.exits.length>runners+hunters)
      checked++
    }
  }
  assert.equal(checked,boards.length*12)
})
test('Manual counts preserve rules and raise only the mandatory minima',()=>{
  const current={...cityBoard('shanghai','full').settings,runners:2,hunters:3,gates:6,contacts:2}
  const next=resizeTeams(current,{runners:4})
  assert.deepEqual(next,{...current,runners:4,hunters:5,gates:10})
  assert.equal(current.gates,6)
  assert.equal(next.contacts,2)
  assert.equal(resizeTeams(next,{hunters:7}).gates,12)
})
