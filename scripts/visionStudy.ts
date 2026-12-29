// Paid, seat-isolated matches on the same menu and response parser as the web game.
// Never pass audit data or another seat's query to a model. Never substitute moves.
import { parseArgs } from 'node:util'
import { mkdir, readFile, writeFile, rename, unlink, readdir } from 'node:fs/promises'
import { EnvHttpProxyAgent, fetch } from 'undici'
import { model, liveRules, readDecision } from './liveAi'
import { fullMaps } from '../src/maps/full'
import { chooseStart, deepSeekTurn, IllegalDecision, type Ask } from '../src/game/deepseek'
import { createGame, visiblePlayers } from '../src/game/engine'
import { draftLineup } from '../src/game/lineup'
import { opening, type Positions } from '../src/game/setup'
import { network } from '../src/game/rail'
import { canCast } from '../src/game/abilities'
import { localSignals } from '../src/game/sight'
import { score } from '../src/game/score'
import { scanBreakdown } from '../src/game/intel'
import { willEscape } from '../src/game/operations'
import type { BoardMap, GameState } from '../src/game/types'

const { values: flags } = parseArgs({
  options: {
    play: { type: 'boolean' },
    cities: { type: 'string' },
    arms: { type: 'string', default: 'base,sight,scan' },
    seed: { type: 'string', default: '123000' },
    repeats: { type: 'string', default: '1' },
    jobs: { type: 'string', default: '6' },
    batch: { type: 'string', default: 'trial' },
    units: { type: 'string', default: '1' },
    resume: { type: 'boolean' },
  },
})
const seed = Number(flags.seed),
  repeats = Number(flags.repeats),
  jobs = Number(flags.jobs)
const variants: Record<string, BoardMap['recon']> = {
  base: { sightBonus: 0, scanCost: 2 },
  sight: { sightBonus: 1, scanCost: 2 },
  scan: { sightBonus: 0, scanCost: 1 },
  combined: { sightBonus: 1, scanCost: 1 },
  range: { sightBonus: 2, scanCost: 1 },
  stride: { sightBonus: 1, scanCost: 1 },
  rapid: { sightBonus: 1, scanCost: 1 },
  express: { sightBonus: 2, scanCost: 1 },
  intercept: { sightBonus: 2, scanCost: 1 },
  early: undefined,
  shorter: undefined,
  double: undefined,
  trial: undefined,
  published: undefined,
}
const arms = flags.arms.split(',')
const cities = flags.cities
  ? flags.cities.split(',').map((x) => {
      const map = fullMaps.find((m) => m.id.split('-')[0] === x || m.name === x)
      if (!map) throw Error('未知地图 ' + x)
      return map
    })
  : fullMaps
const cap = Number(flags.units) * 1e6
if (
  !/^[\w-]{1,48}$/.test(flags.batch) ||
  !Number.isSafeInteger(seed) ||
  seed < 0 ||
  seed > 0xffffffff ||
  !Number.isSafeInteger(repeats) ||
  repeats < 1 ||
  repeats > 12 ||
  !Number.isSafeInteger(jobs) ||
  jobs < 1 ||
  jobs > 40 ||
  !Number.isSafeInteger(cap) ||
  cap < 10000 ||
  cap > 60000000 ||
  new Set(arms).size !== arms.length ||
  !arms.every((x) => Object.hasOwn(variants, x)) ||
  new Set(cities).size !== cities.length
)
  throw Error('无效参数')
const dir = 'tmp/recon/' + flags.batch
const tasks = Array.from({ length: repeats }, (_, i) =>
  cities.flatMap((board) =>
    arms.map((arm) => ({
      board,
      arm,
      seed: (seed + Math.imul(i, 0x9e3779b1) + Math.imul(fullMaps.indexOf(board), 15173)) >>> 0,
    })),
  ),
).flat()
console.log(model, tasks.length + ' games', arms.join(','), 'jobs', jobs, 'input + 4×output budget', cap)
if (!flags.play) {
  console.log('Dry run. Add --play for paid calls.')
  process.exit()
}
if (!process.env.DEEPSEEK_API && !process.env.DEEPSEEK_API_KEY) process.loadEnvFile('.env')
const token = process.env.DEEPSEEK_API?.trim() || process.env.DEEPSEEK_API_KEY?.trim()
if (!token) throw Error('需要 DeepSeek API')
await mkdir(dir, { recursive: true, mode: 0o700 })
const old = await readdir(dir)
if (!flags.resume && old.length) throw Error('请选择新批次或 --resume')
type Usage = { calls: number; input: number; output: number; cached: number; invalid: number; errors: number }
const zero = (): Usage => ({ calls: 0, input: 0, output: 0, cached: 0, invalid: 0, errors: 0 })
let spent = 0,
  committed = 0,
  reqs = 0,
  stop = '',
  complete = 0
const dispatcher = new EnvHttpProxyAgent()
const sleep = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))
const units = (u: Usage) => u.input + u.output * 4
const read = async (file: string) => JSON.parse(await readFile(file, 'utf8'))
async function write(file: string, value: object) {
  await writeFile(file + '.part', JSON.stringify(value), { mode: 0o600 })
  await rename(file + '.part', file)
}
for (const f of old.filter((n) => n.endsWith('.json'))) spent += units((await read(dir + '/' + f)).usage)
function api(u: Usage): Ask {
  return async (prompt) => {
    if (
      !prompt.startsWith('零时暗线 · ') ||
      !prompt.slice(-512).includes('JSON') ||
      Buffer.byteLength(prompt) > 46000
    )
      throw Error('非法提问')
    const max = Math.min(50000, Buffer.byteLength(prompt) + 1800)
    for (let attempt = 0; attempt < 6; attempt++) {
      if (stop) throw Error(stop)
      if (spent + committed + max > cap) {
        stop = '已达批次 token 预算'
        throw Error(stop)
      }
      committed += max
      u.calls++
      reqs++
      try {
        const res = await fetch('https://api.deepseek.com/chat/completions', {
          method: 'POST',
          dispatcher,
          signal: AbortSignal.timeout(25000),
          redirect: 'error',
          headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
          body: JSON.stringify({
            model,
            thinking: { type: 'disabled' },
            response_format: { type: 'json_object' },
            max_tokens: 120,
            messages: [
              { role: 'system', content: liveRules },
              { role: 'user', content: prompt },
            ],
          }),
        })
        if (!res.ok) {
          await res.body?.cancel()
          if (res.status !== 429 && res.status < 500) stop = 'DeepSeek HTTP ' + res.status
          throw Error('HTTP ' + res.status)
        }
        const b = (await res.json()) as {
          model: string
          usage: { prompt_tokens: number; completion_tokens: number; prompt_cache_hit_tokens?: number }
          choices: { message: { content: string } }[]
        }
        if (
          b.model !== model ||
          !Number.isSafeInteger(b.usage?.prompt_tokens) ||
          !Number.isSafeInteger(b.usage?.completion_tokens)
        ) {
          stop = '接口的模型或用量与预期不符'
          throw Error(stop)
        }
        const { prompt_tokens: i, completion_tokens: o, prompt_cache_hit_tokens: h } = b.usage
        u.input += i
        u.output += o
        u.cached += h ?? 0
        spent += i + o * 4
        const parsed = readDecision(b.choices[0]?.message.content)
        if (parsed) return parsed
        throw Error('格式错误')
      } catch (e) {
        u.errors++
        if (stop) throw Error(stop)
        if (!attempt && u.calls < 3) console.error('retry', e instanceof Error ? e.name : 'network')
      } finally {
        committed -= max
      }
      await sleep(500 * 2 ** attempt)
    }
    throw Error('接口重试失败')
  }
}
async function legal<T>(u: Usage, run: () => Promise<T>) {
  for (let retry = 0; retry < 5; retry++) {
    try {
      return await run()
    } catch (e) {
      if (!(e instanceof IllegalDecision)) throw e
      u.invalid++
    }
  }
  throw Error('连续五次无效决策')
}
type Task = (typeof tasks)[number]
const pairs = new Map<string, Promise<Positions>>()
async function placement(board: BoardMap, seed: number, key: string) {
  const file = dir + '/' + key + '.starts.json'
  const usage = zero()
  const locked: Positions = { runners: [], hunters: [] }
  if (old.includes(key + '.starts.json')) {
    const prior = await read(file)
    Object.assign(locked, prior.locked)
    Object.assign(usage, prior.usage)
  }
  const settings = draftLineup(board.settings, seed)
  const opts = opening(board, settings, seed)
  const { checkpoints } = createGame(board, settings, seed).ops
  const ask = api(usage)
  for (const side of ['runner', 'hunter'] as const) {
    const k = side === 'runner' ? 'runners' : 'hunters'
    const list = locked[k]
    for (let i = list.length; i < settings[k]; i++) {
      list.push(
        await legal(usage, () =>
          chooseStart(ask, board, settings, side, i, opts[k], list, { ...opts, checkpoints }),
        ),
      )
      await write(file, { usage, locked })
    }
  }
  return locked
}
const fresh = () => ({
  usage: zero(),
  stats: {} as Record<string, number>,
  history: {} as Record<string, string[]>,
  examples: {} as Record<string, string[]>,
})
type RecordBook = ReturnType<typeof fresh>
function watch(book: RecordBook): NonNullable<Parameters<typeof deepSeekTurn>[2]> {
  const { stats, examples } = book
  const inc = (key: string, n = 1) => {
    stats[key] = (stats[key] ?? 0) + n
  }
  return (s, menu, { next, step }) => {
    const p = s.players[s.turn],
      hunter = p.side === 'hunter',
      side = hunter ? 'H' : 'R'
    const note = (tag: string, extra = '') => {
      inc(tag)
      const list = (examples[tag] ??= [])
      if (list.length < 2) list.push([s.round, p.role, p.station, step?.to ?? '—', s.points, extra].join('/'))
    }
    if (s.pending) {
      inc('events')
      return
    }
    if (menu.orders.length) inc('scanMenus')
    if (menu.prompt.includes('有侦察价值')) inc('surveySuggested')
    if (canCast(s)) inc('skillMenus')
    if (menu.usable.length) inc('cardMenus')
    const local = hunter ? localSignals(s, p) : []
    const visible = hunter
      ? visiblePlayers(s, 'hunter')
          .filter((q) => q.side === 'runner')
          .map((q) => q.station)
      : []
    const passes = (path: string[], opts: string[]) => path.some((n) => opts.includes(n))
    const known = menu.moves.some((m) => passes(m.path, visible))
    const signal = menu.moves.some((m) => passes(m.path, local))
    const exit = !hunter && menu.moves.some((m) => willEscape(s, p, m))
    if (next.intel.reports.length > s.intel.reports.length) {
      const r = next.intel.reports.at(-1)!
      const { visible: v, decoys, cloaked } = scanBreakdown(s, r)
      inc('scans')
      inc(r.kind)
      if (r.count) inc('positive')
      if (v) inc('real')
      if (decoys && !v) inc('decoyOnly')
      if (cloaked) inc('hiddenInside')
      if (signal || known) note('scanWithTarget', local.join(','))
      if (next.turn !== s.turn || next.winner) inc('spentTurn')
    }
    if (!step) return
    inc('moves')
    inc(side + 'Moves')
    if (menu.moves.length > 1) {
      inc('choices')
      inc('first', Number(step === menu.moves[0]))
    }
    if (step.deposit) inc(side + 'Deposit')
    if (!step.path.length && !step.deposit && !step.legs.length && menu.moves.some((m) => m.path.length))
      note(side + 'Hold', menu.moves[0].to)
    if (exit) {
      inc('finishable')
      if (!willEscape(s, p, step)) note('missExit')
    }
    if (known) {
      inc('catchable')
      if (!passes(step.path, visible)) note('missCatch', visible.join(','))
    }
    if (signal) {
      inc('inReach')
      if (!passes(step.path, local)) note('ignoreSignal', local.join(','))
    }
    if (hunter && next.players[s.turn].stats.catches > p.stats.catches) {
      inc(known ? 'seenCatch' : signal ? 'nearCatch' : 'blindCatch')
    }
    if (!hunter && step.path.length && step.path.some((x) => s.ops.checkpoints.includes(x)))
      inc('stampedPath')
  }
}
async function play({ board, seed, arm }: Task) {
  const key = board.id + '-' + seed
  const prefix = key + '-' + arm
  const file = dir + '/' + prefix + '.json',
    tmp = dir + '/' + prefix + '.run.json'
  if (old.includes(prefix + '.json')) {
    complete++
    return
  }
  const settings = draftLineup(board.settings, seed)
  const boost: Record<string, number> = { stride: 1, rapid: 2, express: 1, intercept: 2 }
  // Freeze the pre-study dice in control arms. Every arm uses the same
  // current deployment pool, with all starts outside the widest patrol.
  const oldDie = board.compact ? (board.name === '徐州' ? 3 : 2) : board.name === '郑州' ? 4 : 3
  if (variants[arm]) settings.hunterDie = Math.min(6, oldDie + (boost[arm] ?? 0))
  if (arm !== 'published' && board.settings.runners === 2) settings.runnerDie = 3
  if (arm === 'shorter') settings.runnerDie = 2
  if (arm === 'double') settings.contacts = 2
  const recon = arm === 'early' ? { ...board.recon!, early: true } : (variants[arm] ?? board.recon)
  const map: BoardMap = { ...board, recon }
  if (!pairs.has(key)) pairs.set(key, placement(board, seed, key))
  const locked = await pairs.get(key)!
  let s = createGame(map, settings, seed, locked)
  const book = fresh()
  if (old.includes(prefix + '.run.json')) {
    const prior = await read(tmp)
    Object.assign(book, prior.book)
    s = { ...prior.s, map }
  }
  const audit = watch(book),
    { stats, history, examples, usage } = book
  const ask = api(usage)
  const save = () => write(tmp, { s: { ...s, map: undefined }, book, usage })
  while (!s.winner) {
    const p = s.players[s.turn],
      h = p.side === 'hunter',
      side = h ? 'H' : 'R'
    const trail = (history[p.id] ??= [p.station])
    const local = h ? localSignals(s, p) : []
    const run = deepSeekTurn(s, ask, audit)
    const after = await legal(usage, () => run(() => true)).catch(async (e) => {
      await save()
      throw e
    })
    if (!after) throw Error('回合异常')
    const { next, step } = after
    const q = next.players[s.turn]
    const inc = (k: string, n = 1) => {
      stats[k] = (stats[k] ?? 0) + n
    }
    inc('turns')
    inc(side + 'Turns')
    inc(side + 'Stops', q.stats.stops - p.stats.stops)
    if (local.length) inc('contacts')
    if (!h && q.hidden) inc('cloaked')
    if (!h && q.visits.length > p.visits.length) inc('meetings')
    if (step?.path.length && q.station === trail.at(-2) && q.station !== p.station) {
      inc(side + 'Reverse')
      if (p.station === trail.at(-3)) {
        inc(side + 'Loop')
        const list = (examples[side + 'Loop'] ??= [])
        if (list.length < 3) list.push([s.round, p.role, ...trail.slice(-3), q.station].join('/'))
      }
    }
    trail.push(q.station)
    if (trail.length > 4) trail.shift()
    s = next
    if (stats.turns % 28 === 0) await save()
    if (stats.turns > 300 || usage.calls > 780) throw Error('对局回合超限')
  }
  const result = score(s)
  const record = {
    board: board.id,
    seed,
    arm,
    rounds: s.round,
    result,
    stats,
    examples,
    usage,
    seats: s.players.map((p) => [
      p.role,
      p.ability,
      p.stats.skills,
      p.stats.cards,
      p.stats.stops,
      p.stats.catches,
      p.visits.length,
      p.retiredAt,
    ]),
  }
  await write(file, record)
  await unlink(tmp).catch(() => {})
  complete++
  console.log(
    complete,
    prefix,
    'R' + s.round,
    result.escaped + '/' + result.caught + '/' + result.active,
    'scan',
    stats.positive ?? 0,
    stats.scans ?? 0,
    'calls',
    usage.calls,
    'invalid',
    usage.invalid,
  )
  network(map).distances.clear()
}
let cursor = 0
const ticker = setInterval(
  () => console.log('progress', complete + '/' + tasks.length, 'requests', reqs, 'units', spent),
  30000,
)
try {
  await Promise.all(
    Array.from({ length: Math.min(jobs, tasks.length) }, async () => {
      while (cursor < tasks.length && !stop) {
        const task = tasks[cursor++]
        try {
          await play(task)
        } catch (e) {
          if (!stop) stop = (e as Error).message
          console.error(task.board.id, task.arm, stop)
        }
      }
    }),
  )
} finally {
  clearInterval(ticker)
  await dispatcher.close()
}
console.log({ complete, reqs, spent })
if (stop || complete !== tasks.length) process.exitCode = 1
