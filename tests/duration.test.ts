import test from 'node:test'
import assert from 'node:assert/strict'
import { turnDelay } from '../src/pace'
import { localAverage } from '../src/ui/matchTime'
import { fresh } from '../src/ui/session'
import { cityBoard } from '../src/maps/catalog'

test('速度只影响本机电脑的播放间隔，未完成的棋盘不估算平均时长', () => {
  assert.equal(turnDelay(false, 2), 390)
  assert.equal(turnDelay(true, 4), 280)
  const m = cityBoard('shanghai', 'full')
  const g = fresh(m, m.settings, ['runner1'], 13)
  assert.equal(localAverage({ ...g, elapsedMs: 3800 }, []), undefined)
})
