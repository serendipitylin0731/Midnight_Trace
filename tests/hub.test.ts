import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard } from '../src/maps/catalog'
import { roleIds } from '../src/game/roles'
import { baseUnit } from '../src/ui/hub/heroes'
import {
  staminaCap,
  staminaInterval,
  stageCost,
  staminaAt,
  stages,
  tutorialParts,
} from '../src/ui/hub/campaign'
import { startStage } from '../src/ui/hub/endgame'
import { coinLabel, rollCoins } from '../src/ui/hub/coinRewards'
import { awardFor } from '../src/ui/hub/rewards'
import { score } from '../src/game/score'
import { emptyPassport } from '../src/ui/passport'
import { fresh, packSession, resumeSession } from '../src/ui/session'
import { basic, byId, collection, storePrice, initialItems } from '../src/ui/hub/collection'
import { checkedProfile } from '../src/ui/hub/profileStore'
import {
  levelOf,
  newProfile,
  periodKeys,
  quests,
  ready,
  taskSupplies,
  unclaimed,
  updateProfile,
  type Profile,
} from '../src/ui/hub/progress'

const day = (date: number, hour = 9) => Date.UTC(2026, 11, date, hour - 8)
const now = day(28)
const last = () => 0.999
const roundTrip = (p: Parameters<typeof checkedProfile>[0]) =>
  checkedProfile(JSON.parse(JSON.stringify(p)), emptyPassport(), now)
function result(humans = ['runner1'], city = 'shanghai') {
  // Fixed score sheet. No play loop or bot actions.
  const board = cityBoard(city)
  const m = fresh(board, board.settings, humans, 2181)
  m.elapsedMs = 147000
  const { s } = m
  s.phase = 'end'
  s.round = s.settings.rounds
  for (const p of s.players.filter((p) => p.side === 'runner').slice(0, 2)) {
    p.escaped = true
    p.retiredAt = s.round
  }
  Object.assign(s.players[0].stats, { stops: 18, changes: 2, cards: 2, skills: 2, finds: 2 })
  s.players[1].stats.stops = 61
  Object.assign(s.players[s.settings.runners].stats, { stops: 11, catches: 1, probes: 1, locks: 1 })
  s.winner = score(s).winner
  return m
}

// Fixed 1-1 result. The run ID determines the replay drop, independent of the board seed.
function chapterResult(p: Profile, runId: string, won = true) {
  const match = startStage(stages[0], 'swift', p.heroes.units, 513)
  match.runId = runId
  match.s.phase = 'end'
  match.s.winner = won ? 'runner' : 'hunter'
  match.s.players[0].escaped = won
  return { type: 'settle', match } as const
}
test('教学免费且重练无奖励，普通关进入时扣体力，结算不重复扣除，实战免费', () => {
  let p = newProfile(now)
  const enter = { type: 'enterStage', id: '1-1', role: 'swift' } as const
  assert.equal(updateProfile(p, enter, now), p)
  for (let part = 0; part < tutorialParts; part++) p = updateProfile(p, { type: 'lesson', part }, now)
  assert.equal(updateProfile(p, { type: 'lesson', part: 0, replay: true }, now), p)
  assert.equal(p.staminaFullAt, 0)
  assert.equal(updateProfile(p, { ...enter, role: 'hound' }, now), p)
  const start = updateProfile(p, enter, now)
  const failed = updateProfile(start, chapterResult(start, 'lost', false), now)
  assert.equal(staminaAt(failed.staminaFullAt, now), staminaCap - 12)
  assert.deepEqual(failed.heroes, p.heroes)
  const retry = updateProfile(failed, enter, now + 1)
  const won = updateProfile(retry, chapterResult(retry, 'win'), now + 1)
  assert.equal(staminaAt(won.staminaFullAt, now + 1), staminaCap - 24)
  assert.equal(staminaAt(won.staminaFullAt, now + staminaInterval), staminaCap - 23)
  assert.equal(staminaAt(won.staminaFullAt, day(29)), staminaCap)
  const empty = { ...won, staminaFullAt: now + staminaCap * staminaInterval }
  assert.equal(updateProfile(empty, enter, now), empty)
  const free = updateProfile(empty, { type: 'settle', match: result() }, now)
  assert.ok(Object.keys(free.matches[0].payouts!.stock).length)
  assert.equal(free.staminaFullAt, empty.staminaFullAt)
  assert.equal(stageCost(stages[7]), 18)
})
test('行程币在预览范围内逐枚抽取，代理区间按单次上下限累加', () => {
  assert.equal(coinLabel(0), '0')
  assert.equal(coinLabel(200, 10), '1700–2300')
  for (const [coins, min, max] of [
    [100, 80, 120],
    [200, 170, 230],
    [300, 260, 340],
    [400, 350, 450],
    [600, 520, 680],
  ]) {
    assert.equal(coinLabel(coins), min + '–' + max)
    for (let n = min; n <= max; n++)
      assert.equal(rollCoins({ coins }, () => (n - min + 0.5) / (max - min + 1)).coins, n)
  }
})
test('一星即可代理，逐次计费和掉落，不受原材料上限影响且不能补星或刷新战绩', () => {
  let p = newProfile(now)
  for (let part = 0; part < tutorialParts; part++) p = updateProfile(p, { type: 'lesson', part }, now)
  const proxy = { type: 'autoStage', id: '1-1', count: 10 } as const
  assert.equal(updateProfile(p, proxy, now), p)
  const cleared = updateProfile(p, chapterResult(p, 'first'), now)
  for (const count of [0, -1, 0.5, NaN, 11])
    assert.equal(updateProfile(cleared, { ...proxy, count }, now), cleared)
  // Material and coin rolls are independent, even within one batch.
  const rolls = Array.from({ length: 10 }, (_, i) => [i === 1 ? 0.99 : 0, i === 0 ? 0.99 : 0]).flat()
  const next = updateProfile(cleared, proxy, now, () => rolls.shift()!)
  assert.equal(rolls.length, 0)
  assert.equal(staminaAt(next.staminaFullAt, now), 0)
  const coins = 230 + 9 * 170
  assert.equal(next.heroes.coins, cleared.heroes.coins + coins)
  assert.equal(awardFor(cleared, next, proxy)?.items.find((i) => i.kind === 'coins')?.amount, coins)
  assert.equal(next.heroes.tickets, cleared.heroes.tickets)
  assert.equal(next.heroes.stock['speed-1'], (cleared.heroes.stock['speed-1'] ?? 0) + 9)
  assert.equal(next.story, cleared.story)
  assert.equal(next.stats, cleared.stats)
  assert.equal(next.matches, cleared.matches)
  assert.equal(awardFor(cleared, next, proxy)?.items.find((i) => i.kind === 'material')?.amount, 9)
  assert.equal(updateProfile(next, { ...proxy, count: 1 }, now), next)
  assert.deepEqual(roundTrip(next), next)
  const later = now + 12 * staminaInterval
  const manual = updateProfile(next, { type: 'enterStage', id: '1-1', role: 'swift' }, later)
  const hit = chapterResult(manual, 'replay-1')
  const after = updateProfile(manual, hit, later)
  assert.deepEqual(after.matches[0].payouts?.stock, { 'speed-1': 1 })
  assert.equal(updateProfile(after, hit, later), after)
})
test('体力跨日恢复且保留进度，旧备份丢弃材料额度并保留已领首通', async () => {
  const { backupData, parseBackup } = await import('../src/ui/hub/profileTransfer')
  const p = newProfile(now)
  p.story.lesson = tutorialParts
  p.story.flags['1-1'] = 1
  const old = JSON.parse(backupData(p, now))
  old.profile.day.replayDrops = 8
  delete old.profile.staminaFullAt
  delete old.profile.story.claimed
  const migrated = parseBackup(JSON.stringify(old))!.profile
  assert.deepEqual(migrated.story.claimed, ['1-1'])
  assert.equal(staminaAt(migrated.staminaFullAt, now), staminaCap)
  const midnight = day(29, 0)
  const start = updateProfile(migrated, { type: 'autoStage', id: '1-1', count: 1 }, midnight - 1)
  assert.deepEqual(parseBackup(backupData(start, midnight - 1))?.profile, start)
  const next = updateProfile(start, { type: 'refresh' }, midnight)
  assert.equal(staminaAt(next.staminaFullAt, midnight), 108)
  assert.equal(staminaAt(next.staminaFullAt, midnight + staminaInterval), 109)
})

test('退役天幕按持有款数退款，读取存档和迁移备份都只退一次', async () => {
  const { backupData, parseBackup } = await import('../src/ui/hub/profileTransfer')
  const p = { ...newProfile(now), version: 4 as const }
  p.heroes.coins = 37
  p.items.owned.push('tide', 'halo', 'pillars')
  p.items.equipped.scene = 'pillars'
  const legacy = JSON.stringify({ format: 'midnight-trace-career-v4', at: now, profile: p })
  const loaded = checkedProfile(p, emptyPassport(), now)
  assert.equal(loaded.heroes.coins, 5170)
  assert.equal(loaded.items.equipped.scene, 'concourse')
  assert.deepEqual(loaded.items.owned, [...newProfile(now).items.owned, 'tide'])
  assert.deepEqual(parseBackup(legacy)?.profile, loaded)
  assert.deepEqual(roundTrip(loaded), loaded)
  assert.deepEqual(parseBackup(backupData(loaded, now))?.profile, loaded)
  assert.equal(p.heroes.coins, 37)
  p.items.owned.push('halo')
  p.items.equipped.scene = 'tide'
  const repeated = roundTrip(p)
  assert.equal(repeated.heroes.coins, 5170)
  assert.equal(repeated.items.equipped.scene, 'tide')
  p.items.owned = p.items.owned.filter((id) => id !== 'pillars')
  assert.equal(roundTrip(p).heroes.coins, 2770)
  assert.equal(parseBackup(legacy.replace('pillars', 'unknown-sky')), null)
})

test('初始收藏只包含非皮肤基础外观，每位特员头像随角色同步解锁', () => {
  assert.equal(collection.filter((item) => item.kind !== 'star').length, 82)
  assert.equal(new Set(collection.map((t) => t.id)).size, collection.length)
  const base = initialItems()
  assert.ok(collection.filter((t) => t.kind === 'star').every((t) => !base.owned.includes(t.id)))
  for (const [kind, id] of Object.entries(base.equipped)) {
    assert.ok(base.owned.includes(id))
    assert.equal(byId[id].kind, kind)
  }
  let p = newProfile(now)
  for (const id of ['swift', 'hound']) assert.ok(p.items.owned.includes('portrait-' + id))
  assert.equal(updateProfile(p, { type: 'swap', id: 'portrait-ace' }, now), p)
  p = updateProfile(p, { type: 'lesson', part: 0 }, now)
  assert.ok(!p.items.owned.includes('portrait-guide'))
  p = updateProfile(p, { type: 'lesson', part: 1 }, now)
  assert.ok(p.items.owned.includes('portrait-guide'))
  assert.deepEqual(roundTrip(p), p)
})
test('商城按商品使用行程币和零时车票，逐项检查价格、余额、所有权及装备位置，限定外观不能直购', () => {
  const start = newProfile(now)
  assert.equal(storePrice(byId.tide), 2400)
  assert.equal(storePrice(byId.sunrise), 16)
  assert.equal(updateProfile(start, { type: 'swap', id: 'violet' }, now), start)
  for (const item of collection) {
    const id = item.id
    const p = newProfile(now)
    p.heroes.coins = 10000
    p.heroes.tickets = 100
    const change = { type: 'swap', id } as const
    const bought = updateProfile(p, change, now)
    const cost = storePrice(item)
    if (!cost) {
      assert.equal(bought, p)
      continue
    }
    assert.equal(bought.heroes.coins, p.heroes.coins - (item.kind === 'star' ? 0 : cost))
    assert.equal(bought.heroes.tickets, p.heroes.tickets - (item.kind === 'star' ? cost : 0))
    assert.equal(updateProfile(bought, change, now), bought)
    assert.deepEqual(bought.items.equipped, p.items.equipped)
    const worn = updateProfile(bought, { type: 'wear', id }, now)
    if (item.kind !== 'star') assert.equal(worn.items.equipped[item.kind], id)
    else if (!p.heroes.units[item.role]) assert.equal(worn, bought)
    assert.deepEqual(roundTrip(worn), worn)
  }
})
test('任务结算仅提高行程币面额，零时车票和手册仍按原奖励档位发放', () => {
  const p = newProfile(now)
  const rewards = [...quests(p, 'day'), ...quests(p, 'week'), ...quests(p, 'road')]
  const amounts = (id: string) => {
    const { coins, tickets, manuals } = taskSupplies(rewards.find((q) => q.id === id)!)
    return [coins, tickets, manuals]
  }
  assert.deepEqual(amounts('day-game'), [100, 0, 1])
  assert.deepEqual(amounts('day-bonus'), [200, 1, 2])
  assert.deepEqual(amounts('week-win'), [300, 1, 4])
  assert.deepEqual(amounts('road-start'), [200, 0, 3])
  assert.deepEqual(amounts('road-master'), [500, 2, 6])
  assert.deepEqual(amounts('road-cities'), [1000, 3, 11])
})
test('每日、每周和成长任务可单领与一键领取，同一奖励只发一次', () => {
  let p = newProfile(now)
  assert.deepEqual(
    unclaimed(p).map((q) => q.id),
    [],
  )
  assert.deepEqual([quests(p, 'day').length, quests(p, 'week').length, quests(p, 'road').length], [4, 6, 18])
  const claim = { type: 'attend', day: p.day.key } as const
  p = updateProfile(p, claim, now)
  assert.equal(p.heroes.coins, 100)
  assert.equal(p.xp, 20)
  assert.equal(updateProfile(p, claim, now), p)
  assert.equal(updateProfile(p, { type: 'claim', id: 'day-bonus' }, now), p)
  assert.equal(
    updateProfile(p, { type: 'recruit', count: 1, banner: 'violet', expectedTotal: p.heroes.total }, now),
    p,
  )
  const pull = { type: 'recruit', count: 1, banner: 'lantern', expectedTotal: p.heroes.total } as const
  p = updateProfile(p, pull, now, last)
  assert.equal(updateProfile(p, pull, now, last), p, 'a stale draw must not charge the updated account')
  p = updateProfile(p, { type: 'avatar', id: 'hound' }, now)
  p = updateProfile(p, { type: 'wear', id: 'portrait-swift' }, now)
  assert.deepEqual(
    unclaimed(p).map((q) => q.id),
    ['road-draw', 'road-wear'],
  )
  p = updateProfile(p, { type: 'claim' }, now)
  assert.equal(p.heroes.coins, 300)
  assert.equal(p.xp, 80)
  assert.equal(unclaimed(p).length, 0)
  assert.equal(updateProfile(p, { type: 'claim' }, now), p)
  assert.deepEqual(roundTrip(p), p)
})
test('按北京时间自然日和周一换期，跨年补发已完成的奖励，不倒退或重复发放', () => {
  const p = newProfile(day(28, 23))
  const next = updateProfile(p, { type: 'refresh' }, day(29, 0))
  assert.equal(next.heroes.coins, 0)
  assert.equal(next.week.stats.days, 2)
  assert.equal(next.week.key, p.week.key)
  assert.equal(updateProfile(next, { type: 'attend', day: p.day.key }, day(29)), next)
  assert.equal(updateProfile(next, { type: 'refresh' }, day(27)), next)
  const sunday = updateProfile(next, { type: 'refresh' }, day(34))
  assert.equal(sunday.week.stats.days, 3)
  assert.ok(quests(sunday, 'week').some(ready))
  const monday = updateProfile(sunday, { type: 'refresh' }, day(35, 0))
  assert.equal(monday.week.stats.days, 1)
  assert.equal(monday.week.key, p.week.key + 7)
  assert.equal(monday.day.key, monday.week.key)
  assert.equal(monday.heroes.coins, 200)
  assert.equal(monday.xp, 60)
  assert.equal(updateProfile(monday, { type: 'refresh' }, day(35)), monday)
  const rotated = new Set(Array.from({ length: 5 }, (_, i) => quests(newProfile(day(28 + i)), 'day')[2].id))
  assert.equal(rotated.size, 5)
  assert.equal(
    periodKeys(Date.parse('2026-03-09T00:00:00+08:00')).day -
      periodKeys(Date.parse('2026-03-08T01:00:00+08:00')).day,
    1,
  )
})

test('结算一次记一局，只累计真人行动，重载、观战和未完成对局不发奖励', () => {
  const p = newProfile(now)
  const match = result()
  const done = { type: 'settle', match } as const
  const skip = (m: typeof match) => updateProfile(p, { type: 'settle', match: m }, now)
  assert.equal(skip({ ...match, humans: [] }), p)
  assert.equal(skip({ ...match, humans: ['ghost'] }), p)
  assert.equal(skip({ ...match, s: { ...match.s, phase: 'roll' } }), p)
  assert.equal(skip({ ...match, runId: undefined }), p)
  const before = JSON.stringify(match.s)
  const completed = updateProfile(p, done, now)
  assert.equal(JSON.stringify(match.s), before)
  assert.equal(p.xp, 0)
  const coins = completed.matches[0].coins
  assert.ok(coins >= 520 && coins <= 680)
  assert.equal(completed.matches[0].payouts?.coins, coins)
  assert.equal(completed.heroes.coins, coins)
  assert.equal(completed.xp, 140)
  assert.equal(completed.matches[0].result, 'win')
  assert.equal(completed.matches[0].time, 147000)
  assert.equal(completed.matches[0].grade, '多数突围')
  assert.equal(completed.matches[0].escaped, 2)
  assert.deepEqual(completed.matches[0].actors, ['swift'])
  assert.equal(completed.stats.wins, 1)
  assert.equal(completed.record.played, 1)
  assert.equal(completed.stats.stops, 18)
  assert.equal(completed.stats.escapes, 1)
  assert.equal(completed.stats.catches, 0)
  assert.deepEqual(completed.usage, { swift: { games: 1, draws: 0, wins: 1, stops: 18 } })
  assert.equal(completed.week.stats.stops, 18)
  assert.equal(completed.record.miles, 18)
  assert.equal(quests(completed, 'day').filter(ready).length, 4)
  assert.equal(updateProfile(completed, done, now), completed)
  const persisted = roundTrip(completed)
  assert.deepEqual(persisted, completed)
  assert.equal(updateProfile(persisted, done, now), persisted)
  const nextDay = updateProfile(completed, { type: 'refresh' }, day(29))
  assert.equal(nextDay.heroes.coins, coins + 500)
  assert.equal(nextDay.xp, 290)
  assert.deepEqual(
    unclaimed(nextDay).map((q) => q.id),
    ['road-start', 'road-escape'],
  )
})
test('同屏共享对局与个人计数，双方都有人时排除阵营胜率，不为电脑刷角色', () => {
  let p = newProfile(now)
  const mixed = result(['runner1', 'hunter1'])
  p = updateProfile(p, { type: 'settle', match: mixed }, now)
  assert.equal(p.stats.mixed, 1)
  assert.equal(p.stats.wins + p.stats.draws, 0)
  assert.equal(p.matches[0].result, 'mixed')
  assert.equal(p.xp, 100)
  const shared = p.heroes.coins
  assert.ok(shared >= 350 && shared <= 450)
  assert.equal(p.stats.stops, 29)
  assert.equal(p.stats.catches, 1)
  assert.equal(p.stats.probes, 1)
  assert.equal(p.stats.locks, 1)
  assert.equal(p.stats.games, 1)
  assert.equal(p.usage.swift.wins, 1)
  assert.equal(Object.keys(p.usage).length, 2)
  assert.ok(unclaimed(p).some((q) => q.id === 'week-switch'))
  const loss = result(['hunter1', 'hunter2'])
  p = updateProfile(p, { type: 'settle', match: loss }, now)
  assert.equal(p.stats.games, 2)
  assert.equal(p.stats.mixed, 1)
  assert.equal(p.stats.hunter, 2)
  assert.equal(p.matches[0].result, 'loss')
  assert.equal(p.matches[0].side, 'hunter')
  assert.equal(p.matches[0].xp, 100)
  const earned = p.heroes.coins - shared
  assert.ok(earned >= 260 && earned <= 340)
  assert.deepEqual(roundTrip(p), p)
})
test('同一种子新对局独立记分，委托票仅首次增加 50 经验，不额外发券', () => {
  const g = result(['runner1'], 'wuhan')
  const second = result(['runner1'], 'wuhan')
  assert.equal(g.seed, second.seed)
  assert.notEqual(g.runId, second.runId)
  g.runId = 'field-A'
  second.runId = 'field-B'
  const one = updateProfile(newProfile(now), { type: 'settle', match: g }, now)
  const two = updateProfile(one, { type: 'settle', match: second }, now)
  assert.deepEqual(one.record.newTickets, ['wuhan-runner'])
  assert.deepEqual(two.record.tickets, ['wuhan-runner'])
  assert.deepEqual(two.record.newTickets, [])
  assert.equal(one.heroes.coins, 605)
  assert.equal(two.matches[0].coins, 591)
  assert.equal(two.heroes.coins, 605 + 591)
  assert.equal(one.matches[0].xp - two.matches[0].xp, 50)
  assert.equal(two.matches.length, 2)
  assert.deepEqual(roundTrip(two), two)
})
test('平局、角色及按城计数与最近 24 局记录上限', () => {
  let p = newProfile(now)
  const g = result(['runner1'], 'wuxi')
  assert.equal(g.s.settings.runners, 2)
  g.s.players[1].escaped = false
  g.s.winner = score(g.s).winner
  assert.equal(g.s.winner, 'draw')
  // Reuse one synthetic score sheet to exercise bounded retention only.
  for (let i = 0; i < 26; i++)
    p = updateProfile(p, { type: 'settle', match: { ...g, runId: 'fixed-' + i } }, now)
  assert.equal(p.stats.games, 26)
  assert.equal(p.stats.draws, 26)
  assert.equal(p.stats.maps.length, 1)
  assert.equal(p.stats.roles.length, 1)
  assert.equal(p.matches.length, 24)
  assert.equal(p.matches[0].xp, 120)
  assert.equal(p.matches[0].id, 'fixed-25')
  assert.equal(p.matches.at(-1)?.id, 'fixed-2')
  assert.equal(Object.values(p.usage)[0].draws, 26)
  assert.ok(JSON.stringify(p).length < 13500)
})
test('旧护照迁移保留实际积累，不推测历史胜率。旧存档首次恢复后有稳定的对局编号', () => {
  const legacy = {
    ...emptyPassport(),
    played: 6,
    miles: 145,
    roles: ['swift'],
    boards: ['shanghai-night'],
    tickets: ['shanghai-runner'],
  }
  const migrated = checkedProfile(null, legacy, now)
  assert.equal(migrated.xp, 650)
  assert.equal(migrated.heroes.coins, 0)
  assert.equal(migrated.record.played, 6)
  assert.equal(migrated.record.miles, 145)
  assert.deepEqual(migrated.record.boards, ['shanghai-full'])
  assert.equal(migrated.stats.games, 0)
  assert.deepEqual(migrated.matches, [])
  assert.deepEqual(roundTrip(migrated), migrated)
  const map = cityBoard('shanghai')
  const g = fresh(map, map.settings, ['runner1'], 456)
  const raw = packSession({ ...g, runId: undefined })
  const first = resumeSession(raw)!
  assert.ok(first.runId)
  assert.equal(resumeSession(packSession(first))!.runId, first.runId)
})
test('损坏的条目只重置相应字段，昵称和藏品引用不会破坏本机进度', () => {
  const p = newProfile(now)
  const named = updateProfile(p, { type: 'name', name: '  末班车  ' }, now)
  assert.equal(named.name, '末班车')
  for (const name of ['', '   ', '\u0001', '过长'.repeat(7), 'abc\u202e123']) {
    assert.equal(updateProfile(named, { type: 'name', name }, now), named)
  }
  named.heroes.coins = 17
  named.heroes.dry = 99
  named.heroes.pity = -8
  named.items.avatarLook = '__proto__'
  named.items.owned = ['__proto__', 'lagoon', 'lagoon', 'constructor']
  named.items.lobbyLook = 'lagoon'
  named.items.equipped.frame = 'ice'
  named.items.equipped.die = 'lagoon'
  named.heroes.journal = [{ id: 'no', at: 9e15, number: 1, target: true, guaranteed: false, result: 'new' }]
  Object.assign(named.stats, { games: 1, wins: 3, draws: 10, maps: ['bad'], roles: ['constructor'] })
  const fixed = roundTrip(named)
  assert.equal(fixed.heroes.coins, 17)
  assert.equal(fixed.heroes.dry, 0)
  assert.equal(fixed.heroes.pity, 0)
  assert.equal(fixed.items.owned.length, basic.length + 1)
  assert.equal(fixed.items.avatarLook, '')
  assert.equal(fixed.items.lobbyLook, '')
  assert.equal(fixed.items.equipped.frame, 'plain')
  assert.equal(fixed.items.equipped.die, 'lagoon')
  assert.equal(fixed.heroes.journal.length, 0)
  assert.deepEqual(fixed.stats.roles, [])
  assert.deepEqual(fixed.stats.maps, [])
  assert.equal(fixed.stats.wins, 1)
  assert.equal(fixed.stats.draws, 0)
  assert.equal(levelOf(199).level, 1)
  assert.equal(levelOf(200).level, 2)
  assert.equal(levelOf(1000).title, '站台常客')
  assert.equal(levelOf(20000).title, '轨道传奇')
})

test('只允许佩戴已解锁的称号，保留实际获奖局的荣誉与行动简报', () => {
  let p = newProfile(now)
  for (const title of ['第一班车', '站台常客', '未知称号'])
    assert.equal(updateProfile(p, { type: 'title', title }, now), p)
  p = updateProfile(p, { type: 'settle', match: result() }, now)
  p = updateProfile(p, { type: 'title', title: '第一班车' }, now)
  assert.equal(p.title, '第一班车')
  assert.equal(p.matches[0].actions?.stops, 18)
  assert.equal(p.matches[0].actions?.escapes, 1)
  assert.ok(p.matches[0].badges?.includes('第一班车'))
  p = roundTrip(updateProfile(p, { type: 'settle', match: result() }, now))
  assert.equal(p.matches[0].badges?.length, 0)
  assert.ok(p.matches[1].badges?.includes('第一班车'))
  assert.equal(p.title, '第一班车')
  assert.equal(updateProfile(p, { type: 'title', title: '' }, now).title, '')
  assert.equal(roundTrip({ ...p, title: '轨道传奇' }).title, '')
  assert.equal(updateProfile({ ...p, xp: 1000 }, { type: 'title', title: '站台常客' }, now).title, '站台常客')
})

test('生涯备份只带公开摘要，不含对局、移动轨迹或隐藏点位，拒绝不完整的外部文件', async () => {
  const { backupData, parseBackup, maxBackupBytes } = await import('../src/ui/hub/profileTransfer')
  let p = newProfile(now)
  const match = result(['runner1'], 'wuhan')
  p = updateProfile(p, { type: 'settle', match }, now)
  p = updateProfile(
    p,
    { type: 'recruit', banner: 'beacon', count: 1, expectedTotal: p.heroes.total },
    now,
    last,
  )
  p = updateProfile(p, { type: 'claim' }, now)
  const text = backupData(p, now)
  const loaded = parseBackup(text)
  assert.ok(loaded)
  assert.deepEqual(loaded.profile, roundTrip(p))
  assert.deepEqual(
    updateProfile(newProfile(now), { type: 'restore', profile: loaded.profile }, now),
    loaded.profile,
  )
  assert.ok(!/"(seed|history|station|intel|sightings|players|hand|pending)"/.test(text))
  assert.ok(!text.includes(match.s.players[0].station))
  const incomplete = JSON.parse(text)
  delete incomplete.profile.items
  for (const src of [
    JSON.stringify(incomplete),
    '',
    '{}',
    'not a file',
    text.slice(0, -7),
    ' '.repeat(maxBackupBytes + 1),
    JSON.stringify(match),
  ]) {
    assert.equal(parseBackup(src), null)
  }
})

test('旧版余额、战绩和结算明细一起换算，刷新或再次导入都不会重复放大', async () => {
  const { backupData, parseBackup } = await import('../src/ui/hub/profileTransfer')
  const p = updateProfile(newProfile(now), { type: 'settle', match: result() }, now)
  p.heroes.coins = 37
  p.heroes.tickets = 14
  p.matches[0].coins = 6
  p.matches[0].payouts!.coins = 6
  p.day.purchases = { manuals: 2 }
  p.items.owned.push('tracker')
  p.items.avatarLook = 'tracker'
  p.items.equipped.avatar = 'portrait-hound'
  for (const version of [3, 4] as const) {
    const old = { ...p, version }
    const text = JSON.stringify({ at: now, format: 'midnight-trace-career-v' + version, profile: old })
    const current = checkedProfile(old, emptyPassport(), now)
    const factor = version === 4 ? 10 : 100
    assert.equal(current.version, 5)
    assert.deepEqual(current.heroes, { ...old.heroes, coins: 37 * factor })
    assert.deepEqual(current.matches[0], {
      ...old.matches[0],
      coins: 6 * factor,
      payouts: { ...old.matches[0].payouts, coins: 6 * factor },
    })
    assert.equal(current.items.avatarLook, 'tracker')
    assert.deepEqual(current.day.purchases, { manuals: 2 })
    assert.deepEqual(roundTrip(current), current)
    assert.deepEqual(parseBackup(text)?.profile, current)
    assert.deepEqual(parseBackup(backupData(current, now))?.profile, current)
    assert.equal(parseBackup(text.replace('career-v' + version, 'career-v5')), null)
    for (const coins of [-1, 1.5, Number.MAX_SAFE_INTEGER]) {
      const invalid = { ...old, heroes: { ...old.heroes, coins } }
      assert.equal(checkedProfile(invalid, emptyPassport(), now).heroes.coins, 0)
      assert.equal(parseBackup(JSON.stringify({ ...JSON.parse(text), profile: invalid })), null)
    }
  }
})

test('3.5 未开始的欢迎包升级为两张 B 卡，已游玩档的卡、皮肤、材料和保底只迁移一次', () => {
  const old = newProfile(now)
  const ids = [...roleIds('runner').slice(0, 5), ...roleIds('hunter').slice(0, 5), 'lynx', 'engineer', 'lens']
  const units = Object.fromEntries(ids.map((id) => [id, baseUnit(id)]))
  const legacy = {
    ...old,
    version: 2 as const,
    items: {
      ...old.items,
      passes: 10,
      pieces: 0,
      total: 0,
      pity: 0,
      rarePity: 0,
      owned: [...basic, 'courier', 'tracker'],
    },
    heroes: { ...old.heroes, units, tickets: 10, misses: { runner: 0, hunter: 0 } },
  }
  const load = () => checkedProfile(legacy, emptyPassport(), now)
  assert.deepEqual(load(), old)
  legacy.xp = 20
  delete legacy.story.course
  legacy.story.lesson = 4
  legacy.items.skins.swift = 'courier'
  legacy.items.pity = 21
  legacy.items.rarePity = 6
  legacy.items.pieces = 40
  legacy.heroes.misses.runner = 1
  units.lucky.level = 5
  units.lucky.copies = 2
  const revised = load()
  assert.ok(ids.every((id) => revised.heroes.units[id]))
  assert.equal(revised.items.lobbyLook, 'courier')
  assert.equal(revised.heroes.coins, 1400)
  assert.equal(revised.heroes.pity, 22)
  assert.equal(revised.heroes.dry, 7)
  assert.equal(revised.heroes.units.lucky?.level, 5)
  assert.equal(revised.heroes.units.lucky?.copies, 2)
  assert.equal(revised.heroes.manuals, old.heroes.manuals)
  assert.equal(revised.heroes.chips, old.heroes.chips)
  assert.deepEqual(roundTrip(revised), revised)
})

test('four dice are for sale while every decorative frame and the other four dice require a permanent achievement', () => {
  const p = newProfile(now)
  const loot = quests(p, 'road').flatMap((q) => q.cosmetic ?? [])
  const dice = collection.filter((t) => t.kind === 'die' && t.grade !== '基础')
  const frames = collection.filter((t) => t.kind === 'frame' && t.grade !== '基础')
  assert.equal(loot.length, 13)
  assert.equal(new Set(loot).size, 13)
  assert.equal(dice.filter((t) => storePrice(t) > 0).length, 4)
  assert.equal(dice.filter((t) => loot.includes(t.id)).length, 4)
  assert.equal(frames.length, 9)
  assert.ok(frames.every((t) => loot.includes(t.id)))
  p.heroes.coins = 1000000
  for (const id of loot) {
    assert.equal(storePrice(byId[id]), 0)
    assert.equal(updateProfile(p, { type: 'swap', id }, now), p)
    assert.equal(updateProfile(p, { type: 'wear', id }, now), p)
  }
  assert.equal(updateProfile(p, { type: 'claim', group: 'road' }, now), p)
})
test('previously claimed achievements are backfilled once without spending coins or removing equipped purchases', () => {
  const p = newProfile(now)
  p.road = quests(p, 'road').map((q) => q.id)
  p.items.owned.push('platform', 'prism', 'jade', 'tide', 'petal')
  Object.assign(p.items.equipped, { die: 'jade', frame: 'prism', scene: 'petal' })
  p.heroes.coins = 210
  const loaded = roundTrip(p)
  for (const q of quests(p, 'road'))
    if (q.cosmetic) assert.equal(loaded.items.owned.filter((id) => id === q.cosmetic).length, 1)
  assert.deepEqual(loaded.items.equipped, p.items.equipped)
  assert.deepEqual(loaded.heroes, p.heroes)
  assert.deepEqual(roundTrip(loaded), loaded)
})
