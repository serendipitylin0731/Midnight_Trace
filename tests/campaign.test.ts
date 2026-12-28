import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { cityBoard, boards } from '../src/maps/catalog'
import { castSkill, roll, useCard, move, decide, probe, visiblePlayers } from '../src/game/engine'
import { roles } from '../src/game/roles'
import { score } from '../src/game/score'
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
  stages,
  storyStars,
  validStage,
  unlocked,
  settleStage,
  tutorialParts,
} from '../src/ui/hub/campaign'
import { newHeroes, todayChips, trainingPlan, grantHero } from '../src/ui/hub/heroes'
const now = Date.now()

test('教学局面使用正式换乘费，打出换乘卡后合法到站完成联络', () => {
  const s = roll(trainingBoard(0))
  assert.equal(s.die, 2)
  assert.equal(itinerary(s, 0), undefined)
  assert.equal(itinerary({ ...s, points: 3 }, 0)?.cost, 3)
  const paid = useCard(s, 'transfer')
  const route = itinerary(paid, 0)!
  assert.equal(route.cost, 2)
  assert.equal(route.legs.length, 2)
  const end = move(paid, route)
  assert.deepEqual(end.players[0].visits, ['豫园'])
  assert.equal(end.players[0].stats.changes, 1)
})
test('教学的隐身、假人、机会站、探测和隐身拦截共用对局规则', () => {
  const s = useCard(castSkill(roll(trainingBoard(1))), 'decoy')
  assert.ok(s.cast)
  assert.equal(s.players[0].ready, 6)
  const stop = move(s, itinerary(s, 1)!)
  assert.equal(stop.phase, 'choice')
  assert.equal(stop.pending?.options.length, 3)
  for (let i = 0; i < 3; i++) {
    const end = decide(stop, i)
    assert.ok(end.players[0].hidden)
    assert.equal(end.intel.echoes[0].station, '南京东路')
    assert.equal(end.players[0].station, '豫园')
  }
  const prior = roll(trainingBoard(2))
  assert.equal(
    visiblePlayers(prior, 'hunter').some((p) => p.side === 'runner'),
    false,
  )
  const report = probe(prior, { kind: 'focus', center: '南京东路' })
  assert.equal(report.intel.reports[0].count, 1)
  assert.equal(report.intel.energy, 3)
  assert.equal(report.intel.next, 4)
  assert.equal(report.intel.ready.hunter1, 5)
  const follow = roll({ ...report, seed: 1 })
  const route = itinerary(follow, 2)!
  assert.equal(route.to, '南京东路')
  const captured = move(follow, route)
  assert.ok(captured.players[0].captured)
  assert.equal(captured.players[follow.turn].station, '豫园')
})
test('教学末段以 2/3 多数撤离结算，飞影卡和资源只发一次，按顺序开关', () => {
  const last = roll(trainingBoard(3))
  const finish = move(last, itinerary(last, 3)!)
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
  assert.equal(p.heroes.units.swift?.copies, 1)
  assert.equal(p.heroes.tickets, 15)
  assert.equal(p.stats.games, 0)
  assert.equal(p.matches.length, 0)
})
function sheet(i = 0) {
  const stage = stages[i],
    map = cityBoard(stage.city)
  const g = fresh(map, map.settings, [stage.side + '1'], 27123)
  g.stage = stage.id
  return g
}
test('主线 7 章横跨 21 幅完整地图，每关三目标可判定，阵营、英雄和背景均有效', () => {
  assert.equal(chapters.length, 8)
  assert.equal(stages.length, 21)
  assert.equal(new Set(stages.map((t) => t.reward)).size, 21)
  assert.equal(new Set(boards.map(({ board: m }) => cityScene(m.id).file)).size, boards.length)
  assert.equal(new Set(boards.map(({ board: m }) => m.title)).size, boards.length)
  assert.deepEqual(new Set(stages.map((t) => t.city)), new Set(boards.map((e) => e.board.name)))
  let story = checkedStory({ lesson: 4, flags: {} })
  let heroes = newHeroes()
  for (const [i, t] of stages.entries()) {
    const g = sheet(i),
      s = g.s
    assert.equal(frontier(story)?.id, t.id)
    assert.equal(t.chapter, Math.floor(i / 3) + 1)
    assert.equal(roles[t.reward].side, t.side)
    assert.ok(existsSync('public/' + cityScene(s.map.id).file))
    assert.equal(cityBoard(s.map.title), s.map)
    assert.equal(objectives(g).length, 3)
    assert.ok(unlocked(story, t))
    assert.equal(resumeSession(packSession(g))?.stage, t.id)
    if (i + 1 < stages.length) assert.ok(!unlocked(story, stages[i + 1]))
    // Synthetic score sheets exercise goal evaluation without playing a match.
    const index = s.players.findIndex((p) => p.id === t.side + '1')
    const actor = s.players[index]
    if (t.side === 'runner') s.players.filter((p) => p.side === 'runner').forEach((p) => (p.escaped = true))
    const track = s.map.lines.find((l) => l.service === 'orbit') ?? s.map.lines[0]
    g.history!.steps.push({
      turn: index,
      round: 1,
      stops: track.stops.slice(0, 8),
      lines: [track.id, s.map.lines[1].id],
    })
    if (s.map.mode === 'relay') actor.ticket = true
    actor.visits = s.meetings.slice(0, 1)
    actor.stats = {
      ...actor.stats,
      stops: 11,
      skills: 3,
      changes: 3,
      locks: 1,
      probes: 2,
      finds: 1,
      catches: 1,
      cards: 2,
    }
    s.phase = 'end'
    s.winner = t.side
    const result = settleStage(story, heroes, g)
    assert.equal(result.report?.earned, 7, t.id + ' ' + JSON.stringify(objectives(g)))
    assert.equal(result.report?.added, 7)
    assert.ok(result.heroes.units[t.reward])
    story = result.story
    heroes = result.heroes
  }
  assert.equal(storyStars(story), 63)
  assert.deepEqual(checkedStory(story), story)
})
test('加分须同局完成主目标，跨局只补新星，不重复给首通卡。普通局和已锁关没有主线奖励', () => {
  const g = sheet(),
    p = newProfile(now)
  const actor = g.s.players[0]
  g.s.phase = 'end'
  g.s.winner = 'hunter'
  actor.stats.changes = 1
  assert.equal(settleStage(p.story, p.heroes, g).report, undefined)
  const open = { lesson: 4, flags: {} }
  assert.equal(settleStage(open, p.heroes, g).report?.earned, 0)
  actor.visits = g.s.meetings.slice(0, 1)
  const start = { ...p, story: open }
  const first = updateProfile(start, { type: 'settle', match: g }, now)
  assert.equal(first.story.flags['1-1'], 3)
  assert.equal(first.matches[0].challenge?.hero, 'new')
  assert.equal(first.matches[0].result, 'loss')
  assert.deepEqual(first.matches[0].payouts, { tickets: 6, manuals: 14, chips: 2 })
  assert.equal(updateProfile(first, { type: 'settle', match: g }, now), first)
  const maxed = structuredClone(start)
  maxed.heroes.units.ink = { level: 5, copies: 0, ability: 'ink' }
  const recycled = updateProfile(maxed, { type: 'settle', match: g }, now)
  assert.equal(recycled.matches[0].challenge?.hero, 'recycled')
  assert.deepEqual(recycled.matches[0].payouts, { tickets: 6, manuals: 18, chips: 2 })
  assert.deepEqual(
    parseBackup(backupData(recycled, now))?.profile.matches[0].payouts,
    recycled.matches[0].payouts,
  )
  actor.stats.changes = 0
  actor.escaped = true
  const second = settleStage(first.story, first.heroes, g)
  assert.equal(second.report?.earned, 5)
  assert.equal(second.report?.added, 4)
  assert.equal(second.heroes.units.ink?.copies, 0)
  assert.equal(second.story.flags['1-1'], 7)
  assert.equal(settleStage(second.story, second.heroes, g).heroes, second.heroes)
  assert.equal(validStage({ ...g, humans: ['hunter1'] }), undefined)
  assert.equal(validStage({ ...g, stage: '7-3' }), undefined)
  assert.equal(validStage({ ...g, stage: undefined }), undefined)
  const port = parseBackup(backupData(first, now))!
  assert.deepEqual(port.profile.story, first.story)
  assert.deepEqual(port.profile.matches[0].challenge, first.matches[0].challenge)
  assert.deepEqual(checkedStory({ lesson: 4, flags: { '1-1': 3, '1-2': 2, '1-3': 7 } }).flags, { '1-1': 3 })
})

test('芯片只由教学首通和每日前两局真人结算发放，两种模式共用，跨天保留余额', () => {
  const noon = (day: number) => new Date(2026, 4, day, 12).getTime()
  const start = noon(1)
  let p = newProfile(start)
  for (let i = 0; i < tutorialParts; i++) p = updateProfile(p, { type: 'lesson', part: i }, start)
  assert.equal(p.heroes.chips, 1)
  assert.equal(todayChips(0).left, 3)
  const g = sheet()
  const actor = g.s.players[0]
  actor.visits = g.s.meetings.slice(0, 1)
  actor.escaped = true
  actor.stats.changes = 1
  const end = { ...g, s: { ...g.s, phase: 'end' as const, winner: 'runner' as const } }
  for (const invalid of [g, { ...end, humans: [] }]) {
    assert.equal(updateProfile(p, { type: 'settle', match: invalid }, start), p)
  }
  const first = updateProfile(p, { type: 'settle', match: end }, start)
  assert.equal(first.story.flags['1-1'], 7)
  assert.equal(first.heroes.chips, 3)
  assert.equal(todayChips(first.day.stats.games).left, 1)
  assert.equal(updateProfile(first, { type: 'settle', match: end }, start), first)
  p = updateProfile(first, { type: 'claim' }, start)
  assert.equal(p.heroes.chips, 3)
  const mixed = { ...end, stage: undefined, humans: ['runner1', 'hunter1'], runId: 'mixed' }
  p = updateProfile(p, { type: 'settle', match: mixed }, start)
  assert.equal(p.heroes.chips, 4)
  assert.equal(todayChips(p.day.stats.games).left, 0)
  const old = p.heroes
  p = updateProfile(p, { type: 'settle', match: { ...mixed, runId: 'third' } }, start)
  assert.equal(p.heroes.chips, 4)
  assert.equal(p.heroes.manuals, old.manuals + 4)
  assert.equal(p.heroes.tickets, old.tickets + 3)
  const restored = parseBackup(backupData(p, start))!.profile
  assert.equal(todayChips(restored.day.stats.games).left, 0)
  const tomorrow = updateProfile(restored, { type: 'settle', match: { ...mixed, runId: 'again' } }, noon(2))
  assert.equal(tomorrow.heroes.chips, 6)
  const later = updateProfile(tomorrow, { type: 'refresh' }, noon(10))
  assert.equal(later.heroes.chips, 6)
  assert.equal(todayChips(later.day.stats.games).next, 2)
})

test('每级材料累计准确，招募保底和已得卡折抵，不能靠反复抽卡突破参战日限制', () => {
  const h = newHeroes()
  const goal = trainingPlan(h, 'crane', 5, 0)
  assert.deepEqual(goal.cost, { copies: 23, manuals: 206, chips: 35 })
  assert.equal(goal.futureDays, 11)
  assert.equal(goal.cap, 120)
  assert.equal(trainingPlan(h, 'swift', 2, 0).cap, 5)
  assert.equal(trainingPlan(h, 'swift', 2, 1).futureDays, 1)
  let packed = { ...h, misses: { ...h.misses, runner: 3 } }
  assert.equal(trainingPlan(packed, 'crane', 2, 0).cap, 7)
  for (let i = 0; i < 90; i++) packed = grantHero(packed, 'crane').next
  assert.equal(packed.chips, 0)
  assert.equal(trainingPlan(packed, 'crane', 5, 2).futureDays, 12)
  assert.equal(trainingPlan(packed, 'crane', 5, 2).cap, 0)
  const advanced = {
    ...packed,
    chips: 13,
    units: { ...packed.units, crane: { level: 3, copies: 5, ability: 'crane' } },
  }
  const progress = trainingPlan(advanced, 'crane', 5, 1)
  assert.deepEqual(progress.cost, { copies: 19, manuals: 170, chips: 28 })
  assert.equal(progress.missing.copies, 14)
  assert.equal(progress.futureDays, 5)
  assert.equal(progress.cap, 67)
})

test('每章具有不同的开场和尾声，通信使用现有英雄，文字中不添加真实城名', () => {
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
