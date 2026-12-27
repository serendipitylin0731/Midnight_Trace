import { assignPosts, feeTable, sentries } from '../scripts/sentries'
import test from 'node:test'
import assert from 'node:assert/strict'
import { chooseCard, chooseMove, createAgents, exitGuardPolicy } from '../src/game/ai'
import {
  canProbe,
  decide,
  canUseCard,
  createGame,
  legalMoves,
  move,
  probe,
  roll,
  useCard,
  visiblePlayers,
} from '../src/game/engine'
import type { BoardMap, GameState } from '../src/game/types'
import { maps } from '../src/maps'

const board: BoardMap = {
  id: 'test',
  name: '测试',
  title: '',
  description: '',
  stations: { A: [0, 0], B: [1, 0], C: [2, 0, 'n', 2], D: [3, 0], E: [4, 0], F: [2, 1], G: [2, 2] },
  lines: [
    { id: '1', color: 'red', stops: ['A', 'B', 'C', 'D', 'E'] },
    { id: '2', color: 'blue', stops: ['C', 'F', 'G'] },
  ],
  exits: ['A', 'E', 'G'],
  runnerStarts: ['C'],
  hunterStarts: ['D', 'B'],
  chanceStarts: ['F'],
  settings: {
    runners: 1,
    hunters: 2,
    rounds: 7,
    runnerDie: 3,
    hunterDie: 4,
    gates: 3,
    radius: 1,
    chances: 1,
    refresh: 2,
    transfer: 0,
  },
}

test('被截住两侧出口时，AI 用换乘卡进入第三条撤离路径', () => {
  const game = roll(createGame(board, board.settings, 42))
  game.players[0].line = '1'
  game.points = game.die = 2
  assert.equal(chooseCard(game), 'transfer')
  const used = useCard(game, 'transfer')
  assert.equal(chooseCard(used), null)
  assert.equal(chooseMove(used).to, 'G')
  assert.equal(move(used, chooseMove(used)).winner, 'runner')
})

test('被守住的近端比另一端近 11 站时，逃方仍能掉头离开死路', () => {
  const stops = Array.from({ length: 22 }, (_, i) => 'S' + i)
  const line: BoardMap = {
    ...board,
    stations: Object.fromEntries(stops.map((name, i) => [name, [i, 0]])),
    lines: [{ id: '1', color: 'red', stops }],
    exits: ['S0', 'S21'],
    runnerStarts: ['S5'],
    hunterStarts: ['S0'],
    chanceStarts: [],
    settings: { ...board.settings, hunters: 1, chances: 0, gates: 2, hunterDie: 3, runnerDie: 4, rounds: 10 },
  }
  const state = roll(createGame(line, line.settings, 42))
  state.points = state.die = 2
  assert.equal(chooseMove(state).to, 'S7')
  state.players[1].station = 'S21'
  assert.equal(chooseMove(state).to, 'S3')
})

test('追踪者优先落站抓人，守点对照组留在已分配出口', () => {
  const game = roll(createGame(board, board.settings, 31))
  game.players[0].revealed = true
  const guard = exitGuardPolicy(game)
  game.turn = 1
  game.players[1].station = 'E'
  game.points = game.die = 2
  assert.equal(chooseMove(game).to, 'C')
  assert.equal(move(game, chooseMove(game)).winner, 'hunter')
  assert.equal(guard(game).to, 'E')
})

test('改变视野外对手的位置、手牌与未公开随机状态，双方决策都不变', () => {
  for (const turn of [1]) {
    const state = roll(createGame(board, { ...board.settings, radius: 0 }, 84))
    state.turn = turn
    state.players[turn].hand = ['reroll']
    state.die = state.points = 1
    const other = structuredClone(state)
    const unseen = other.players[turn === 0 ? 1 : 0]
    unseen.station = 'F'
    unseen.line = '2'
    unseen.hand = ['jam']
    other.seed = 123
    const side = state.players[turn].side
    assert.deepEqual(visiblePlayers(state, side), visiblePlayers(other, side))
    assert.deepEqual(legalMoves(state), legalMoves(other))
    assert.equal(chooseCard(state), chooseCard(other))
    assert.deepEqual(chooseMove(state), chooseMove(other))
  }
})

test('每席持有独立智能体，不能代替队友行动，也无法查询队友手牌', () => {
  const state = roll(createGame(board, board.settings, 93))
  const agents = createAgents(state)
  assert.equal(new Set(Object.values(agents)).size, state.players.length)
  assert.throws(() => agents.hunter1.chooseMove(state), /自己的行动/)
  assert.throws(() => agents.hunter1.chooseCard(state), /自己的行动/)
  state.turn = 1
  assert.throws(() => agents.hunter2.chooseCard(state), /自己的行动/)
  const move = agents.hunter1.chooseMove(state)
  const card = agents.hunter1.chooseCard(state)
  Object.defineProperty(state.players[2], 'hand', {
    get() {
      throw new Error('未授权读取队友牌')
    },
  })
  assert.deepEqual(agents.hunter1.chooseMove(state), move)
  assert.equal(agents.hunter1.chooseCard(state), card)
})

test('面临等长路线时，引路人偏好枢纽，夜猫偏好普通站', () => {
  const crossroads = {
    ...board,
    hunterStarts: ['F', 'G'],
    stations: { ...board.stations, H: [1, 1] as [number, number] },
    lines: [...board.lines, { id: '3', color: 'pink', stops: ['B', 'H'] }],
  }
  const pick = (role: string) => {
    const state = roll(
      createGame(
        crossroads,
        {
          ...board.settings,

          radius: 0,
          chances: 0,
          runnerRoles: [role],
        },
        91,
      ),
    )
    state.points = state.die = 1
    return createAgents(state).runner1.chooseMove(state).to
  }
  assert.equal(pick('guide'), 'B')
  assert.equal(pick('scout'), 'D')
})

function play(start: GameState) {
  const agents = createAgents(start)
  let state = start
  let actions = 0
  while (state.phase !== 'end') {
    assert.ok(++actions <= state.settings.rounds * state.players.length)
    state = roll(state)
    if (canProbe(state)) state = probe(state)
    const agent = agents[state.players[state.turn].id]
    const card = agent.chooseCard(state)
    if (card) {
      assert.ok(canUseCard(state, card))
      state = useCard(state, card)
    }
    const plan = agent.chooseMove(state)
    const after = move(state, plan)
    assert.notEqual(after, state, 'AI 必须提交一条可结算的路线')
    state = after.pending ? decide(after, agent.chooseEvent(after)) : after
  }
  assert.ok(state.winner)
  return state
}

for (const map of maps) {
  test(map.name + ' · 独立 AI 均能完成整局并重现结果', () => {
    {
      for (const seed of [1, 33, 564]) {
        const start = createGame(map, map.settings, seed)
        const copy = JSON.stringify(start)
        assert.deepEqual(play(start), play(start))
        assert.equal(JSON.stringify(start), copy)
      }
    }
  })
}

test('追踪者从探测结果推断方向，无法直接读取隐藏目标', () => {
  const state = createGame(board, { ...board.settings, hunters: 1, radius: 0 }, 63)
  const hunter = createAgents(state).hunter1
  state.turn = 1
  state.players[1].station = 'C'
  state.players[0].station = 'B'
  const rolled = { ...roll(state), points: 1, die: 1 }
  const west = probe(rolled)
  assert.equal(west.clues[0].station, null)
  assert.equal(visiblePlayers(west, 'hunter').length, 1)
  assert.equal(hunter.chooseMove(west).to, 'B')
  const east = structuredClone(rolled)
  east.players[0].station = 'D'
  assert.equal(hunter.chooseMove(probe(east)).to, 'D')
  const sameClues = { ...east, probed: true, clues: west.clues }
  assert.equal(hunter.chooseMove(sameClues).to, 'B')
})

test('守近路的分工不依赖逃方出生站、手牌和随机状态', () => {
  const s = createGame(board, board.settings, 801)
  const table = feeTable(board, s.settings.transfer)
  const assigned = assignPosts(s, table, 2)
  assert.equal(assigned.size, 2)
  assert.equal(new Set(assigned.values()).size, 2)
  const hidden = structuredClone(s)
  hidden.seed = 123456
  hidden.players[0].station = 'F'
  hidden.players[0].hand = []
  assert.deepEqual(assignPosts(hidden, table, 2), assigned)
  assert.equal(sentries(s, table, 0, createAgents(s)).size, 0)
  const pair = sentries(s, table, 2, createAgents(s))
  const player = s.players.find((p) => p.id === 'hunter1')!
  const turn = roll({ ...s, turn: s.players.indexOf(player) })
  const renamed = { ...turn, players: turn.players.map((p, i) => (i === 0 ? hidden.players[0] : p)) }
  const decide = pair.get(player.id)!
  assert.deepEqual(decide(turn), decide(renamed))
  assert.ok(legalMoves(turn).some((m) => m.to === decide(turn).to))
})
