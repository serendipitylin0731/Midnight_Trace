import test from 'node:test'
import assert from 'node:assert/strict'
import { practiceBoard, trialScore } from '../src/ui/lessonRules'

test('上海练习用真实换乘、探测和隐身规则对照', () => {
  const { regular, express, points, scan } = practiceBoard()
  assert.deepEqual(regular.path, ['南京东路', '豫园'])
  assert.equal(regular.cost, points + 1)
  assert.equal(express.cost, points)
  assert.equal(express.transfer, 0)
  const normal = scan('豫园', false, false)
  assert.equal(normal.report?.count, 1)
  assert.equal(normal.energy, 4)
  assert.equal(normal.next, 4)
  assert.equal(scan('豫园', true, false).report?.count, 0)
  assert.equal(scan('豫园', false, true).report?.count, 2)
  assert.equal(scan('豫园', true, true).report?.count, 1)
  const blocked = scan('花桥', true, true)
  assert.match(blocked.block, /超出投放范围/)
  assert.equal(blocked.report, undefined)
  assert.equal(blocked.energy, 7)
})
test('练习按多数撤离结算，区分滞留与被捕', () => {
  assert.equal(trialScore(['撤离', '被捕', '滞留']).grade, '局部封锁')
  assert.equal(trialScore(['撤离', '被捕', '撤离']).grade, '多数突围')
  assert.equal(trialScore(['撤离', '被捕']).winner, 'draw')
  assert.equal(trialScore(['被捕', '滞留']).grade, '全面封锁')
  assert.equal(trialScore(['被捕', '被捕']).grade, '全员抓获')
})
