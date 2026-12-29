import test from 'node:test'
import { strict as assert } from 'node:assert'
import { boards, cityBoard } from '../src/maps/catalog'
import { opening } from '../src/game/setup'
import { draftLineup } from '../src/game/lineup'
import { score } from '../src/game/score'
import { allowedTeam, matchup, resizeTeams, teamOptions, runnerCounts, hunterCounts } from '../src/teamSizes'
import { validSave, validSettings } from '../src/ui/saves'
import { fresh, seats } from '../src/ui/session'

test('每城只有一套规则，自定义人数不替换玩家的角色、技能或本地参数', () => {
  for (const { board } of boards) {
    const selected = draftLineup(board.settings, 21)
    assert.ok(allowedTeam(board, selected.runners, selected.hunters))
    for (const { runners, hunters } of teamOptions(board)) {
      const cfg = resizeTeams(board, selected, { runners, hunters })
      assert.deepEqual(cfg, { ...selected, runners, hunters })
      assert.ok(validSettings(cfg, board))
      assert.equal(seats(cfg).length, runners + hunters)
    }
    const g = fresh(
      board,
      selected,
      seats(selected).map((p) => p.id),
      451,
    )
    assert.ok(validSave(g, board))
  }
})
test('检查全部城市的人数上下限、出口容量与公开候选范围，超限组合拒绝开局', () => {
  for (const { board } of boards) {
    const options = teamOptions(board)
    for (const runners of runnerCounts)
      for (const hunters of hunterCounts) {
        const allowed = allowedTeam(board, runners, hunters)
        assert.equal(
          allowed,
          options.some((o) => o.runners === runners && o.hunters === hunters),
        )
        if (!allowed) {
          assert.throws(() => resizeTeams(board, board.settings, { runners, hunters }), RangeError)
          assert.ok(!validSettings({ ...board.settings, runners, hunters }, board))
          continue
        }
        const s = resizeTeams(board, board.settings, { runners, hunters })
        const { min, max, win, draw, challenge } = matchup(board, s)
        assert.equal(challenge, hunters > max)
        assert.equal(win, Math.floor(runners / 2) + 1)
        assert.equal(draw, runners % 2 === 0 ? runners / 2 : 0)
        assert.ok(min <= max)
        for (const seed of [0, 33800277, 0xffffffff]) {
          // Static station lists only. No game, move or agent is created.
          const o = opening(board, s, seed)
          assert.deepEqual(o, opening(board, board.settings, seed), board.name)
          assert.ok(o.runners.length >= runners && o.hunters.length >= hunters)
          assert.equal(o.exits.length, board.settings.gates)
          assert.ok(o.exits.length - (runners - 1) > hunters)
          assert.ok(o.meetings.length >= s.contacts!)
          if (board.compact) {
            assert.equal(o.meetings.length, board.compact.meetings)
            assert.equal(o.runners.length, board.compact.starts)
          }
        }
      }
  }
})
test('大城自由配队，紧凑线网不增加虚构出口', () => {
  const sh = cityBoard('上海')
  assert.equal(teamOptions(sh).length, 12)
  assert.deepEqual(teamOptions(cityBoard('石家庄')), [{ runners: 2, hunters: 3 }])
  assert.deepEqual(teamOptions(cityBoard('徐州')), [{ runners: 2, hunters: 3 }])
  assert.deepEqual(teamOptions(cityBoard('无锡')), [
    { runners: 2, hunters: 3 },
    { runners: 2, hunters: 4 },
  ])
  assert.deepEqual(resizeTeams(sh, { ...sh.settings, runners: 2, hunters: 3 }, { runners: 4 }), {
    ...sh.settings,
    runners: 4,
    hunters: 5,
  })
  assert.ok(matchup(sh, { runners: 2, hunters: 7 }).challenge)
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
