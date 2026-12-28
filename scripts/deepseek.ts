// One unshared API conversation per decision. This program is only a referee:
// no import from game/ai and no locally chosen actions on errors or retries.
import { parseArgs } from 'node:util'
import { mkdir, readFile, rename, writeFile, unlink } from 'node:fs/promises'
import { boards } from '../src/maps/catalog'
import { teamSetup,resizeTeams,hunterCounts } from '../src/teamSizes'
import { skillChoices, canCast, abilities } from '../src/game/abilities'
import { canUseCard, castSkill, createGame, decide, move, probe, roll, useCard } from '../src/game/engine'
import { footprint, scanBlock, sweepKinds, type ScanOrder } from '../src/game/intel'
import { opening, type Positions } from '../src/game/setup'
import { score } from '../src/game/score'
import { roles } from '../src/game/roles'
import { network } from '../src/game/rail'
import type { GameState, Settings } from '../src/game/types'
import { draftQuestion, placementQuestion, decisionQuestion, tacticsQuestion, systemRules } from './seat'

const model = 'deepseek-flash'
const { values: v } = parseArgs({
  options: {
    map: { type: 'string', default: 'shanghai-full' },
    games: { type: 'string', default: '1' },
    size: { type: 'string', default: '3' },
    hunters:{type:'string'},
    seed: { type: 'string', default: '33800276' },
    play: { type: 'boolean' },
    resume: { type: 'boolean' },
  },
})
const count = Number(v.games),
  size = Number(v.size),
  base = Number(v.seed)
const m = boards.find((e) => e.id === v.map)?.board
if (
  !m ||
  !Number.isSafeInteger(base) ||
  base < 0 ||
  base > 0xffffffff ||
  !Number.isSafeInteger(count) ||
  count < 1 ||
  count > 5 ||
  (size !== 2 && size !== 3 && size !== 4) ||
  (v.hunters!==undefined && (!hunterCounts.some(n=>n===Number(v.hunters))||Number(v.hunters)<=size))
)
  throw Error('请选择真实棋盘、1–5 局及有效队伍规模')
const map = m
const preset=size===3?map.settings:map.mode==='full'?teamSetup(map,size):{runners:size,hunters:size===2?3:6}
const defaults = resizeTeams(map.settings, {...preset,hunters:v.hunters===undefined?preset.hunters:Number(v.hunters)})
if (!v.play) {
  console.log(
    '未调用 API。' +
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
const dir = 'tmp/seat-run'
const path = dir + '/' + map.id + '-' + size + 'v' + defaults.hunters + '-' + base + '-' + count + '.json'
type Usage = { calls: number; tokens: number; replies: number; cached: number; invalid: number }
type Position = {
  aims: Record<string, string>
  planned?: boolean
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
const limit = 440
async function query(prompt: string, usage: Usage) {
  for (let attempt = 0; attempt < 3; attempt++) {
    if (usage.calls >= limit || usage.tokens >= 425000 || usage.replies >= 24000)
      throw Error('达到本局用量上限，停止请求')
    usage.calls++
    let r: Response | undefined
    try {
      r = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        redirect: 'error',
        signal: AbortSignal.timeout(45000),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          thinking: { type: 'disabled' },
          response_format: { type: 'json_object' },
          max_tokens: 88,
          messages: [
            { role: 'system', content: systemRules },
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
      const action = JSON.parse(body.choices[0].message.content)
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
  aims: {},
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
  const seed = (base + Math.imul(index, 0x9e3779b1)) >>> 0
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
              skill = indexOf(a.skill, 4)
            if (!role || skill < 0) return false
            crew.push(role)
            s.abilities![side + (i + 1)] = skillChoices(role)[skill]
            return true
          })
        } else {
          const { prompt, available } = placementQuestion(map, s, side, i, o, positions)
          await ask(prompt, game, (a) => {
            const n = available[indexOf(a.start, available.length)]
            if (!n) return false
            positions.push(n)
            return true
          })
        }
        await checkpoint(game, index)
      }
    }
  game.state ??= createGame(map, s, seed, game.positions)
  console.error(map.name + ' #' + (index + 1) + ' 已完成双盲选角和部署')
  while (!game.state.winner) {
    const t = roll(game.state)
    const player = t.players[t.turn]
    if (!t.pending && !game.planned) {
      const { prompt, names, usable } = tacticsQuestion(t, game.aims[player.id])
      await ask(prompt, game, (a) => {
        const aim = names[indexOf(a.aim, names.length)]
        if (!aim) return false
        let next = t
        if (a.skill === true || a.skill === 1) {
          if (!canCast(t)) return false
          next = castSkill(t)
        }
        if (a.card != null && a.card !== -1) {
          const card = usable[indexOf(a.card, usable.length)]
          if (!card || !canUseCard(next, card)) return false
          next = useCard(next, card)
        }
        if (a.scan && a.scan !== 'none') {
          if (
            typeof a.scan !== 'string' ||
            !sweepKinds.includes(a.scan as ScanOrder['kind']) ||
            typeof a.center !== 'string'
          )
            return false
          const order: ScanOrder = {
            kind: a.scan as ScanOrder['kind'],
            center: a.center,
            line: a.line == null ? undefined : String(a.line),
          }
          if (!footprint(next, order) || scanBlock(next, order.kind)) return false
          next = probe(next, order)
          game.actions++
        } else game.planned = true
        game.emissions += Math.max(0, next.intel.echoes.length - t.intel.echoes.length)
        game.state = next
        game.aims[player.id] = aim
        return true
      })
      await checkpoint(game, index)
      continue
    }
    const { moves, prompt } = decisionQuestion(t, game.aims[player.id])
    await ask(prompt, game, (a) => {
      let next = t
      if (t.phase === 'choice' && t.pending) {
        next = decide(t, indexOf(a.choice, t.pending.options.length))
        if (next !== t) game.stories++
      } else {
        const selected = moves[indexOf(a.move, moves.length)]
        if (!selected) return false
        next = move(t, selected)
        if (
          next !== t &&
          selected.legs.length > 1 &&
          next.players[t.turn].stats.stops - player.stats.stops > selected.legs[0].steps
        )
          game.switches++
      }
      if (next === t) return false
      game.planned = false
      if (next.turn !== t.turn || next.phase === 'choice' || next.winner) {
        if (t.phase !== 'choice') {
          game.actions++
          game.cloaks += Number(next.players[t.turn].hidden)
        }
      }
      game.emissions += Math.max(0, next.intel.echoes.length - t.intel.echoes.length)
      game.state = next
      return true
    })
    await checkpoint(game, index)
    if (t.round !== game.state.round)
      console.error('R' + t.round + ' 完成 / ' + game.actions + ' 次行动 / ' + game.usage.calls + ' 次请求')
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
