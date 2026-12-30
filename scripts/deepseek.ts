// Each API-controlled seat decides independently with no local fallback.
// Only an explicit --duel option assigns the opposite team to the game AI.
import { EnvHttpProxyAgent, fetch } from 'undici'
import { stageById } from '../src/ui/hub/campaign'
import { baseUnit } from '../src/ui/hub/heroes'
import { startStage } from '../src/ui/hub/endgame'
import { cityBoard } from '../src/maps/catalog'
import { parseArgs } from 'node:util'
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { boards } from '../src/maps/catalog'
import { resizeTeams } from '../src/teamSizes'
import { skillChoices, abilities } from '../src/game/abilities'
import { createGame } from '../src/game/engine'
import { chooseStart, deepSeekTurn, IllegalDecision } from '../src/game/deepseek'
import type { Memories } from '../src/game/strategy/memory'
import { opening, type Positions } from '../src/game/setup'
import { score } from '../src/game/score'
import { roles } from '../src/game/roles'
import { network } from '../src/game/rail'
import type { GameState, Settings } from '../src/game/types'
import { draftQuestion, systemRules } from './seat'
import { model, liveRules, readDecision } from './liveAi'

const { values: v } = parseArgs({
  options: {
    map: { type: 'string', default: 'shanghai-full' },
    games: { type: 'string' },
    duel: { type: 'string' },
    size: { type: 'string' },
    hunters: { type: 'string' },
    seed: { type: 'string', default: '33800276' },
    play: { type: 'boolean' },
    resume: { type: 'boolean' },
  },
})
const stage = stageById(v.duel)
if (
  v.duel !== undefined &&
  (!stage || v.games !== undefined || v.size !== undefined || v.hunters !== undefined)
)
  throw Error('换边对战需指定主线关卡编号，使用预设人数及两局同一开局。')
const count = stage ? 2 : Number(v.games ?? '1'),
  base = Number(v.seed)
const m = stage
  ? cityBoard(stage.city)
  : boards.find((e) => e.id === v.map || e.id.split('-')[0] === v.map || e.board.name === v.map)?.board
if (
  !m ||
  !Number.isSafeInteger(base) ||
  base < 0 ||
  base > 0xffffffff ||
  !Number.isSafeInteger(count) ||
  count < 1 ||
  count > 5
)
  throw Error('请选择真实棋盘、1–5 局及有效地图种子')
const map = m
const defaults = resizeTeams(map, map.settings, {
  runners: v.size === undefined ? undefined : Number(v.size),
  hunters: v.hunters === undefined ? undefined : Number(v.hunters),
})
const size = defaults.runners
if (!v.play) {
  console.log(
    '未调用 API。' +
      (stage ? stage.id + ' · ' + stage.title + ' · 电脑与 DeepSeek 换边，' : '') +
      map.name +
      ' ' +
      size +
      ' 逃 ' +
      defaults.hunters +
      ' 追，' +
      count +
      ' 局。附加 --play 才会通过 DeepSeek 付费执行。',
  )
  process.exit()
}
if (!process.env.DEEPSEEK_API && !process.env.DEEPSEEK_API_KEY) {
  try {
    process.loadEnvFile('.env')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'ENOENT') throw err
  }
}
const token = process.env.DEEPSEEK_API?.trim() || process.env.DEEPSEEK_API_KEY?.trim()
if (!token) throw Error('缺少 .env 中的 DEEPSEEK_API')
const dispatcher = new EnvHttpProxyAgent()
const dir = 'tmp/seat-run'
const path =
  dir +
  '/' +
  (stage ? 'duel-' + stage.id + '-' : '') +
  map.id +
  '-' +
  size +
  'v' +
  defaults.hunters +
  '-' +
  base +
  '-' +
  count +
  '.json'
type Usage = { calls: number; tokens: number; replies: number; cached: number; invalid: number }
type Position = {
  memories: Memories
  settings: Settings
  positions: Positions
  state?: GameState
  actions: number
  stories: number
  emissions: number
  cloaks: number
  switches: number
  usage: Usage
}
type Reply = Record<string, unknown>
const checkpoint = async (s: Position, index: number) => {
  const data = { index, ...s, state: s.state ? { ...s.state, map: undefined } : undefined }
  await writeFile(path + '.part', JSON.stringify(data), { mode: 0o600 })
  await rename(path + '.part', path)
}
const limit = stage ? 180 : 440
async function query(prompt: string, usage: Usage, live = false) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (usage.calls >= limit || usage.tokens >= 425000 || usage.replies >= 24000)
      throw Error('达到本局用量上限，停止请求')
    usage.calls++
    let r: Awaited<ReturnType<typeof fetch>> | undefined
    try {
      r = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        dispatcher,
        redirect: 'error',
        signal: AbortSignal.timeout(45000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          thinking: { type: 'disabled' },
          response_format: { type: 'json_object' },
          max_tokens: 88,
          messages: [
            { role: 'system', content: live ? liveRules : systemRules },
            { role: 'user', content: prompt },
          ],
        }),
      })
    } catch {
      /* A network fault does not authorize a local move. */
    }
    if (!r || r.status === 429 || r.status >= 500) {
      if (attempt < 2) await new Promise((ok) => setTimeout(ok, 1200 * 2 ** attempt))
      continue
    }
    if (!r.ok) throw Error('DeepSeek HTTP ' + r.status + '，未采用替代模型')
    const body = (await r.json()) as {
      model: string
      usage: { prompt_tokens: number; completion_tokens: number; prompt_cache_hit_tokens?: number }
      choices: { message: { content: string } }[]
    }
    if (body.model !== model) throw Error('返回的模型与要求不符，停止请求')
    if (usage.calls === 1) console.error('API model', model)
    if (
      !body.usage ||
      !body.choices?.length ||
      !Number.isSafeInteger(body.usage.prompt_tokens) ||
      body.usage.prompt_tokens < 0 ||
      !Number.isSafeInteger(body.usage.completion_tokens) ||
      body.usage.completion_tokens < 0
    )
      throw Error('API 结果不完整')
    usage.tokens += body.usage.prompt_tokens
    usage.replies += body.usage.completion_tokens
    usage.cached += body.usage.prompt_cache_hit_tokens ?? 0
    try {
      const text = body.choices[0].message.content
      const action = live ? readDecision(text) : JSON.parse(text)
      if (action && typeof action === 'object' && !Array.isArray(action)) return action as Reply
    } catch {
      /* Ask again. Never print raw text or confidential replies. */
    }
  }
  throw Error('DeepSeek 请求失败，保留断点')
}
const indexOf = (value: unknown, length: number) =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < length ? value : -1
async function ask(prompt: string, s: Position, submit: (action: Reply) => boolean) {
  for (let i = 0; i < 4; i++) {
    const answer = await query(
      prompt + (i ? '\n上次操作无效。请严格按本次可选编号选择单个有效操作。仅输出 JSON。' : ''),
      s.usage,
    )
    if (submit(answer)) return
    s.usage.invalid++
  }
  throw Error('连续四次非法操作，停止且保留断点')
}
const empty = (): Position => ({
  memories: {},
  settings: { ...defaults, abilities: {}, runnerRoles: [], hunterRoles: [] },
  positions: { runners: [], hunters: [] },
  actions: 0,
  stories: 0,
  emissions: 0,
  cloaks: 0,
  switches: 0,
  usage: { calls: 0, tokens: 0, replies: 0, cached: 0, invalid: 0 },
})
async function play(index: number, game: Position) {
  game.memories ??= {}
  const request = (prompt: string) => query(prompt, game.usage, true)
  async function retry<T>(decide: () => Promise<T>): Promise<T> {
    for (let i = 0; i < 4; i++) {
      try {
        return await decide()
      } catch (e) {
        if (!(e instanceof IllegalDecision)) throw e
        game.usage.invalid++
      }
    }
    throw Error('连续四次非法操作，停止且保留断点')
  }
  const seed = stage ? base : (base + Math.imul(index, 0x9e3779b1)) >>> 0
  const cpu = stage ? (index === 0 ? 'runner' : 'hunter') : undefined
  if (stage) {
    game.state ??= startStage(
      stage,
      stage.options[0],
      { [stage.options[0]]: baseUnit(stage.options[0]) },
      seed,
    ).s
    console.error(
      stage.id + ' · 电脑控制' + (cpu === 'runner' ? '逃方' : '追方') + '，其他席位由 DeepSeek 控制',
    )
  } else {
    const s = game.settings
    const o = opening(map, s, seed)
    const sides = ['runner', 'hunter'] as const
    for (const stage of ['draft', 'placement'])
      for (const side of sides) {
        const crew = side === 'runner' ? s.runnerRoles! : s.hunterRoles!
        const positions = side === 'runner' ? game.positions.runners : game.positions.hunters
        for (
          let i = stage === 'draft' ? crew.length : positions.length;
          i < (side === 'runner' ? s.runners : s.hunters);
          i++
        ) {
          if (stage === 'draft') {
            const { prompt, available } = draftQuestion(map, s, side, i, o)
            await ask(prompt, game, (a) => {
              const role = available[indexOf(a.role, available.length)],
                skill = indexOf(a.skill, role ? skillChoices(role).length : 0)
              if (!role || skill < 0) return false
              crew.push(role)
              s.abilities![side + (i + 1)] = skillChoices(role)[skill]
              return true
            })
          } else {
            const options = side === 'runner' ? o.runners : o.hunters
            positions.push(await retry(() => chooseStart(request, map, s, side, i, options, positions, o)))
          }
          await checkpoint(game, index)
        }
      }
    game.state ??= createGame(map, s, seed, game.positions)
    console.error(map.name + ' #' + (index + 1) + ' 已完成双盲选角和部署')
  }
  const bots = stage ? await import('../src/game/ai') : undefined
  const seats = bots?.createAgents(game.state, game.memories)
  while (!game.state.winner) {
    const before: GameState = game.state
    const active = before.players[before.turn]
    // The CLI uses the same seat projection and action planner as the client.
    // A rejected reply retries the current choice, never a previously paid scan.
    let events = 0,
      emissions = 0
    const playRemote = () => {
      const run = deepSeekTurn(
        before,
        request,
        (s, _menu, { next }) => {
          events += Number(!!s.pending)
          emissions += Math.max(0, next.intel.echoes.length - s.intel.echoes.length)
        },
        (game.memories[active.id] ??= {}),
      )
      return retry(() => run(() => true))
    }
    const local = bots && seats && active.side === cpu
    const result = local ? bots.takeTurn(before, seats[active.id]) : await playRemote()
    if (!result || result.next === before || result.next.phase === 'choice') throw Error('未完成本席操作')
    const { next, step } = result
    const after = next.players[before.turn]
    if (before.phase !== 'choice') {
      game.actions++
      game.cloaks += Number(after.hidden)
    }
    game.stories += local ? after.stats.finds - active.stats.finds : events
    game.emissions += local ? Math.max(0, next.intel.echoes.length - before.intel.echoes.length) : emissions
    if (step && step.legs.length > 1 && after.stats.stops - active.stats.stops > step.legs[0].steps)
      game.switches++
    game.state = next
    await checkpoint(game, index)
    if (before.round !== next.round)
      console.error(
        'R' + before.round + ' 完成 / ' + game.actions + ' 次行动 / ' + game.usage.calls + ' 次请求',
      )
  }
  const t = game.state
  const scans = t.intel.reports.map((r) => [r.round, r.kind, r.cost, r.count, r.heat ?? r.mixed ?? null])
  const lineup = t.players.map((p) => roles[p.role].name + '·' + abilities[p.ability].name)
  const retire = t.players
    .filter((p) => p.side === 'runner')
    .map((p) => [p.retiredAt, p.visits.length, p.escaped ? '撤离' : p.captured ? '被捕' : '滞留'])
  console.log(
    JSON.stringify({
      model,
      ...(stage ? { stage: stage.id, cpu, remaining: stage.rounds } : {}),
      board: map.id,
      seed,
      lineup,
      rounds: t.round,
      actions: game.actions,
      result: score(t),
      retire,
      scans,
      emissions: game.emissions,
      cloaks: game.cloaks,
      changes: game.switches,
      stories: game.stories,
      cards: t.players.reduce((n, p) => n + p.stats.cards, 0),
      skills: t.players.reduce((n, p) => n + p.stats.skills, 0),
      usage: game.usage,
    }),
  )
  network(map).distances.clear()
}
await mkdir(dir, { recursive: true, mode: 0o700 })
let i = 0,
  game = empty()
if (v.resume) {
  const previous = JSON.parse(await readFile(path, 'utf8'))
  i = previous.index
  game = previous
  if (game.state) game.state.map = map
} else await writeFile(path, JSON.stringify({ index: 0, ...game }), { flag: 'wx', mode: 0o600 })
for (; i < count; i++) {
  try {
    await play(i, game)
  } catch (err) {
    await checkpoint(game, i)
    throw err
  }
  game = empty()
  if (i < count - 1) await checkpoint(game, i + 1)
}
await unlink(path)
