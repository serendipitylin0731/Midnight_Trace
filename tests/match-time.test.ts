import assert from 'node:assert/strict'
import test from 'node:test'
import { cityBoard } from '../src/maps/catalog'
import { fresh, packSession, resumeSession } from '../src/ui/session'
import { displayDuration, localAverage, MatchClock } from '../src/ui/matchTime'

const board = cityBoard('shanghai', 'full')
const match = () => fresh(board, board.settings, ['runner1'], 2906)
test('暂停、交接和后台时间不进入计时，读档不会从头计时', () => {
  const game = match()
  const clock = new MatchClock(game.elapsedMs)
  clock.set(true, 100)
  clock.set(true, 330)
  assert.equal(clock.capture(game, 810).elapsedMs, 710)
  clock.set(false, 2100)
  clock.set(false, 2250)
  assert.equal(clock.capture(game, 12000).elapsedMs, 2000)
  clock.set(true, 12500)
  const saved = clock.capture(game, 13200)
  const restored = resumeSession(packSession(saved))!
  assert.equal(restored.elapsedMs, 2700)
  const resumed = new MatchClock(restored.elapsedMs)
  resumed.set(true, 25)
  assert.equal(resumed.capture(restored, 325).elapsedMs, 3000)
  assert.equal(game.elapsedMs, 0)
  assert.equal(displayDuration(700), '1 秒')
  assert.equal(displayDuration(59990), '1 分')
  assert.equal(displayDuration(122400), '2 分 2 秒')
})
test('缺少计时或时间异常时仍可读档，不将其纳入平均值', () => {
  for (const elapsedMs of [undefined, -10, Number.NaN, '123']) {
    const game = resumeSession({ ...packSession(match()), elapsedMs })!
    assert.ok(game)
    assert.equal(game.elapsedMs, undefined)
    const clock = new MatchClock(game.elapsedMs)
    clock.set(true, 0)
    assert.equal(clock.capture(game, 900).elapsedMs, undefined)
  }
})
test('只对相同棋盘、数值设置和真人席位的已结束对局取平均', () => {
  const game = match()
  game.humans = ['runner1', 'hunter2']
  game.s.winner = 'runner'
  game.elapsedMs = 30000
  const other = { ...game, humans: ['hunter2', 'runner1'], elapsedMs: 90000 }
  const rows = [
    { ...other, board: 'beijing-full' },
    { ...other, humans: [] },
    { ...other, humans: ['runner1', 'runner2'] },
    { ...other, s: { ...other.s, settings: { ...other.s.settings, gates: 14 } } },
    match(),
  ].map((match) => ({ at: 5, match }))
  assert.equal(localAverage(game, rows), undefined)
  assert.deepEqual(localAverage(game, [{ at: 1, match: other }, ...rows]), { n: 2, ms: 60000 })
})
