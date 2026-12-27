import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createFigure } from '../src/ui/figures'
import { releaseModel } from '../src/ui/stage'
import { roles } from '../src/game/roles'

test('全员为独立造型的六部件 3D 棋子，行走时手脚交替摆动', () => {
  const faces = new Set<string>()
  for (const id of Object.keys(roles)) {
    const { model, animate } = createFigure(id)
    assert.equal(model.children[0].children.length, 6, id)
    const [head, body, left, footA, right, footB] = model.children[0].children as THREE.Mesh[]
    animate(0, false)
    const h = new THREE.Box3().setFromObject(model, true)
    assert.ok(Math.abs(h.max.y - 1) < 0.001, id)
    assert.ok(h.min.y > -0.18, id)
    animate(0.4, true)
    assert.ok(footA.rotation.x * footB.rotation.x < 0 && left.rotation.x !== right.rotation.x, id)
    for (const obj of [head, body, left, right, footA, footB]) {
      const geometry = obj.geometry
      const pos = geometry.getAttribute('position')
      assert.ok(pos.count > 100, id)
      assert.ok(pos.array.every(Number.isFinite), id)
      assert.equal(geometry.getAttribute('color').count, pos.count, id)
      assert.ok(
        geometry.index?.array.every((v) => v < pos.count),
        id,
      )
      geometry.dispose()
    }
    const pos = head.geometry.getAttribute('position')
    faces.add(
      [
        pos.count,
        head.geometry.index!.count,
        Array.from(pos.array)
          .reduce((s, x, i) => s + x * (i % 7), 0)
          .toFixed(2),
      ].join('/'),
    )
  }
  assert.equal(faces.size, 50)
})

test('同一角色在棋盘与预览中材质独立，卸载各释放一次', () => {
  const model = createFigure('swift').model
  const preview = createFigure('swift').model
  const palette = (group: THREE.Group) =>
    new Set((group.children[0].children as THREE.Mesh[]).flatMap((m) => [m.material].flat()))
  assert.equal(palette(model).size, 1)
  const first = [...palette(model)][0]
  const second = [...palette(preview)][0]
  assert.notEqual(first, second)
  const world = new THREE.Scene()
  world.add(model)
  let released = 0,
    cleared = 0
  first.addEventListener('dispose', () => released++)
  second.addEventListener('dispose', () => cleared++)
  releaseModel(preview)
  assert.deepEqual([released, cleared], [0, 1])
  releaseModel(world)
  assert.deepEqual([released, cleared], [1, 1])
})
