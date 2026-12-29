import assert from 'node:assert/strict'
import test from 'node:test'
import * as THREE from 'three'
import { createFigure } from '../src/ui/figures'
import { editions } from '../src/ui/appearance'
import { releaseModel } from '../src/ui/stage'
import { roles } from '../src/game/roles'

test('全员为独立造型的六部件 3D 棋子，行走时双腿交替摆动', () => {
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
    assert.ok(footA.rotation.x * footB.rotation.x < 0, id)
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
    releaseModel(model)
  }
  assert.equal(faces.size, 50)
})

test('原装与皮肤的棋盘模型减面后仍有完整的法线和材质数据', () => {
  for (const id of [...Object.keys(roles), ...Object.keys(editions)]) {
    const role = editions[id]?.[0] ?? id
    const skin = editions[id] ? id : undefined
    const count = (view: 'board' | 'showcase') => {
      const { model } = createFigure(role, skin, view)
      let indices = 0
      model.traverse((obj) => {
        if (!(obj instanceof THREE.Mesh)) return
        const geometry: THREE.BufferGeometry = obj.geometry
        const { position, normal, coating } = geometry.attributes
        assert.equal(normal.count, position.count, id)
        assert.equal(coating.count, position.count, id)
        assert.ok(normal.array.every(Number.isFinite), id)
        assert.ok(
          coating.array.every((v) => v >= 0 && v <= 5),
          id,
        )
        indices += geometry.index!.count
      })
      releaseModel(model)
      return indices
    }
    const board = count('board')
    assert.ok(board > 0 && board < count('showcase'), id)
  }
})

test('档案眨眼只移动眼部，睁眼后精确复位，棋盘和封闭头盔不参与', () => {
  for (const [role, view, blinks] of [
    ['swift', 'showcase', true],
    ['swift', 'board', false],
    ['guard', 'showcase', false],
  ] as const) {
    const { model, animate } = createFigure(role, undefined, view)
    const geometry = (model.children[0].children[0] as THREE.Mesh).geometry
    const { array } = geometry.attributes.position
    const original = array.slice()
    // Include a full idle cycle without relying on an individual blink time.
    let changed = false
    for (let frame = 1; frame <= 50; frame++) {
      animate(frame / 10, false)
      if (!array.some((v, i) => v !== original[i])) continue
      changed = true
      assert.ok(array.every((v, i) => v === original[i] || (i % 3 !== 0 && Number.isFinite(v))))
      break
    }
    assert.equal(changed, blinks)
    animate(0, false)
    assert.deepEqual(array, original)
    releaseModel(model)
  }
})

test('同一角色在棋盘与预览中材质独立，卸载各释放一次', () => {
  const model = createFigure('swift', undefined, 'board').model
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

test('全套造型的呼吸与招牌动作独立，鞋底不滑动，动作结束可精确复位', () => {
  const labels = new Set<string>()
  for (const id of [...Object.keys(roles), ...Object.keys(editions)]) {
    const { model, animate, auto, action } = createFigure(
      editions[id]?.[0] ?? id,
      editions[id] ? id : undefined,
    )
    labels.add(action.label)
    const [head, chest, right, legR, left, legL] = model.children[0].children
    // Figures are normalized to unit height. Hats and long hair extend the head silhouette.
    head.updateWorldMatrix(true, false)
    const bounds = new THREE.Box3().setFromObject(head, true)
    const headHeight = bounds.max.y - bounds.min.y
    assert.ok(headHeight > 0.26 && headHeight < 0.54, id)
    const position = (o: THREE.Object3D) => o.getWorldPosition(new THREE.Vector3())
    const tips = (limb: THREE.Object3D) => position(limb.children[0].children[0])
    const feet = [tips(legR), tips(legL)]
    const neutral = [tips(right), tips(left)]
    animate(0.8, false, 0)
    assert.ok(chest.scale.z > 1.01, id)
    assert.ok(auto(1.5) > 0 && auto(1.5) < action.duration, id)
    const fabric = (chest as THREE.Mesh).geometry.attributes.flex
    assert.ok(
      fabric.array.some((v) => v < 0),
      id,
    )
    let peak = 0
    for (const fraction of [0.2, 0.34, 0.5, 0.62, 0.8, 1]) {
      // Freeze respiration to isolate each action from the ambient loop.
      animate(0, false, action.duration * fraction)
      const a = tips(right),
        b = tips(left)
      peak = Math.max(peak, neutral[0].distanceTo(a), neutral[1].distanceTo(b))
      if (['lens', 'moon', 'dispatch', 'copper', 'matrix', 'skin-engineer'].includes(id)) {
        assert.ok(Math.abs(a.distanceTo(b) - neutral[0].distanceTo(neutral[1])) < 0.00001, id)
      }
      assert.ok(tips(legR).distanceTo(feet[0]) < 0.00001 && tips(legL).distanceTo(feet[1]) < 0.00001, id)
    }
    assert.ok(peak > 0.022, id)
    assert.ok(tips(right).distanceTo(neutral[0]) < 0.00001 && tips(left).distanceTo(neutral[1]) < 0.00001, id)
    releaseModel(model)
  }
  assert.equal(labels.size, Object.keys(roles).length + Object.keys(editions).length)
})
