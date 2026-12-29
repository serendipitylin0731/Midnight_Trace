import assert from 'node:assert/strict'
import test from 'node:test'
import { readFileSync } from 'node:fs'
import * as THREE from 'three'
import { roles } from '../src/game/roles'
import { appearance, editions } from '../src/ui/appearance'
import { releases } from '../src/ui/skinSeries'
import { createFigure } from '../src/ui/figures'
import { releaseModel } from '../src/ui/stage'
import { byId, collection, wearing, storePrice } from '../src/ui/hub/collection'
import { skinPool } from '../src/ui/hub/banners'
import { baseUnit } from '../src/ui/hub/heroes'
import { newProfile, updateProfile } from '../src/ui/hub/progress'
import { checkedProfile } from '../src/ui/hub/profileStore'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import { emptyPassport } from '../src/ui/passport'

const now = Date.UTC(2026, 11, 28, 8)
const all = Object.keys(roles)
const outfits = collection.filter((t) => t.kind === 'star')
test('50 套独立原装、双阵营袖标及专属皮肤一一对应', () => {
  assert.equal(all.length, 50)
  for (const k of ['file', 'name', 'coat'] as const)
    assert.equal(new Set(all.map((id) => appearance(id)[k])).size, 50, k)
  assert.deepEqual(Object.keys(editions).sort(), outfits.map((t) => t.id).sort())
  assert.equal(outfits.length, 20)
  assert.equal(outfits.filter((t) => skinPool(t.id)).length, 2)
  for (const t of outfits) {
    assert.ok(!('grade' in t))
    const pool = skinPool(t.id)
    if (pool) assert.equal(pool.sr, t.role)
    assert.equal(storePrice(t), pool ? 0 : releases[t.id]?.performance ? 20 : 16)
  }
  for (const id of all) {
    const own = appearance(id)
    assert.equal(own.side, roles[id].side)
    assert.equal(own.file, 'agent-' + id + '.webp')
    const center = (own.focus / 100) * own.width
    assert.ok(center >= 0.5 && center <= own.width - 0.5, id)
    assert.ok(own.top >= 0 && own.top / 100 + 1 <= 1.5 * own.width, id)
    assert.deepEqual(appearance(id, 'constructor'), own)
    for (const t of outfits) {
      const look = appearance(id, t.id)
      if (t.role !== id) assert.deepEqual(look, own)
      else {
        assert.equal(look.file, t.file)
        assert.equal(roles[id].name + ' · ' + look.name, t.name)
        assert.notDeepEqual(look, own)
      }
    }
  }
})
for (const [series, live] of [
  ['lantern', 'skin-crane'],
  ['academy', 'skin-nova'],
] as const) {
  test(`${series} 双方各三款，仅动态演出定价二十张，未持有特员可以收藏但不能出战`, () => {
    const festival = Object.keys(releases).filter((id) => releases[id].series === series)
    assert.equal(festival.length, 6)
    assert.equal(new Set(festival.map((id) => byId[id].role)).size, 6)
    assert.equal(festival.filter((id) => roles[byId[id].role!].side === 'runner').length, 3)
    assert.deepEqual(
      festival.filter((id) => releases[id].performance),
      [live],
    )
    for (const id of festival) {
      const p = newProfile(now)
      const cost = id === live ? 20 : 16
      assert.ok(!skinPool(id))
      const buy = { type: 'swap', id } as const
      p.heroes.tickets = cost - 1
      assert.equal(updateProfile(p, buy, now), p)
      p.heroes.tickets = cost
      const bought = updateProfile(p, buy, now)
      assert.equal(bought.heroes.tickets, 0)
      assert.ok(bought.items.owned.includes(id))
      assert.equal(updateProfile(bought, { type: 'wear', id }, now), bought)
      const role = byId[id].role!
      bought.heroes.units[role] = baseUnit(role)
      const equipped = updateProfile(bought, { type: 'wear', id }, now)
      assert.equal(equipped.items.skins[role], id)
    }
  })
}
test('原装和皮肤均为 1024 × 1536 的透明 WebP，头像与棋盘共用相同比例', () => {
  const files = [...all.map((id) => appearance(id).file), ...outfits.map((item) => item.file!)]
  assert.equal(new Set(files).size, all.length + outfits.length)
  for (const file of files) {
    const image = readFileSync(new URL('../public/' + file, import.meta.url))
    assert.equal(image.toString('ascii', 0, 4), 'RIFF', file)
    assert.equal(image.readUInt32LE(4), image.length - 8, file)
    assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X', file)
    assert.equal(image[20] & 0x10, 0x10, file)
    assert.equal(image.readUIntLE(24, 3) + 1, 1024, file)
    assert.equal(image.readUIntLE(27, 3) + 1, 1536, file)
  }
})
test('穿戴按人保存，更换或恢复其中一人不改大厅展示、其他人及养成数据', () => {
  const p = newProfile(now)
  p.heroes.units.scout = baseUnit('scout')
  p.items.owned.push('violet', 'tracker', 'skin-scout', 'portrait-scout')
  const old = p.heroes
  const wear = updateProfile(p, { type: 'wear', id: 'skin-scout' }, now)
  const pair = updateProfile(wear, { type: 'wear', id: 'violet' }, now)
  assert.equal(pair.heroes, old)
  assert.deepEqual(pair.items.skins, { scout: 'skin-scout', hound: 'violet' })
  assert.equal(pair.items.showcase, 'swift')
  assert.ok(wearing(pair.items, byId['skin-scout']))
  assert.ok(wearing(pair.items, byId.violet))
  assert.ok(!wearing(pair.items, byId.tracker))
  const display = updateProfile(pair, { type: 'showcase', id: 'hound' }, now)
  const free = updateProfile(display, { type: 'wear', id: 'tracker' }, now)
  assert.ok(!wearing(free.items, byId.violet))
  assert.ok(wearing(free.items, byId.tracker))
  const reset = updateProfile(free, { type: 'original', id: 'hound' }, now)
  assert.deepEqual(reset.items.skins, { scout: 'skin-scout' })
  assert.equal(reset.items.showcase, 'hound')
  assert.ok(!wearing(reset.items, byId.tracker))
  assert.equal(reset.heroes, old)
  assert.equal(reset.heroes.coins, p.heroes.coins)
  assert.equal(reset.items.lobbyLook, 'violet')
  const pin = updateProfile(reset, { type: 'avatar', id: 'hound', look: 'tracker' }, now)
  assert.equal(pin.items.lobbyLook, 'violet')
  assert.equal(pin.items.avatarLook, 'tracker')
  assert.equal(pin.items.skins.hound, undefined)
  assert.equal(updateProfile(pin, { type: 'showcase', id: 'swift', look: 'tracker' }, now), pin)
  assert.deepEqual(parseBackup(backupData(reset, now))?.profile, reset)
  assert.equal(updateProfile(reset, { type: 'original', id: 'hound' }, now), reset)
  assert.equal(updateProfile(reset, { type: 'wear', id: 'sunrise' }, now), reset)
  assert.equal(updateProfile(reset, { type: 'showcase', id: 'constructor' }, now), reset)
  assert.equal(updateProfile(reset, { type: 'showcase', id: 'moon' }, now), reset)
})
test('皮肤不会招募特员，非本人或未拥有的皮肤不能写入展示和装备', () => {
  const p = newProfile(now)
  p.heroes.tickets = 16
  const drawn = updateProfile(p, { type: 'swap', id: 'skin-scout' }, now)
  assert.equal(drawn.heroes.units.scout, undefined)
  assert.ok(drawn.items.owned.includes('skin-scout'))
  assert.equal(updateProfile(drawn, { type: 'wear', id: 'skin-scout' }, now), drawn)
  assert.equal(updateProfile(drawn, { type: 'showcase', id: 'scout' }, now), drawn)
  drawn.items.skins = { swift: 'tracker', lucky: 'skin-lucky', hound: 'skin-scout', scout: 'skin-scout' }
  // Recovery always reinstates missing starters. Moon is not a starter.
  drawn.items.showcase = 'moon'
  const recovered = checkedProfile(drawn, emptyPassport(), now)
  assert.equal(recovered.heroes.units.scout, undefined)
  assert.equal(recovered.heroes.units.moon, undefined)
  assert.deepEqual(recovered.items.skins, {})
  assert.equal(recovered.items.showcase, 'swift')
})
test('3.3 的大厅外观迁移到对应特员，恢复原装后不会再次被旧字段覆盖', () => {
  for (const skin of ['tracker', 'courier', 'violet', 'sunrise']) {
    const data = JSON.parse(backupData(newProfile(now), now))
    delete data.profile.items.skins
    delete data.profile.items.showcase
    if (!data.profile.items.owned.includes(skin)) data.profile.items.owned.push(skin)
    data.profile.items.equipped.star = skin
    data.profile.version = 2
    const migrated = checkedProfile(data.profile, emptyPassport(), now)
    const id = byId[skin].role!
    assert.equal(migrated.items.showcase, id)
    assert.deepEqual(migrated.items.skins, { [id]: skin })
    const after = updateProfile(migrated, { type: 'original', id }, now)
    assert.deepEqual(parseBackup(backupData(after, now))?.profile.items.skins, {})
    assert.equal(after.items.lobbyLook, skin)
  }
})
function hasColor(mesh: THREE.Mesh, hex: number) {
  const expected = new THREE.Color(hex)
  const c = mesh.geometry.getAttribute('color')
  for (let i = 0; i < c.count; i++)
    if (
      Math.abs(c.getX(i) - expected.r) + Math.abs(c.getY(i) - expected.g) + Math.abs(c.getZ(i) - expected.b) <
      0.0001
    )
      return true
  return false
}
test('原装和所有皮肤的 3D 棋子采用个人主色，袖标始终按阵营绘制', () => {
  for (const id of all) {
    for (const skin of [undefined, ...outfits.filter((t) => t.role === id).map((t) => t.id)]) {
      const look = appearance(id, skin)
      const { model, animate, facing } = createFigure(id, skin)
      const parts = model.children[0].children as THREE.Mesh[]
      assert.equal(parts.length, 6)
      assert.ok(hasColor(parts[1], look.coat), look.file)
      const badge = look.side === 'runner' ? 0x4fffd7 : 0xff435c
      assert.ok(hasColor(parts[facing > 0 ? 2 : 4], badge), look.file)
      assert.equal(hasColor(parts[facing > 0 ? 4 : 2], badge), false, look.file)
      assert.ok(hasColor(parts[3], look.light), look.file)
      // A stride passes through neutral. Check the entire period so
      // both opposite-phase swings and the neutral pose are covered.
      const braced = ['lens', 'moon', 'matrix', 'dispatch', 'copper', 'skin-engineer'].includes(skin ?? id)
      const stride = []
      for (let frame = 0; frame < 24; frame++) {
        animate((frame * Math.PI) / 144, true)
        model.updateMatrixWorld(true)
        const soles = [parts[3], parts[5]].map(
          (leg) => new THREE.Box3().setFromObject(leg.children[0].children[0], true).min.y,
        )
        assert.ok(Math.abs(Math.min(...soles)) < 0.0001, look.file + ' · foot contact')
        for (const arm of [parts[2], parts[4]]) {
          if (braced) {
            assert.ok(arm.quaternion.equals(parts[1].quaternion), look.file + ' · two-handed grip')
            assert.ok(arm.children[0].quaternion.equals(new THREE.Quaternion()), look.file)
          }
          const bounds = new THREE.Box3().setFromObject(arm, true)
          assert.ok(bounds.min.y > 0, look.file + ' · gear intersects tile')
        }
        const arms = parts[2].rotation.x - parts[4].rotation.x
        const legs = parts[3].rotation.x - parts[5].rotation.x
        assert.ok(arms * legs <= 0, look.file)
        assert.ok(Math.abs(parts[3].rotation.x + parts[5].rotation.x) < 1e-7, look.file)
        stride.push(arms)
      }
      if (!braced) {
        const swing = 0.3
        assert.ok(Math.min(...stride) < -swing && Math.max(...stride) > swing, look.file)
      }
      releaseModel(model)
    }
  }
})

test('全套特员转身待机时双脚可分辨，手持物离地，走完一步能复位', () => {
  const poses = new Map<string, string>()
  for (const id of all) {
    for (const skin of [undefined, ...outfits.filter((t) => t.role === id).map((t) => t.id)]) {
      const { model, animate, facing } = createFigure(id, skin)
      const parts = model.children[0].children as THREE.Mesh[]
      const [head, body, right, legR, left, legL] = parts
      const [shoeR, shoeL] = [legR, legL].map((leg) => leg.children[0].children[0])
      const label = skin ?? id
      const yaw = Math.abs(THREE.MathUtils.radToDeg(facing))
      assert.ok(yaw >= 15 && yaw <= 50, label)
      model.rotation.y = facing
      const transforms = () => {
        const values: number[] = []
        model.traverse((part) => values.push(...part.quaternion.toArray(), ...part.position.toArray()))
        return values
      }
      const rest = transforms()
      const pose = [facing, body.rotation.x, head.rotation.z, right.rotation.x, left.rotation.x]
      const signature = pose.map((n) => Math.round(THREE.MathUtils.radToDeg(n))).join('/')
      assert.ok(!poses.has(signature), label + ' repeats the stance of ' + poses.get(signature))
      poses.set(signature, label)
      for (const t of [0, 0.56, 1.18, 1.8, 2.2, 2.91, 3.4, 4.1, 4.8, 5.55, 6.18]) {
        animate(t, false)
        model.updateMatrixWorld(true)
        const separation =
          shoeL.getWorldPosition(new THREE.Vector3()).x - shoeR.getWorldPosition(new THREE.Vector3()).x
        assert.ok(separation > 0.075, label + ' · boots overlap')
        const gaze = Math.abs(THREE.MathUtils.radToDeg(facing + head.rotation.y))
        assert.ok(gaze > 12 && gaze < 55, label + ' · head turn')
        for (const arm of [left, right]) {
          assert.ok(new THREE.Box3().setFromObject(arm, true).min.y > 0, label + ' · item below platform')
        }
      }
      animate(0.3, true)
      animate(0, false)
      assert.deepEqual(transforms(), rest, label)
      releaseModel(model)
    }
  }
  assert.equal(poses.size, all.length + outfits.length)
})
