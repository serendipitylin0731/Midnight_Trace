import { parseArgs } from 'node:util'
import { createAgents, exitGuardPolicy } from '../src/game/ai'
import { canProbe, createGame, legalMoves, move, probe, roll, useCard } from '../src/game/engine'
import { score } from '../src/game/score'
import { fullMaps } from '../src/maps/full'
import type { BoardMap, Settings } from '../src/game/types'

const { values: args } = parseArgs({
  options: {
    map: { type: 'string', default: 'full' },
    games: { type: 'string', default: '500' },
    seed: { type: 'string', default: '20261228' },
    mode: { type: 'string', default: 'base' },
    settings: { type: 'string', default: '{}' },
    idle: { type: 'string' },
    json: { type: 'boolean' },
  },
})
const n = Number(args.games),
  seed = Number(args.seed),
  overrides = JSON.parse(args.settings) as Partial<Settings>
const selected = fullMaps.filter(
  (m) =>
    args.map === 'full' ||
    args.map.split(',').some((v) => [m.name, m.id, m.id.replace('-full', '')].includes(v)),
)
if (
  !Number.isSafeInteger(n) ||
  n < 1 ||
  !Number.isSafeInteger(seed) ||
  !selected.length ||
  !['base', 'guard', 'central', 'all'].includes(args.mode)
)
  throw Error('参数无效，请查 README')
export function ci(w: number, n: number) {
  const p = w / n,
    z = 1.96
  const a = p + (z * z) / (2 * n),
    b = z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)
  return [a - b, a + b].map((v) => ((v * 100) / (1 + (z * z) / n)).toFixed(1)).join('–')
}
function batch(map: BoardMap, strategy: string) {
  const settings = { ...map.settings, ...overrides }
  const completed = Array<number>(settings.runners + 1).fill(0)
  let wins = 0,
    draws = 0,
    early = 0,
    timeouts = 0,
    total = 0,
    escaped = 0,
    stops = 0,
    transfers = 0,
    probes = 0,
    items = 0,
    skills = 0,
    locks = 0,
    actions = 0
  const durations = Array<number>(settings.rounds + 1).fill(0)
  const gates: Record<string, number> = {},
    uses: Record<string, number> = {}
  for (let i = 0; i < n; i++) {
    const gameSeed = (seed + Math.imul(0x9e3779b1, i)) >>> 0
    let s = createGame(map, settings, gameSeed)
    const bots = createAgents(s)
    const post = strategy === 'base' ? null : exitGuardPolicy(s, strategy === 'central')
    for (const e of s.exits) gates[e] = (gates[e] ?? 0) + 1
    let turns = 0
    while (!s.winner) {
      if (++turns > s.players.length * settings.rounds) throw Error('行动数超出回合上限')
      s = roll(s)
      const p = s.players[s.turn],
        bot = bots[p.id]
      if (canProbe(s)) s = probe(s)
      const inactive = p.id === args.idle
      const card = inactive ? null : bot.chooseCard(s)
      if (card) s = useCard(s, card)
      const m = inactive ? legalMoves(s)[0] : post && p.side === 'hunter' ? post(s) : bot.chooseMove(s)
      if (m.legs.length > 1) transfers++
      const after = move(s, m)
      if (after === s) throw Error('非法行动 ' + gameSeed + ' ' + p.id)
      s = after
    }
    actions += turns
    for (const p of s.players) {
      stops += p.stats.stops
      probes += p.stats.probes
      items += p.stats.cards
      skills += p.stats.skills
      locks += p.stats.locks
      if (p.escaped) uses[p.station] = (uses[p.station] ?? 0) + 1
    }
    const r = score(s)
    completed[r.escaped]++
    escaped += r.escaped
    total += s.round
    durations[s.round]++
    if (r.active) timeouts++
    if (s.round <= 2) early++
    if (s.winner === 'runner') wins++
    if (s.winner === 'draw') draws++
  }
  const pct = (i: number) => +((i * 100) / n).toFixed(1)
  const avg = (i: number) => +(i / n).toFixed(2)
  const p90 = durations.findIndex((_, r) => durations.slice(0, r + 1).reduce((a, b) => a + b, 0) >= n * 0.9)
  return {
    map: map.name,
    strategy,
    n,
    seed,
    runner: pct(wins),
    draw: pct(draws),
    hunter: pct(n - wins - draws),
    ci95: ci(wins, n),
    completed,
    avg: avg(total),
    p90,
    early: pct(early),
    timeout: pct(timeouts),
    escape: pct(escaped / settings.runners),
    avgMoves: avg(actions),
    changes: avg(transfers),
    cards: avg(items),
    skills: avg(skills),
    probes: avg(probes),
    locks: avg(locks),
    stops: avg(stops),
    gates,
    uses,
  }
}
const result = selected.flatMap((m) =>
  (args.mode === 'all' ? ['base', 'guard', 'central'] : [args.mode]).map((arm) => batch(m, arm)),
)
if (args.json) console.log(JSON.stringify(result))
else
  console.table(
    result.map(
      ({
        map,
        strategy,
        n,
        runner,
        hunter,
        draw,
        completed,
        escape,
        avg,
        p90,
        early,
        timeout,
        changes,
        skills,
        cards,
      }) => ({
        城市: map,
        策略: strategy,
        局数: n,
        逃方胜率: runner,
        平局: draw,
        追方胜率: hunter,
        撤离人数分布: completed.join('/'),
        个人撤离率: escape,
        轮数: avg,
        P90: p90,
        两轮结束: early,
        超时: timeout,
        途中换线: changes,
        主动技能: skills,
        用牌: cards,
      }),
    ),
  )
