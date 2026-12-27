import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceBoard, trialScore } from '../src/ui/lessonRules'

test('上海练习用真实换乘、探测和隐身规则对照', () => {
  const { regular, express, points, shown, veiled } = practiceBoard()
  assert.deepEqual(regular.path, ['南京东路', '豫园'])
  assert.equal(regular.cost, points + 1)
  assert.equal(express.cost, points)
  assert.equal(express.transfer, 0)
  assert.deepEqual(
    shown.map((x) => x.candidates.length),
    [12, 3, 1],
  )
  assert.equal(shown[2].exact, '豫园')
  assert.deepEqual(
    veiled.map((x) => x.candidates.length),
    [73, 8, 1],
  )
  for (const s of veiled) {
    assert.equal(s.exact, undefined)
    assert.equal(s.clue.band, null)
    assert.ok(s.candidates.includes('豫园'))
  }
})
test('练习按多数撤离结算，区分滞留与被捕', () => {
  assert.equal(trialScore(['撤离', '被捕', '滞留']).grade, '局部封锁')
  assert.equal(trialScore(['撤离', '被捕', '撤离']).grade, '多数突围')
  assert.equal(trialScore(['撤离', '被捕']).winner, 'draw')
  assert.equal(trialScore(['被捕', '滞留']).grade, '全面封锁')
  assert.equal(trialScore(['被捕', '被捕']).grade, '全员抓获')
})
