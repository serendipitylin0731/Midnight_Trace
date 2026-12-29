import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { cityBoard, boards, scaleOf } from '../src/maps/catalog'
import { castSkill, roll, useCard, move, probe, visiblePlayers } from '../src/game/engine'
import { roles } from '../src/game/roles'
import { score } from '../src/game/score'
import { scanBlock, footprint, scanBreakdown } from '../src/game/intel'
import { transmissions } from '../src/ui/hub/transmissions'
import { cityScene } from '../src/ui/hub/cities'
import { instructions, trainingBoard, itinerary } from '../src/ui/hub/training'
import { fresh, packSession, resumeSession } from '../src/ui/session'
import { newProfile, updateProfile } from '../src/ui/hub/progress'
import { backupData, parseBackup } from '../src/ui/hub/profileTransfer'
import {
  chapters,
  checkedStory,
  frontier,
  objectives,
  prizeFor,
  repeatDrops,
  stages,
  storyStars,
  validStage,
  unlocked,
  settleStage,
  lessonDropChance,
  trainingPrize,
  tutorialParts,
} from '../src/ui/hub/campaign'
import { validSave } from '../src/ui/saves'
import { baseUnit } from '../src/ui/hub/heroes'
import { startStage, layout, conditions } from '../src/ui/hub/endgame'
import { distance } from '../src/game/rail'
import { cards } from '../src/game/cards'
import { matchReward } from '../src/ui/hub/progress'
import { materials, stockEntries, supply } from '../src/ui/hub/materials'
import { newHeroes, todayChips, heroIds, lessonHeroes } from '../src/ui/hub/heroes'
const now = Date.now()

test('八个短练习分别用正式行动结算，验票只需经过，联络必须停站', () => {
  for (let part = 0; part < tutorialParts; part++) {
    let s = roll(trainingBoard(part))
    if (part === 3) s = castSkill(s)
    if (part === 4) s = useCard(s, 'decoy')
    if (part === 5) {
      assert.ok(!visiblePlayers(s, 'hunter').some((p) => p.side === 'runner'))
      assert.equal(s.sightings.runner1.station, '豫园')
      s = probe(s, { kind: 'focus', center: '南京东路' })
      assert.equal(s.intel.reports[0].count, 1)
      assert.equal(s.intel.energy, 3)
      assert.equal(s.points, 1)
    }
    const route = itinerary(s, part)
    assert.ok(route, '0-' + (part + 1))
    const end = move(s, route)
    const actor = end.players[s.turn]
    assert.equal(actor.station, route.to)
    if (part === 0) assert.equal(route.cost, 1)
    if (part === 1) assert.deepEqual(actor.visits, ['豫园'])
    if (part === 2) assert.deepEqual([route.cost, actor.stats.changes], [3, 1])
    if (part === 3) assert.ok(actor.hidden && s.cast)
    if (part === 4) assert.equal(end.intel.echoes[0].station, '南京东路')
    if (part === 5) assert.ok(end.players[0].captured && actor.stats.catches === 1)
    if (part === 6) assert.ok(actor.ticket && !end.ops.checkpoints.includes(actor.station))
  }
})
test('教学末段以 2/3 多数撤离结算，奖励总量延续旧版并迁移进度', () => {
  const last = roll(trainingBoard(7))
  const finish = move(last, itinerary(last, 7)!)
  assert.equal(finish.winner, 'runner')
  assert.equal(score(finish).grade, '多数突围')
  assert.equal(finish.exits.includes('花桥'), false)
  let p = newProfile(now)
  assert.equal(instructions.length, tutorialParts)
  assert.equal(frontier(p.story), undefined)
  for (const [part, list] of instructions.entries()) {
    assert.equal(list.at(-1)?.action, 'done')
    assert.equal(updateProfile(p, { type: 'lesson', part: part + 1 }, now), p)
    p = updateProfile(p, { type: 'lesson', part }, now)
    assert.equal(p.story.lesson, part + 1)
    assert.equal(updateProfile(p, { type: 'lesson', part }, now), p)
  }
  assert.ok(unlocked(p.story, stages[0]))

  assert.equal(p.heroes.tickets, 7)
  assert.equal(p.heroes.chips, 4)
  assert.equal(p.heroes.coins, 160)
  assert.equal(p.stats.games, 0)
  assert.equal(p.matches.length, 0)
  assert.deepEqual(
    lessonHeroes.map((id) => roles[id].rank),
    ['A', 'A', 'A', 'A'],
  )
  assert.equal(Object.keys(p.heroes.units).length, 6)
  for (const id of lessonHeroes) assert.equal(p.heroes.units[id]?.level, 1)
  assert.equal(lessonHeroes.filter((id) => roles[id].side === 'runner').length, 2)
  assert.deepEqual(parseBackup(backupData(p, now))?.profile, p)
  const old = JSON.parse(backupData(p, now))
  old.profile.story = { lesson: 4, flags: { '1-1': 1 } }
  assert.equal(parseBackup(JSON.stringify(old))?.profile.story.flags['1-1'], 1)
  assert.equal(checkedStory({ lesson: 2, flags: {} }).lesson, 4)
  assert.equal(checkedStory({ lesson: 2, flags: {}, course: 2 }).lesson, 2)
})
test('七章五十六个残局覆盖全地图及全部特员，每章两种视角，章末为大型战场', () => {
  assert.equal(chapters.length, 8)
  assert.equal(stages.length, 56)
  assert.equal(new Set(stages.map((t) => t.title)).size, 56)
  assert.equal(new Set(stages.map((t) => t.city)).size, boards.length)
  assert.equal(new Set(boards.map(({ board: m }) => cityScene(m.id).file)).size, boards.length)
  assert.deepEqual(new Set(stages.flatMap((t) => t.options)), new Set(heroIds))
  for (let i = 1; i <= 7; i++) {
    const chapter = stages.filter((t) => t.chapter === i)
    assert.equal(chapter.length, 8)
    assert.equal(chapter.filter((t) => t.side === 'runner').length, 4)
    const boss = chapter[7]
    assert.equal(boss.finale, true)
    assert.equal(scaleOf(cityBoard(boss.city)), '大型')
    assert.ok(chapter.slice(0, 7).every((t) => t.rounds < boss.rounds))
  }
})
test('每个残局从独立部署的接管回合开始，所有推荐人选及回放均有效', () => {
  let count = 0
  for (const t of stages) {
    const map = cityBoard(t.city)
    assert.ok(existsSync('public/' + cityScene(map.id).file))
    assert.ok(map.exits.includes(t.gate))
    assert.ok(t.options.length >= 3 && new Set(t.options).size === t.options.length)
    assert.equal(new Set(t.goals.map((g) => g.text)).size, 3)
    for (const id of t.options) {
      const session = startStage(t, id, { [id]: baseUnit(id) }, 27123)
      const { s } = session
      const actor = s.players[s.turn]
      assert.equal(s.round, s.settings.rounds - t.rounds + 1)
      assert.ok(s.round > 1)
      assert.equal(actor.id, session.humans[0])
      assert.equal(actor.role, id)
      assert.equal(actor.ability, id)
      assert.equal(actor.side, t.side)
      assert.deepEqual(actor.hand, conditions[t.scene].hand)
      assert.ok(actor.hand.every((c) => ['both', actor.side].includes(cards[c].side)))
      assert.equal(new Set(s.players.map((p) => p.station)).size, s.players.length)
      assert.equal(new Set(s.players.map((p) => p.role)).size, s.players.length)
      assert.equal(
        s.logs.some((l) => l.text.includes('追逃开始')),
        false,
      )
      assert.ok(validSave(session, s.map), t.id)
      assert.equal(validStage(session), t)
      const goals = objectives(session)
      assert.equal(goals.length, 3)
      assert.ok(
        goals.every((v) => !v.done),
        t.id + ' has unearned stars at handover',
      )
      if (goals.some((g) => g.text === '全队无人被捕')) assert.ok(!s.players.some((p) => p.captured), t.id)
      const available = s.players.filter((p) => p.side === 'runner' && !p.captured)
      if (t.contract === 'seal') assert.ok(!available.some((p) => p.escaped), t.id)
      if (t.contract === 'escort') assert.ok(available.length >= 2, t.id)
      if (t.scene === 'trace') {
        const center = layout(t).clue
        assert.equal(scanBlock({ ...s, phase: 'move', points: 2 }, 'focus', center), '', t.id + ' ' + id)
        const area = footprint(s, { kind: 'focus', center })
        assert.ok(area)
        assert.equal(scanBreakdown(s, area).decoys, 1)
      }
      const resumed = resumeSession(packSession(session))
      assert.equal(resumed?.stage, t.id)
      assert.deepEqual(resumed?.history, session.history)
      assert.equal(objectives(session).length, 3)
      assert.ok(!objectives(session)[0].done)
      assert.equal(
        visiblePlayers(s, 'hunter').some((p) => p.side === 'runner'),
        t.scene === 'blackout',
      )
      count++
    }
    const second = startStage(t, t.options[1], { [t.options[1]]: baseUnit(t.options[1]) }, 14)
    const a = layout(t)
    assert.equal(a.routes.length, map.settings.runners)
    for (const [i, r] of a.routes.entries()) {
      const p = second.s.players[i]
      if (p.escaped || p.captured) continue
      assert.ok(second.s.exits.includes(r.route[0]))
      assert.equal(p.station, r.route.at(-1))
      for (let n = 1; n < r.route.length; n++) assert.equal(distance(map, r.route[n], r.route[n - 1]), 1)
      assert.ok(r.cost <= t.rounds * Math.ceil(map.settings.runnerDie / 2) + 2, t.id)
      if (p.visits.length !== (map.settings.contacts ?? 1)) {
        assert.equal(p.visits.length + 1, map.settings.contacts)
        assert.ok(
          r.route.some((v) => a.meetings.includes(v) && p.visits.every((k) => distance(map, v, k) >= a.gap)),
        )
      }
      if (map.mode === 'relay' && !p.ticket)
        assert.ok(r.route.some((v) => second.s.ops.checkpoints.includes(v)))
    }
  }
  assert.equal(count, 175)
})
test('重访奖励与公示概率逐点一致，覆盖四十种材料，每次至多掉落一件', () => {
  const seen = new Set<string>()
  for (const t of stages) {
    const drops = repeatDrops(t)
    assert.equal(new Set(drops.map((d) => d.id)).size, drops.length)
    const expected = (t.chapter <= 2 ? 55 : t.chapter <= 4 ? 60 : 65) + (t.finale ? 20 : 0)
    assert.equal(
      drops.reduce((n, d) => n + d.chance, 0),
      expected,
    )
    const counts = new Map<string, number>()
    for (let roll = 0; roll < 100; roll++) {
      const reward = prizeFor(t, false, roll)
      assert.equal(reward.coins, t.finale ? 40 : 20)
      assert.equal(reward.tickets + reward.chips + reward.manuals, 0)
      const entries = stockEntries(reward.stock)
      assert.ok(entries.length <= 1)
      for (const [id, n] of entries) {
        assert.equal(n, 1)
        counts.set(id, (counts.get(id) ?? 0) + 1)
        seen.add(id)
      }
    }
    assert.deepEqual(counts, new Map(drops.map(({ id, chance }) => [id, chance])))
    if (t.chapter < 6 && !(t.chapter === 5 && t.finale))
      assert.ok(drops.every(({ id }) => !id.endsWith('-4')))
  }
  assert.deepEqual(seen, new Set(materials.map(({ id }) => id)))
  for (let part = 0; part < tutorialParts; part++) {
    const [id] = stockEntries(trainingPrize(part).stock)[0]
    assert.deepEqual(trainingPrize(part, false, lessonDropChance - 1).stock, { [id]: 1 })
    assert.deepEqual(trainingPrize(part, false, lessonDropChance).stock, {})
    assert.deepEqual(trainingPrize(part, false).stock, {})
  }
})
test('首通发券、币和材料，补星和重访按对局标识掉落，未达主目标或锁定关卡不发', () => {
  const t = stages[0],
    h = newHeroes(),
    story = { lesson: tutorialParts, flags: {} }
  const game = startStage(t, t.options[0], h.units, 15)
  const ending = { ...game.s, phase: 'end' as const, winner: 'hunter' as const }
  game.s = ending
  const fail = settleStage(story, h, game)
  assert.equal(fail.report?.earned, 0)
  assert.equal(fail.heroes, h)
  const p0 = newProfile(now)
  p0.story = story
  const f = updateProfile(p0, { type: 'settle', match: game }, now)
  assert.deepEqual(f.heroes, h)
  assert.equal(f.xp, 0)
  ending.players[0].escaped = true
  ending.players[0].retiredAt = ending.settings.rounds
  ending.players[1].captured = true
  const first = settleStage(story, h, game)
  assert.deepEqual(first.heroes, supply(h, prizeFor(t, true)))
  assert.equal(first.report?.added, 1)
  assert.equal(storyStars(first.story), 1)
  for (const s of stages) {
    const value = prizeFor(s, true)
    assert.ok(value.tickets && value.coins && value.chips && value.manuals && Object.keys(value.stock).length)
    assert.deepEqual(prizeFor(s, false), {
      tickets: 0,
      manuals: 0,
      chips: 0,
      coins: s.finale ? 40 : 20,
      stock: {},
    })
  }
  const settled = updateProfile(p0, { type: 'settle', match: game }, now)
  assert.equal(updateProfile(settled, { type: 'settle', match: game }, now), settled)
  assert.equal(settled.day.stats.openGames, 0)
  assert.deepEqual(settled.matches[0].payouts, prizeFor(t, true))
  assert.equal(frontier(first.story), stages[1])
  ending.players[0].stats.skills = 1
  ending.players[1].captured = false
  const replay = { ...game, runId: 'reward-1' }
  const extra = settleStage(first.story, first.heroes, replay)
  assert.equal(extra.report?.added, 6)
  assert.equal(storyStars(extra.story), 3)
  assert.deepEqual(extra.heroes, supply(first.heroes, { coins: 20, stock: { 'speed-1': 1 } }))
  assert.deepEqual(settleStage(first.story, first.heroes, replay), extra)
  assert.deepEqual(
    settleStage(first.story, first.heroes, replay, false).heroes,
    supply(first.heroes, { coins: 20 }),
  )
  assert.deepEqual(settleStage(story, h, replay, false).heroes, first.heroes)
  const again = settleStage(extra.story, extra.heroes, { ...game, runId: 'reward-2' })
  assert.deepEqual(again.heroes, supply(extra.heroes, { coins: 20 }))
  assert.equal(again.report?.added, 0)
  assert.equal(again.story, extra.story)
  assert.equal(settleStage({ lesson: 3, flags: {} }, h, game).heroes, h)
  assert.equal(settleStage(story, h, { ...game, stage: undefined }).heroes, h)
  assert.deepEqual(checkedStory({ lesson: 4, flags: { '1-1': 8, '1-2': 2, '99-99': 1 } }).flags, {})
  assert.equal(checkedStory(first.story).flags[t.id], 1)
  assert.ok(!validStage({ ...game, humans: ['hunter1'] }))
})
test('自由对局奖励随线网规模及胜负变化，观战和投降不发放，专精只计一席', () => {
  const amounts: number[] = []
  for (const city of ['徐州', '苏州', '上海']) {
    const map = cityBoard(city)
    const g = fresh(map, map.settings, ['runner1'], 83)
    const win = matchReward(g, 'win', 0)
    const lose = matchReward(g, 'loss', 1)
    const draw = matchReward(g, 'draw', 2)
    assert.ok(win.coins > draw.coins && draw.coins > lose.coins)
    assert.equal(win.tickets, 0)
    assert.deepEqual([win.chips, lose.chips, draw.chips], [2, 1, 0])
    amounts.push(win.coins)
    const p = newProfile(now)
    g.s.phase = 'end'
    g.s.winner = 'hunter'
    assert.equal(updateProfile(p, { type: 'settle', match: { ...g, humans: [] } }, now), p)
    assert.equal(updateProfile(p, { type: 'settle', match: { ...g, surrendered: 'runner' } }, now), p)
    const first = updateProfile(p, { type: 'settle', match: g }, now)
    assert.equal(first.heroes.chips, 2)
    assert.equal(first.day.stats.openGames, 1)
    assert.equal(first.heroes.tickets, p.heroes.tickets)
    const next = updateProfile(first, { type: 'settle', match: { ...g, runId: 'b' } }, now)
    assert.equal(next.heroes.chips, 3)
    const later = updateProfile(next, { type: 'settle', match: { ...g, runId: 'd' } }, now + 86400000)
    assert.equal(later.heroes.chips, 5)
    assert.equal(todayChips(later.day.stats.openGames).left, 1)
    assert.equal(later.day.stats.games, 1)
  }
  assert.ok(amounts[2] > amounts[1] && amounts[1] > amounts[0])
})
test('每章具有不同的开场和尾声，通信使用现有特员，文字中不添加真实城名', () => {
  assert.equal(transmissions.length, chapters.length)
  const seen = new Set<string>()
  for (const chat of transmissions.flat()) {
    assert.equal(chat.voices.length, 2)
    assert.ok(roles[chat.voices[0]] && roles[chat.voices[1]] && chat.voices[0] !== chat.voices[1])
    assert.ok(chat.lines.length >= 2 && chat.lines.every((line) => line.trim()))
    assert.ok(!seen.has(chat.title))
    seen.add(chat.title)
    for (const { board } of boards)
      assert.equal(
        [chat.title, ...chat.lines].some((s) => s.includes(board.name)),
        false,
      )
  }
})

import { availableCrew, chapterOpen, onDuty } from '../src/ui/hub/campaign'
test('所有关卡的推荐、自由替换和专属组织都执行持有检查，赠送的六人可完成所有出战要求', () => {
  const free = newHeroes(lessonHeroes)
  const all = newHeroes(heroIds)
  let restricted = 0
  for (const t of stages) {
    if (t.organization) restricted++
    const options = availableCrew(t, free.units)
    assert.ok(options.length > 0, t.id)
    assert.ok(t.options.every((id) => onDuty(t, id)))
    assert.ok(availableCrew(t, all.units).length === (t.organization ? 5 : 25))
    const custom = availableCrew(t, all.units).find((id) => !t.options.includes(id))!
    assert.ok(custom)
    const game = startStage(t, custom, all.units, 46)
    assert.equal(validStage(game), t)
    assert.equal(game.s.players[game.s.turn].role, custom)
    assert.equal(new Set(game.s.players.map((p) => p.role)).size, game.s.players.length)
    assert.throws(() => startStage(t, custom, {}, 46))
    assert.throws(() => startStage(t, t.options[0], {}, 46))
    for (const id of heroIds.filter((id) => !onDuty(t, id)))
      assert.throws(() => startStage(t, id, all.units, 46))
    const tooNew = availableCrew(t, all.units).find((id) => !free.units[id])!
    const other = startStage(t, tooNew, all.units, 46)
    other.s.winner = t.side
    other.s.phase = 'end'
    assert.equal(
      settleStage(
        { lesson: tutorialParts, flags: Object.fromEntries(stages.map((s) => [s.id, 1])) },
        free,
        other,
      ).report,
      undefined,
    )
  }
  assert.equal(restricted, 6)
})
test('逐章检查前序通关，旧版的孤立通关标志不能泄露后续剧情', () => {
  const s = { lesson: 3, flags: { '1-8': 1, '2-1': 1, '2-8': 1, '7-8': 1 } as Record<string, number> }
  assert.ok(chapterOpen(s, 0))
  assert.ok(!chapterOpen(s, 1))
  s.lesson = tutorialParts
  assert.ok(chapterOpen(s, 1))
  assert.ok(!chapterOpen(s, 2))
  assert.ok(!unlocked(s, stages[8]))
  for (const stage of stages.filter((t) => t.chapter === 1)) s.flags[stage.id] = 1
  assert.ok(chapterOpen(s, 2))
  assert.ok(unlocked(s, stages[8]))
  assert.ok(!chapterOpen(s, 3))
  assert.ok(!chapterOpen(s, 7))
})
