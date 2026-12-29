import assert from 'node:assert/strict'
import test from 'node:test'
import { boards, scaleOf } from '../src/maps/catalog'
import { fresh } from '../src/ui/session'
import { bestMaps, dropProfile, mapDrops, materialRolls } from '../src/ui/hub/drops'
import { heroIds, priceAt } from '../src/ui/hub/heroes'
import {
  craft,
  craftLimit,
  loot,
  materialById,
  materials,
  recipeFor,
  stockEntries,
  type Material,
  type Stock,
} from '../src/ui/hub/materials'
import { matchReward, newProfile, updateProfile } from '../src/ui/hub/progress'

test('50 位特员的四次升级各有一份配方，清单不因物料顺序不同而重复', () => {
  const bills = new Set<string>()
  for (const id of heroIds) {
    for (let level = 1; level < 5; level++) {
      const parts = stockEntries(priceAt(id, level).stock)
      assert.equal(parts.length, 3)
      assert.ok(parts.every(([key, n]) => n > 0 && materialById[key].tier <= level))
      bills.add(JSON.stringify(parts.sort()))
    }
  }
  assert.equal(bills.size, 200)
})

test('所有高阶材料均可由低阶合成，批量合成缺任意一种都不扣除库存', () => {
  const available = new Set<Material>()
  for (const m of [...materials].sort((a, b) => a.tier - b.tier)) {
    const parts = stockEntries(recipeFor(m.id))
    if (m.tier === 1) assert.equal(parts.length, 0)
    else {
      assert.equal(parts.length, 3)
      const stock: Stock = {}
      for (const [key, n] of parts) {
        assert.ok(available.has(key) && materialById[key].tier < m.tier)
        stock[key] = n * 3
      }
      assert.equal(craftLimit(stock, m.id), 3)
      const full = loot({ stock })
      assert.deepEqual(craft(full, m.id, 3).stock, { [m.id]: 3 })
      for (const [key, n] of parts) {
        const partial = loot({ stock: { ...stock, [key]: n * 3 - 1 } })
        assert.equal(craftLimit(partial.stock, m.id), 2)
        assert.equal(craft(partial, m.id, 3), partial)
      }
      assert.equal(craftLimit({ ...stock, [m.id]: Number.MAX_SAFE_INTEGER }, m.id), 0)
    }
    available.add(m.id)
  }
  assert.equal(available.size, 40)
})

test('21 张图概率各异，每张概率总和为 100%，推荐图取该材料的实际单次掉率', () => {
  const tables = new Set<string>()
  for (const { board } of boards) {
    const { rows, tiers } = dropProfile(board)
    assert.equal(new Set(rows.map((row) => row.type)).size, 10)
    assert.equal(
      rows.reduce((sum, r) => sum + r.chance, 0),
      100,
    )
    assert.equal(
      tiers.reduce((sum, k) => sum + k, 0),
      100,
    )
    tables.add(JSON.stringify(rows))
    const stock = mapDrops(board, 'order-124', 7)
    assert.equal(
      Object.values(stock).reduce((a, b) => a + b, 0),
      7,
    )
    assert.ok(stockEntries(stock).every(([id]) => materialById[id].tier < 4))
    assert.deepEqual(mapDrops(board, 'order-124', 7), stock)
  }
  assert.equal(tables.size, boards.length)
  for (const m of materials) {
    const top = bestMaps(m.id)
    if (m.tier === 4) assert.deepEqual(top, [])
    else {
      const ranked = boards
        .map(({ board }) => {
          const d = dropProfile(board)
          return {
            title: board.title,
            chance: (d.rows.find((x) => x.type === m.type)!.chance * d.tiers[m.tier - 1]) / 100,
          }
        })
        .sort((a, b) => b.chance - a.chance)
      assert.deepEqual(top, ranked.slice(0, 3))
      assert.ok(top.every((row) => row.chance > 0))
    }
  }
})

test('同一对局领取结果固定，重开有新掉落，奖励与战局随机数独立且不能重复领取', () => {
  const now = Date.now()
  const map = boards[0].board
  const g = fresh(map, map.settings, ['runner1'], 1)
  g.runId = 'first'
  g.s.phase = 'end'
  g.s.winner = 'runner'
  const original = JSON.stringify(g.s)
  const a = matchReward(g, 'win', 2)
  assert.deepEqual(a, matchReward(g, 'win', 2))
  assert.notDeepEqual(a.stock, matchReward({ ...g, runId: 'second' }, 'win', 2).stock)
  for (const [bonus, result] of (['loss', 'mixed', 'win'] as const).entries()) {
    const resultStock = matchReward(g, result, 2).stock
    assert.equal(
      Object.values(resultStock).reduce((n, m) => n + m, 0),
      materialRolls[scaleOf(map)] + bonus,
    )
  }
  const action = { type: 'settle', match: g } as const
  const after = updateProfile(newProfile(now), action, now)
  assert.deepEqual(after.heroes.stock, a.stock)
  assert.deepEqual(after.matches[0].payouts?.stock, a.stock)
  assert.equal(updateProfile(after, action, now), after)
  assert.equal(JSON.stringify(g.s), original)
})
