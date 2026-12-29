import test from 'node:test'
import { readDecision } from '../scripts/liveAi'
import assert from 'node:assert/strict'
import { observe, createAgents } from '../src/game/ai'
import { chooseStart, deepSeekTurn, IllegalDecision } from '../src/game/deepseek'
import { opening } from '../src/game/setup'
import { createGame, roll } from '../src/game/engine'
import { cityBoard } from '../src/maps/catalog'
import { tacticsQuestion, decisionQuestion } from '../scripts/seat'
const m = cityBoard('shanghai')

test('一个席位只有一套独立视野，未轮到时不能查询', () => {
  const s = createGame(m, m.settings, 84)
  assert.deepEqual(
    Object.keys(createAgents(s)),
    s.players.map((p) => p.id),
  )
  assert.throws(() => observe(s, 'runner2'), /自己的行动/)
  const view = observe(s, 'runner1')
  assert.notEqual(view.players[0], s.players[0])
  assert.deepEqual(view.players[0].hand, s.players[0].hand)
  assert.ok(view.players.slice(1).every((p) => !p.hand.length && p.previous === null))
  assert.ok(view.players.every((p) => p.station))
  assert.equal(view.seed, 0)
  assert.deepEqual(view.logs, [])
})
test('追方的本机视野及 DeepSeek 提问不受未公开的坐标、联络、道具与视野外假信号影响', () => {
  const g = createGame(m, m.settings, 94)
  g.turn = g.settings.runners
  g.round = 4
  const s = roll(g)
  const p = s.players[s.turn]
  const t = { ...s, seed: 904, intel: { ...s.intel }, players: s.players.map((v) => ({ ...v })) }
  Object.assign(t.players[0], {
    station: '人民广场',
    line: '2',
    hidden: true,
    hand: ['jam'],
    visits: [s.meetings[0]],
  })
  t.intel.echoes = [{ station: '滴水湖', kind: 'ghost', path: ['临港大道'], through: 4 }]
  assert.deepEqual(observe(s, p.id), observe(t, p.id))
  assert.deepEqual(tacticsQuestion(s), tacticsQuestion(t))
  assert.deepEqual(decisionQuestion(s, s.meetings[0]), decisionQuestion(t, s.meetings[0]))
})
test('逃方看得见所有追方，但没有探测结果、个人滤镜和团队余额', () => {
  const s = roll(createGame(m, m.settings, 823))
  const p = s.players[s.settings.runners]
  p.filter = 'heat'
  s.intel.energy = 1
  s.intel.reports.push({
    kind: 'wide',
    radius: 150,
    center: '人民广场',
    count: 1,
    cost: 7,
    hunterId: p.id,
    round: 2,
  })
  const view = observe(s, s.players[0].id)
  assert.equal(view.intel.reports.length, 0)
  assert.notEqual(view.intel.energy, 1)
  assert.equal(view.players[s.settings.runners].station, p.station)
  assert.equal(view.players[s.settings.runners].filter, undefined)
  assert.doesNotMatch(tacticsQuestion(s).prompt, /个信号|装有热成像/)
})

test('模型独立选择出生站，后排真人落点已保留，不能以非法编号越界', async () => {
  const zones = opening(m, m.settings, 92)
  const teammate = zones.hunters[2]
  const reserve = ['', teammate, '', '', '']
  let prompt = ''
  const deploy = (start: number) =>
    chooseStart(
      async (text) => {
        prompt = text
        return { start }
      },
      m,
      m.settings,
      'hunter',
      0,
      zones.hunters,
      reserve,
      zones,
    )
  const station = await deploy(1)
  assert.ok(prompt.includes('@' + teammate))
  assert.ok(prompt.includes('\n1 ' + station + ' '))
  assert.ok(station !== teammate && zones.hunters.includes(station))
  await assert.rejects(deploy(-1), IllegalDecision)
})

test('模型扫描后按剩余点数重选路线，重试不会重复扫描或改动原局面', async () => {
  const s = createGame(m, m.settings, 381)
  s.turn = s.settings.runners
  s.round = 3
  s.phase = 'move'
  s.points = s.die = 4
  s.chances = []
  const prompts: string[] = []
  const run = deepSeekTurn(s, async (prompt) => {
    prompts.push(prompt)
    if (prompts.length === 1) return { scan: 0 }
    if (prompts.length === 2) return { move: -1 }
    return { move: 0 }
  })
  await assert.rejects(
    run(() => true),
    IllegalDecision,
  )
  const done = await run(() => true)
  assert.ok(done && done.step && done.step.cost <= 3)
  assert.equal(prompts.length, 3)
  assert.equal(prompts[1], prompts[2])
  assert.match(prompts[1], /本次剩3点/)
  assert.equal(done.next.intel.reports.length, 1)
  assert.equal(s.intel.reports.length, 0)
  assert.equal(s.points, 4)
})

test('实战统一编号允许先扫后走，未公开位置和道具不会改变发给模型的选项', async () => {
  const game = createGame(m, m.settings, 381)
  game.turn = game.settings.runners
  game.phase = 'move'
  game.round = 3
  game.points = game.die = 4
  game.chances = []
  game.players[game.turn].station = '人民广场'
  game.players[0].hidden = true
  game.players[0].station = '南京东路'
  const alternative = structuredClone(game)
  alternative.players[0].station = '花桥'
  alternative.players[0].hand = ['decoy']
  const invoke = async (s: typeof game) => {
    const prompts: string[] = []
    const run = deepSeekTurn(s, async (prompt) => {
      prompts.push(prompt)
      const pattern = prompts.length === 1 ? /^(\d+) 小圈扫描 /m : /^(\d+) 待命 /m
      const match = prompt.match(pattern)
      assert.ok(match)
      return readDecision(JSON.stringify({ pick: Number(match[1]) }))
    })
    const result = await run(() => true)
    assert.equal(prompts.length, 2)
    assert.match(prompts[1], /本次剩3点/)
    assert.equal(result?.next.intel.reports.length, 1)
    return prompts
  }
  assert.deepEqual(await invoke(game), await invoke(alternative))
  assert.equal(readDecision('{"pick":1.3}'), undefined)
  const invalid = deepSeekTurn(game, async () => ({ pick: 0, move: 0 }))
  await assert.rejects(
    invalid(() => true),
    IllegalDecision,
  )
})
