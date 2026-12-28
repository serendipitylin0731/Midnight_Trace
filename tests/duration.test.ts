import test from 'node:test'
import assert from 'node:assert/strict'
import { boards, cityBoard } from '../src/maps/catalog'
import { teamSetup } from '../src/teamSizes'
import { projectedSeconds, turnDelay } from '../src/pace'
import { timeLabel, typicalGame } from '../src/ui/duration'

test('根据真人所在的阵营、提前离场和电脑速度估算时长', () => {
  const table = { runners: 2, hunters: 3, actions: 24, hunterActions: 18, rounds: 7 }
  assert.equal(projectedSeconds(table, []), 26.88)
  assert.equal(projectedSeconds(table, ['runner1']), 3 * 30 + 21 * 0.78)
  assert.equal(projectedSeconds(table, ['hunter2']), 6 * 30 + 18 * 0.78)
  assert.equal(projectedSeconds(table, ['runner1', 'hunter3'], 20, 4), 9 * 20 + 15 * 0.195)
  assert.equal(projectedSeconds(table, ['runner1', 'runner2', 'hunter1', 'hunter2', 'hunter3']), 720)
  assert.equal(timeLabel(table, [], 4), '约 7 秒')
  assert.equal(turnDelay(false, 2), 390)
})
test('预设全覆盖，改动规则后不套用原估计', () => {
  let count = 0
  for (const { board, mode } of boards) {
    const choices =
      mode === 'full'
        ? [board.settings, ...([2, 4] as const).map((n) => ({ ...board.settings, ...teamSetup(board, n) }))]
        : [board.settings]
    for (const cfg of choices) {
      const pace = typicalGame(board, cfg)
      assert.ok(pace, board.id + '/' + cfg.runners)
      assert.equal(pace.runners, cfg.runners)
      assert.ok(pace.rounds > 1 && pace.rounds <= cfg.rounds)
      assert.ok(pace.hunterActions > 0 && pace.hunterActions < pace.actions)
      assert.equal(typicalGame(board, { ...cfg, gates: cfg.gates + 1 }), undefined)
      count++
    }
  }
  assert.equal(count, 112)
  const map = cityBoard('shanghai', 'full')
  assert.ok(typicalGame(map, { ...map.settings, runnerRoles: ['amber', 'swallow', 'lark'] }))
})
