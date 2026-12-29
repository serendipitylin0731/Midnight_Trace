import assert from 'node:assert/strict'
import test from 'node:test'
import { boards } from '../src/maps/catalog'
import { initialStory, lessonDrop, lessons, prizeFor, stages, tutorialParts } from '../src/ui/hub/campaign'
import { bestMaps, fieldPayout } from '../src/ui/hub/drops'
import { materials } from '../src/ui/hub/materials'
import { fieldSources, storySources } from '../src/ui/hub/supplySources'

const completed = { lesson: tutorialParts, flags: Object.fromEntries(stages.map((t) => [t.id, 7])) }

test('升级材料的主线推荐与每关结算一致，实战展示单次掉落率', () => {
  // Check every slot of the probability tables without playing matches.
  const buckets = stages.map((t) => ({
    code: t.id,
    slots: Array.from({ length: 100 }, (_, i) => prizeFor(t, false, i).stock),
  }))
  for (const m of materials) {
    const hits = [
      ...lessons.map((_, i) => ({
        code: '0-' + (i + 1),
        repeat: lessonDrop(i).id === m.id ? lessonDrop(i).chance : 0,
      })),
      ...buckets.map(({ code, slots }) => ({
        code,
        repeat: slots.filter((stock) => stock[m.id] === 1).length,
      })),
    ]
      .filter((row) => row.repeat)
      .sort((a, b) => b.repeat - a.repeat)
    assert.ok(hits.length, m.id)
    const { best, first } = storySources(m.id, completed)
    assert.equal(first, undefined)
    assert.deepEqual(
      best.map(({ code, repeat }) => ({ code, repeat })),
      hits.slice(0, 3),
    )
    assert.ok(best.every((h) => h.status === '已通关'))
    const result = fieldSources(m.id, 0)
    assert.deepEqual(
      result.rows,
      bestMaps(m.id).map(({ title, chance }) => ({ title, value: chance + '%' })),
    )
    if (m.tier === 4) assert.match(result.note, /合成/)
  }
})

test('升级提示区分首通、未开放、重玩及每天的实战补给', () => {
  const story = initialStory()
  const first = lessonDrop(0).id
  assert.equal(storySources(first, story).first.code, '0-1')
  assert.equal(storySources(first, story).first.status, '可挑战')
  story.lesson = 1
  const result = storySources(first, story)
  assert.notEqual(result.first?.code, '0-1')
  assert.ok(result.best.some((h) => h.code === '0-1' && h.status === '已通关'))
  assert.ok(result.best.filter((h) => h.code !== '0-1').every((h) => h.status !== '已通关'))
  assert.match(fieldSources('chips', 0).note, /×2/)
  assert.match(fieldSources('chips', 1).note, /×1/)
  assert.match(fieldSources('chips', 2).note, /已领完/)
  for (const id of ['manuals', 'coins'] as const) {
    const rows = fieldSources(id, 0).rows
    assert.equal(rows.length, 3)
    for (const { title, value } of rows) {
      const { board } = boards.find((b) => b.board.title === title)!
      assert.equal(value, [fieldPayout(board, 'loss')[id], fieldPayout(board, 'win')[id]].join('–'))
    }
  }
})
