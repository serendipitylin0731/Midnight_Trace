import { parseArgs } from 'node:util'
import { createAgents, exitGuardPolicy } from '../src/game/ai'
import { canProbe, createGame, legalMoves, move, probe, roll, useCard } from '../src/game/engine'
import type { BoardMap, Settings } from '../src/game/types'
import { roleIds, roles } from '../src/game/roles'
import { maps } from '../src/maps'
import { fullMaps } from '../src/maps/full'

const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '1000' },
    seed: { type: 'string', default: '20261228' },
    mode: { type: 'string', default: 'all' },
    map: { type: 'string' },
    idle: { type: 'string' },
    settings: { type: 'string', default: '{}' },
    json: { type: 'boolean' },
  },
})
const count = Number(values.games)
const seed = Number(values.seed)
const overrides: Partial<Settings> = JSON.parse(values.settings)
const selected = !values.map
  ? maps
  : values.map === 'full'
    ? fullMaps
    : [...maps, ...fullMaps].filter((map) => map.id === values.map)
const modes = ['all', 'base', 'vision', 'guard', 'dice', 'roles', 'chance']
if (
  !selected.length ||
  !modes.includes(values.mode) ||
  !Number.isSafeInteger(count) ||
  count < 1 ||
  !Number.isSafeInteger(seed)
) {
  throw new Error(
    '用法：npm run simulate -- [--map shanghai|shanghai-full|full] [--games 1000] [--seed 20261228] [--mode all|base|vision|guard|dice|roles|chance] [--settings \'{"runnerDie":4}\'] [--idle runner1] [--json]',
  )
}

function wilson(rate: number, n: number) {
  const z = 1.96
  const mid = rate + (z * z) / (2 * n)
  const margin = z * Math.sqrt((rate * (1 - rate)) / n + (z * z) / (4 * n * n))
  return [mid - margin, mid + margin].map((x) => ((100 * x) / (1 + (z * z) / n)).toFixed(1)).join('–')
}

type Strategy = 'chase' | 'guard' | 'central' | 'blind'
function simulate(map: BoardMap, settings: Settings, strategy: Strategy = 'chase') {
  const initial = createGame(map, settings, seed)
  if (values.idle && !initial.players.some((p) => p.side === 'runner' && p.id === values.idle)) {
    throw new Error(map.name + '没有选定的逃跑者席位 ' + values.idle)
  }
  const seats = Object.fromEntries(
    initial.players.map((p) => [p.id, { actions: 0, probes: 0, exits: 0, captures: 0 }]),
  )
  const guard = strategy === 'guard' || strategy === 'central'
  const post = guard ? exitGuardPolicy(initial, strategy === 'central') : null
  let escapes = 0,
    captured = 0,
    turns = 0,
    first = 0,
    quick = 0,
    chance = 0
  const durations: number[] = []
  const exits: Record<string, number> = {}
  for (let game = 0; game < count; game++) {
    // Space consecutive seeds widely; reuse them across experimental arms.
    const gameSeed = (seed + Math.imul(0x9e3779b1, game)) >>> 0
    let state = createGame(map, settings, gameSeed)
    const agents = createAgents(state)
    let actions = 0
    while (state.phase !== 'end') {
      if (++actions > settings.rounds * state.players.length) throw new Error('回合数越界')
      state = roll(state)
      const actor = state.players[state.turn]
      const seat = seats[actor.id]
      seat.actions++
      if (canProbe(state)) {
        state = probe(state)
        seat.probes++
      }
      // Mask only the planning input. Landing events still resolve normally.
      const view = () => (strategy === 'blind' ? { ...state, chances: [] } : state)
      const agent = agents[actor.id]
      const idle = actor.id === values.idle
      const card = idle ? null : agent.chooseCard(view())
      if (card) state = useCard(state, card)
      const choice = idle
        ? legalMoves(state)[0]
        : post && actor.side === 'hunter'
          ? post(state)
          : agent.chooseMove(view())
      const after = move(state, choice)
      if (actor.side === 'hunter' && after.players.some((p, i) => p.captured && !state.players[i].captured))
        seat.captures++
      const end = after.players[state.turn].station
      if (actor.station !== end && state.chances.includes(end) && !state.claimed[actor.side].includes(end))
        chance++
      state = after
    }
    if (state.winner === 'runner') {
      escapes++
      const winner = state.players.find((p) => p.side === 'runner' && map.exits.includes(p.station))!
      seats[winner.id].exits++
      exits[winner.station] = (exits[winner.station] ?? 0) + 1
    } else if (state.players.every((p) => p.side === 'hunter' || p.captured)) captured++
    if (state.round <= 1) first++
    if (state.round <= 2) quick++
    turns += state.round
    durations.push(state.round)
  }
  durations.sort((a, b) => a - b)
  const pct = (n: number) => +((100 * n) / count).toFixed(1)
  return {
    map: map.id,
    strategy,
    vision: settings.vision,
    dice: settings.runnerDie + '/' + settings.hunterDie,
    players: settings.runners + '/' + settings.hunters,
    lineup: initial.players.map((p) => roles[p.role].name).join('·'),
    games: count,
    escape: pct(escapes),
    ci95: wilson(escapes / count, count),
    catch: pct(captured),
    timeout: pct(count - escapes - captured),
    avg: +(turns / count).toFixed(2),
    p50: durations[Math.ceil(count * 0.5) - 1],
    p90: durations[Math.ceil(count * 0.9) - 1],
    first: pct(first),
    quick: pct(quick),
    chance: +(chance / count).toFixed(2),
    exits,
    seats,
    idle: values.idle,
  }
}

const results: ReturnType<typeof simulate>[] = []
for (const map of selected) {
  const base = { ...map.settings, ...overrides }
  const run = (s: Partial<Settings>, strategy?: Strategy) =>
    results.push(simulate(map, { ...base, ...s }, strategy))
  if (values.mode !== 'guard') run({})
  if (['all', 'vision'].includes(values.mode)) {
    for (const vision of ['open', 'pulse', 'fog', 'probe'] as const)
      if (vision !== base.vision) run({ vision })
  }
  if (['all', 'guard'].includes(values.mode)) {
    run({}, 'guard')
    run({}, 'central')
  }
  if (['all', 'chance'].includes(values.mode)) run({}, 'blind')
  if (['all', 'roles'].includes(values.mode)) {
    // Rotate each side independently. This probes lineup sensitivity, not
    // the isolated strength of a role when several seats change together.
    for (const side of ['runner', 'hunter'] as const) {
      const ids = roleIds(side)
      for (let i = 1; i < ids.length; i++) {
        run({ [side + 'Roles']: [...ids.slice(i), ...ids.slice(0, i)] })
      }
    }
  }
  if (['all', 'dice'].includes(values.mode)) {
    run({ hunterDie: Math.max(2, base.hunterDie - 1) })
    run({ runnerDie: base.runnerDie + 1 })
  }
}
if (values.json) console.log(JSON.stringify(results, null, 2))
else
  console.table(
    results.map((r) => ({
      地图: r.map,
      策略: r.idle ? r.idle + '待机' : r.strategy,
      视野: r.vision,
      骰面: r.dice,
      阵容: r.lineup,
      局数: r.games,
      '逃脱%': r.escape,
      '抓获%': r.catch,
      '超时%': r.timeout,
      平均轮数: r.avg,
      机会次数: r.chance,
    })),
  )
