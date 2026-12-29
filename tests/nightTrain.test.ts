import test from 'node:test'
import assert from 'node:assert/strict'
import { routeFor, stationRail } from '../src/ui/hub/cityRoutes'
import { drawTrain, sampleTrain, TRAIN_PERIOD, windowLight } from '../src/ui/hub/nightTrain'

test('one connected train brakes, opens its doors at rest and clears the near edge before returning', () => {
  const start = sampleTrain(0)
  const steps = TRAIN_PERIOD * 60
  const phases = new Set<string>()
  let previous = start
  let clearedAt = TRAIN_PERIOD
  let fullyOpen = 0
  for (let i = 0; i < steps; i++) {
    const t = i / 60
    const { front, rear, doors, phase } = sampleTrain(t)
    phases.add(phase)
    assert.ok(front <= previous.front && rear <= previous.rear)
    assert.ok(Math.abs(rear - front - (start.rear - start.front)) < 1e-9)
    assert.ok(doors >= 0 && doors <= 1)
    if (doors > 0) {
      assert.equal(phase, 'stopped')
      assert.equal(front, previous.front)
      if (doors === 1) fullyOpen++
    }
    if (phase === 'clear') {
      // The rearmost visible side has passed the right edge of the screen.
      assert.ok(rear <= 84 / stationRail[0])
      clearedAt = Math.min(t, clearedAt)
    } else assert.ok(t < clearedAt)
    previous = { phase, front, rear, doors }
  }
  assert.deepEqual([...phases], ['arriving', 'stopped', 'departing', 'clear'])
  assert.ok(fullyOpen > 60)
  assert.ok(TRAIN_PERIOD - clearedAt > 5)
  assert.deepEqual(sampleTrain(TRAIN_PERIOD), start)
})

test('no drawing on a clear track or when the vehicle layer is disabled', () => {
  // No canvas operation (even a lamp or a shadow) is allowed in either state.
  const untouched = Object.freeze({}) as CanvasRenderingContext2D
  const cab = {} as HTMLCanvasElement
  const route = routeFor('shanghai-full')
  for (let t = 0; t < TRAIN_PERIOD; t += 1 / 30) {
    drawTrain(untouched, route, t, null)
    if (sampleTrain(t).phase === 'clear') {
      drawTrain(untouched, route, t, cab)
      windowLight(untouched, route, t)
    }
  }
})
