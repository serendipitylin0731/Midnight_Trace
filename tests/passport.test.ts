import test from 'node:test'
import assert from 'node:assert/strict'
import { fresh } from '../src/ui/session'
import { emptyPassport, checkedPassport, stamp } from '../src/ui/passport'
import { fullMaps } from '../src/maps/full'
import { boards } from '../src/maps/catalog'

test('未完成的局和全 AI 不进护照，刷新只读取状态，重复对局不重复授勋', () => {
  const m = fullMaps[0]
  const g = fresh(m, m.settings, ['runner1'], 12345)
  const book = emptyPassport()
  assert.equal(stamp(book, g), book)
  g.s.phase = 'end'
  g.s.winner = 'hunter'
  g.s.round = g.s.settings.rounds
  g.s.players[0].stats.stops = 18
  assert.equal(stamp(book, { ...g, humans: [] }), book)
  const next = stamp(book, g)
  assert.ok(next.latest.includes('第一班车'))
  assert.deepEqual(next.roles, ['swift'])
  assert.deepEqual(next.boards, ['shanghai-full'])
  assert.equal(next.miles, g.s.players[0].stats.stops)
  const repeat = stamp(next, g)
  assert.deepEqual(repeat.latest, [])
  assert.deepEqual(repeat.badges, next.badges)
  assert.equal(repeat.played, 2)
  assert.equal(book.played, 0)
})
test('只保留定长计数与唯一收藏，胜负双方勋章独立', () => {
  let record = emptyPassport()
  for (let i = 0; i < 3; i++)
    for (const { board: m } of boards) {
      const g = fresh(m, m.settings, ['runner1', 'hunter1'], 4128)
      g.s.winner = i === 1 ? 'hunter' : 'runner'
      record = stamp(record, g)
    }
  assert.equal(record.boards.length, boards.length)
  assert.equal(record.wins.length, boards.length * 2)
  assert.ok(record.badges.includes('两面高手') && record.badges.includes('城市旅行家'))
  assert.ok(JSON.stringify(record).length < 9000)
})

test('旧版多张棋盘合并为一城，保留两队胜利', () => {
  const state = checkedPassport({
    ...emptyPassport(),
    boards: ['shanghai-full', 'shanghai-night', 'beijing-orbit'],
    wins: ['shanghai-full:runner', 'shanghai-night:hunter'],
    badges: ['一城五夜'],
  })
  assert.deepEqual(state.boards, ['shanghai-full', 'beijing-express'])
  assert.deepEqual(state.wins, ['shanghai-full:runner', 'shanghai-full:hunter'])
  assert.deepEqual(state.badges, ['五城夜游'])
})
