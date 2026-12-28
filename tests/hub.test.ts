import test from 'node:test'
import assert from 'node:assert/strict'
import { cityBoard } from '../src/maps/catalog'
import { score } from '../src/game/score'
import { emptyPassport } from '../src/ui/passport'
import { fresh, packSession, resumeSession } from '../src/ui/session'
import {
  basic,
  byId,
  chances,
  changeItem,
  collection,
  featured,
  initialItems,
  redeem,
  toStar,
  type Inventory,
} from '../src/ui/hub/collection'
import { checkedProfile } from '../src/ui/hub/profileStore'
import {
  levelOf,
  newProfile,
  periodKeys,
  quests,
  ready,
  unclaimed,
  updateProfile,
  type Profile,
} from '../src/ui/hub/progress'

const day = (date: number, hour = 9) => new Date(2026, 11, date, hour).getTime()
const now = day(28)
const last = () => 0.999
const roundTrip = (p: Profile) => checkedProfile(JSON.parse(JSON.stringify(p)), emptyPassport(), now)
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

test('收藏目录、初始装扮、寻访池和战斗角色解锁相互独立', () => {
  assert.equal(collection.length, 75)
  assert.equal(new Set(collection.map((t) => t.id)).size, collection.length)
  assert.equal(basic.length, 7)
  assert.equal(featured.length, 4)
  assert.equal(collection.filter((t) => t.grade === 'SR').length, 16)
  assert.equal(collection.filter((t) => t.grade === 'R').length, 48)
  assert.equal(collection.filter((t) => t.kind === 'avatar').length, 50)
  const items = initialItems()
  assert.equal(items.passes, 10)
  for (const [kind, id] of Object.entries(items.equipped)) {
    assert.ok(items.owned.includes(id))
    assert.equal(byId[id].kind, kind)
  }
  assert.ok(!items.owned.includes(items.wish))
  assert.deepEqual(chances(items), { SSR: 3, SR: 17, R: 80 })
  assert.equal(toStar(items), 10)
})
test('十连与逐次单抽结算相同，首个 SSR 与后续保底均可更换心愿', () => {
  const start = { ...initialItems(), passes: 70 }
  const ten = redeem(start, 10, now, last)
  let single: Inventory = start
  for (let i = 0; i < 9; i++) single = redeem(single, 1, now, last)
  assert.equal(toStar(single), 1)
  assert.deepEqual(chances(single), { SSR: 100, SR: 0, R: 0 })
  assert.deepEqual(redeem(single, 1, now, last), ten)
  assert.equal(ten.journal[0].id, start.wish)
  assert.equal(ten.journal[0].refunded, 0)
  assert.equal(ten.pieces, 8 * 5)
  assert.equal(ten.passes, 60)
  assert.equal(ten.owned.length, start.owned.length + 2)
  assert.equal(start.owned.length, basic.length)
  assert.equal(start.journal.length, 0)
  const switched = changeItem(single, 'wish', 'petal')
  assert.equal(toStar(switched), 1)
  const first = redeem(switched, 1, now, last)
  assert.equal(first.journal[0].id, 'petal')
  assert.equal(toStar(first), 40)
  let items = first
  for (let i = 0; i < 3; i++) items = redeem(items, 10, now, last)
  for (let i = 0; i < 9; i++) items = redeem(items, 1, now, last)
  assert.deepEqual(chances(items), { SSR: 100, SR: 0, R: 0 })
  items = redeem(items, 1, now, last)
  assert.equal(items.journal[0].id, 'petal')
  assert.equal(items.journal[0].refunded, 100)
  assert.equal(toStar(items), 40)
  assert.equal(items.rarePity, 0)
  items = redeem(items, 10, now, last)
  assert.equal(items.journal.length, 50)
  assert.equal(items.journal.at(-1)?.number, 11)
  assert.equal(items.journal[0].number, 60)
  assert.equal(items.journal[0].refunded, 20)
  assert.deepEqual(roundTrip({ ...newProfile(now), items }).items, items)
})
test('概率边界、提前命中、十抽 SR 和无余额保护', () => {
  const start = initialItems()
  for (const [chance, rarity] of [
    [0, 'SSR'],
    [0.02999, 'SSR'],
    [0.03, 'SR'],
    [0.19999, 'SR'],
    [0.2, 'R'],
    [0.999, 'R'],
  ] as const) {
    const draw = redeem(start, 1, now, () => chance)
    assert.equal(byId[draw.journal[0].id].grade, rarity)
  }
  const early = redeem(start, 1, now, () => 0)
  assert.equal(toStar(early), 40)
  let p = early
  for (let i = 0; i < 9; i++) p = redeem(p, 1, now, last)
  assert.deepEqual(chances(p), { SSR: 3, SR: 97, R: 0 })
  assert.equal(
    redeem(p, 1, now, () => {
      throw Error('券不足时不应抽取')
    }),
    p,
  )
  const extra = { ...p, passes: 1 }
  assert.equal(byId[redeem(extra, 1, now, last).journal[0].id].grade, 'SR')
  assert.equal(byId[redeem(extra, 1, now, () => 0).journal[0].id].grade, 'SSR')
  assert.equal(redeem(extra, 10, now), extra)
  assert.equal(redeem(start, 0 as 1, now), start)
})
test('星屑兑换验证余额与所有权，装备只更新对应位置', () => {
  const start = initialItems()
  assert.equal(changeItem(start, 'swap', 'petal'), start)
  assert.equal(changeItem(start, 'wear', 'lagoon'), start)
  assert.equal(changeItem(start, 'wish', 'lagoon'), start)
  assert.equal(changeItem(start, 'wear', 'constructor'), start)
  const items = { ...start, pieces: 261 }
  const background = changeItem(items, 'swap', 'petal')
  assert.equal(background.pieces, 61)
  assert.equal(changeItem(background, 'swap', 'petal'), background)
  const blue = changeItem(background, 'swap', 'lagoon')
  assert.equal(blue.pieces, 1)
  const worn = changeItem(blue, 'wear', 'lagoon')
  assert.deepEqual(worn.equipped, { ...start.equipped, die: 'lagoon' })
  assert.equal(blue.equipped.die, start.equipped.die)
  assert.equal(changeItem(worn, 'wear', 'lagoon'), worn)
  assert.equal(worn.total, 0)
  assert.equal(toStar(worn), 10)
})
test('每日、每周和成长任务可单领与一键领取，同一奖励只发一次', () => {
  let p = newProfile(now)
  assert.deepEqual(
    unclaimed(p).map((q) => q.id),
    ['day-check'],
  )
  assert.deepEqual([quests(p, 'day').length, quests(p, 'week').length, quests(p, 'road').length], [5, 6, 14])
  const claim = { type: 'claim', group: 'day', id: 'day-check', period: p.day.key } as const
  p = updateProfile(p, claim, now)
  assert.equal(p.items.passes, 11)
  assert.equal(p.xp, 20)
  assert.equal(updateProfile(p, claim, now), p)
  assert.equal(updateProfile(p, { type: 'claim', id: 'day-bonus' }, now), p)
  assert.equal(
    updateProfile(p, { type: 'draw', count: 1, wish: 'violet', expectedTotal: p.items.total }, now),
    p,
  )
  const pull = { type: 'draw', count: 1, wish: p.items.wish, expectedTotal: p.items.total } as const
  p = updateProfile(p, pull, now, last)
  assert.equal(updateProfile(p, pull, now, last), p, 'a stale draw must not charge the updated account')
  p = updateProfile(p, { type: 'wear', id: 'tracker' }, now)
  assert.deepEqual(
    unclaimed(p).map((q) => q.id),
    ['road-draw', 'road-wear'],
  )
  p = updateProfile(p, { type: 'claim' }, now)
  assert.equal(p.items.passes, 12)
  assert.equal(p.xp, 80)
  assert.equal(unclaimed(p).length, 0)
  assert.equal(updateProfile(p, { type: 'claim' }, now), p)
  assert.deepEqual(roundTrip(p), p)
})
test('按本地自然日和周一换期，跨年补发已完成的奖励，不倒退或重复发放', () => {
  const p = newProfile(day(28, 23))
  const next = updateProfile(p, { type: 'refresh' }, day(29, 0))
  assert.equal(next.items.passes, 11)
  assert.equal(next.week.stats.days, 2)
  assert.equal(next.week.key, p.week.key)
  assert.equal(
    updateProfile(next, { type: 'claim', id: 'day-check', period: p.day.key, group: 'day' }, day(29)),
    next,
  )
  assert.equal(updateProfile(next, { type: 'refresh' }, day(27)), next)
  const sunday = updateProfile(next, { type: 'refresh' }, day(34))
  assert.equal(sunday.week.stats.days, 3)
  assert.ok(quests(sunday, 'week').some(ready))
  const monday = updateProfile(sunday, { type: 'refresh' }, day(35, 0))
  assert.equal(monday.week.stats.days, 1)
  assert.equal(monday.week.key, p.week.key + 7)
  assert.equal(monday.day.key, monday.week.key)
  assert.equal(monday.items.passes, 10 + 3 + 2)
  assert.equal(monday.xp, 3 * 20 + 60)
  assert.equal(updateProfile(monday, { type: 'refresh' }, day(35)), monday)
  const rotated = new Set(Array.from({ length: 5 }, (_, i) => quests(newProfile(day(28 + i)), 'day')[2].id))
  assert.equal(rotated.size, 5)
  assert.equal(
    periodKeys(new Date(2026, 2, 9, 0).getTime()).day - periodKeys(new Date(2026, 2, 8, 1).getTime()).day,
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
  assert.equal(completed.items.passes, 11)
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
  assert.equal(quests(completed, 'day').filter(ready).length, 5)
  assert.equal(updateProfile(completed, done, now), completed)
  const persisted = roundTrip(completed)
  assert.deepEqual(persisted, completed)
  assert.equal(updateProfile(persisted, done, now), persisted)
  const nextDay = updateProfile(completed, { type: 'refresh' }, day(29))
  assert.equal(nextDay.items.passes, 17)
  assert.equal(nextDay.xp, 310)
  assert.deepEqual(
    unclaimed(nextDay).map((q) => q.id),
    ['day-check', 'road-start', 'road-escape'],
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
  assert.equal(p.items.passes, 11)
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
  assert.equal(p.items.passes, 12)
  assert.deepEqual(roundTrip(p), p)
})
test('同一种子新对局独立记分，委托票只在首次达成时多给两券和 50 经验', () => {
  const g = result(['runner1'], 'wuhan')
  const second = result(['runner1'], 'wuhan')
  assert.equal(g.seed, second.seed)
  assert.notEqual(g.runId, second.runId)
  const one = updateProfile(newProfile(now), { type: 'settle', match: g }, now)
  const two = updateProfile(one, { type: 'settle', match: second }, now)
  assert.deepEqual(one.record.newTickets, ['wuhan-runner'])
  assert.deepEqual(two.record.tickets, ['wuhan-runner'])
  assert.deepEqual(two.record.newTickets, [])
  assert.equal(one.items.passes, 13)
  assert.equal(two.items.passes, 14)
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
  assert.equal(migrated.items.passes, 10)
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
  named.items.passes = 17
  named.items.pieces = -10
  named.items.wish = '__proto__'
  named.items.owned = ['__proto__', 'lagoon', 'lagoon', 'constructor']
  named.items.equipped.star = 'lagoon'
  named.items.equipped.frame = 'ice'
  named.items.equipped.die = 'lagoon'
  named.items.journal = [{ id: 'lagoon', at: 9e15, number: 1, refunded: 123 }]
  Object.assign(named.stats, { games: 1, wins: 3, draws: 10, maps: ['bad'], roles: ['constructor'] })
  const fixed = roundTrip(named)
  assert.equal(fixed.items.passes, 17)
  assert.equal(fixed.items.pieces, 0)
  assert.equal(fixed.items.owned.length, 8)
  assert.equal(fixed.items.wish, 'sunrise')
  assert.equal(fixed.items.equipped.star, 'courier')
  assert.equal(fixed.items.equipped.frame, 'platform')
  assert.equal(fixed.items.equipped.die, 'lagoon')
  assert.equal(fixed.items.journal.length, 0)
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
    { type: 'draw', wish: p.items.wish, count: 10, expectedTotal: p.items.total },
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
