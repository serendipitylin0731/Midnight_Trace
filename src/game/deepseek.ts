import { abilities, equipped } from './abilities'
import { observe } from './ai'
import { cards } from './cards'
import { canUseCard, castSkill, decide, move, probe, roll, useCard } from './engine'
import { coverage, price, scanCost, sweeps } from './intel'
import { bulletin } from './operations'
import { currentPatrol } from './patrol'
import { daySeed } from './random'
import { roles, roleIds } from './roles'
import { objective, situation } from './seatContext'
import { rankStarts, type StartGoals } from './setup'
import { reachLabel } from './sight'
import { think, type RouteChoice } from './strategy/tactics'
import { previousTurn, rememberTurn, type Observation, type SeatMemory } from './strategy/memory'
import type { BoardMap, GameState, Move, Settings, Side } from './types'

export type Ask = (prompt: string) => Promise<unknown>
export class IllegalDecision extends Error {
  constructor() {
    super('返回的操作无效')
  }
}
function reply(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new IllegalDecision()
  return raw as Record<string, unknown>
}
function index(id: unknown, size: number) {
  if (typeof id !== 'number' || !Number.isInteger(id) || id < 0 || id >= size) throw new IllegalDecision()
  return id
}
const title = '零时暗线 · '

// The caller only supplies this side's reserved stations. A human in the
// last slot is already locked when the computer in the first slot chooses.
export async function chooseStart(
  ask: Ask,
  map: BoardMap,
  settings: Settings,
  side: Side,
  seat: number,
  options: readonly string[],
  locked: readonly string[],
  goals: StartGoals,
) {
  const ids = (side === 'runner' ? settings.runnerRoles : settings.hunterRoles) ?? roleIds(side)
  const id = ids[seat]
  const skill = abilities[equipped(id, settings.abilities?.[side + (seat + 1)])]
  const candidates = rankStarts(map, side, options, locked, goals, id)
  const spaced = candidates.filter((x) => x.spacing >= (side === 'hunter' ? 4 : 2))
  const pool = spaced.length >= 3 ? spaced : candidates
  // Give the model several viable flanks without filling the menu with
  // nearly identical stops on a single line.
  const ranked = pool
    .filter(
      (x, i) =>
        i < 2 ||
        (x.value >= pool[0].value - 4 && pool.slice(0, i).filter((n) => n.sector === x.sector).length < 2),
    )
    .slice(0, 8)
  const allies = locked.flatMap((at, i) => (at ? [roles[ids[i]].name + '@' + at] : []))
  const prompt = [
    title + objective(map, settings, side, seat),
    roles[id].name +
      ' · ' +
      reachLabel(id, map) +
      '。' +
      roles[id].desc +
      '。' +
      skill.name +
      ' ' +
      skill.desc,
    '双方盲选。队友已部署 ' + (allies.join('/') || '无') + '。所有人锁定后巡轨署获得夜渡盟全员起点。',
    '联络 ' +
      goals.meetings.join('/') +
      '。验票 ' +
      (goals.checkpoints?.join('/') || '无需') +
      '。出口 ' +
      goals.exits.join('/'),
    side === 'runner'
      ? '优先快速联络，保留多条后路，和队友分散突围。'
      : '分区布控，优先截断联络站通向出口的换乘要道，避免与队友重复覆盖。',
    ...ranked.map((r, i) => i + ' ' + r.station + ' ' + r.hint),
    '选择本席最合适的站。只输出一个 JSON 对象，唯一字段 start 是候选站行首的整数编号。',
  ].join('\n')
  const answer = reply(await ask(prompt))
  if (Object.keys(answer).length !== 1) throw new IllegalDecision()
  return ranked[index(answer.start, ranked.length)].station
}

type Option = { move: number } | { skill: true } | { cards: number[] } | { scan: number }

// Both providers reason over the same seat projection. The model receives
// consequences and alternatives, not a sort by an opaque numerical score.
function question(game: GameState, memory?: SeatMemory) {
  const s = observe(game, game.players[game.turn].id)
  const p = s.players[s.turn]
  const { context } = situation(s)
  const options: Option[] = []
  context[0] = title + context[0]
  if (s.pending) {
    context.push(
      s.pending.name,
      ...s.pending.options.map((o, i) => i + ' ' + o.label + ' ' + o.desc),
      '只输出一个 JSON 对象，唯一字段 choice 是所选事件行首的整数编号。',
    )
    return {
      prompt: context.join('\n'),
      moves: [],
      routes: [],
      usable: [],
      orders: [],
      options,
      allowSkill: false,
      observation: undefined,
    }
  }
  const runner = p.side === 'runner'
  const plan = think(s, undefined, memory)
  const prior = previousTurn(s, memory)
  const skill = abilities[p.ability]
  const patrol = currentPatrol(s)
  const hot = new Set(patrol?.circles.flatMap((c) => (c.count ? coverage(s.map, c) : [])))
  const paid = s.intel.reports.at(-1)
  const swept =
    paid?.round === s.round && paid.count > 0 && paid.heat !== false && !(paid.mixed && paid.count === 1)
      ? new Set(coverage(s.map, paid))
      : undefined
  if (prior?.intent?.target)
    context.push('上轮意向 ' + prior.intent.action + '·' + prior.intent.target + '。情报变化时可以改道。')
  if (plan.lost)
    context.push(
      '本席在 R' +
        plan.lost.round +
        ' 后失联，当时可能在 ' +
        plan.lost.stations.join('/') +
        '。推算换乘和离开方向，不要只返回旧站。',
    )
  if (plan.goal) context.push('按队友位置估计，本席可分区拦截 ' + plan.goal + ' 一带。优先核实新线索。')
  context.push(
    '联络 ' +
      (s.meetings.join('/') || '无需') +
      '。验票 ' +
      (s.ops.checkpoints.join('/') || '无需') +
      '。出口 ' +
      s.exits.join('/'),
    '天赋 ' + roles[p.role].desc,
  )
  if (s.ops.now) context.push('当前事件 ' + bulletin(s, s.ops.now).desc)
  if (s.ops.next?.round === s.round + 1) context.push('下轮预告 ' + bulletin(s, s.ops.next).desc)
  if (s.cast) context.push('已发动 ' + skill.name + ' ' + skill.desc)
  if (s.playedCards?.length) context.push('已使用 ' + s.playedCards.map((id) => cards[id].name).join('/'))
  function label(r: RouteChoice) {
    const m = r.move
    const hints = [r.intent.action]
    if (r.intent.target && r.intent.target !== m.to) hints.push('后续方向' + r.intent.target)
    if (r.intent.note) hints.push(r.intent.note)
    if (r.approach !== undefined && Number.isFinite(r.approach)) {
      const gain = Math.round(r.approach)
      if (gain > 0) hints.push('约推进' + gain + '点')
      if (gain < 0) hints.push('绕行约' + -gain + '点')
    }
    if (!runner) {
      const checked = m.path.filter((n) => hot.has(n))
      if (checked.length) hints.push('经过巡检信号区' + checked.length + '站')
      if (swept && m.path.some((at) => swept.has(at))) hints.push('经过手动扫描信号区')
    } else if (!r.decisive && r.risk !== undefined) {
      hints.push(r.risk > 0.8 ? '极危险' : r.risk > 0.48 ? '高风险' : r.risk > 0.18 ? '可能被截' : '风险较低')
    }
    if (!r.decisive && m.path.length && s.chances.includes(m.to)) hints.push('机会')
    if (!r.decisive && m.to !== p.station && p.previous?.from === m.to)
      hints.push(p.previous.reversed ? '反复折返' : '回头')
    return hints.join('·')
  }
  const offer = (action: Option, label: string) => {
    context.push(options.length + ' ' + label)
    options.push(action)
  }
  const primary = plan.selected
  const forced = plan.forced
  if (forced)
    context.push(
      runner ? '本轮可确定撤离，只列出能完成撤离的操作。' : '本轮有确定抓捕路线，只列出能完成抓捕的操作。',
    )
  const prep = plan.preparations.filter((r) =>
    forced
      ? r.chance > 0.9999 && r.steps.length <= primary.steps.length
      : r.value >= primary.value - 1.55 || (plan.scan && r.steps[0] && cards[r.steps[0]].effect.scanFilter),
  )
  const usable = prep.flatMap((r) => (r.steps[0] ? [r.steps[0]] : []))
  const allowSkill = prep.some((r) => r.steps[0] === null)
  if (prep.length) {
    context.push('准备后可继续行动。以下是本次操作与后续路线示例，按实际结果再决定。')
    for (const x of prep) {
      const [id, ...chain] = x.steps
      const item = id ? cards[id] : skill
      const name = id ? '道具 ' : '技能 '
      const option: Option = id ? { cards: [usable.indexOf(id)] } : { skill: true }
      const follow = chain.map((n) => (n ? cards[n].name : skill.name))
      const outcome = x.uncertain ? '随机分支示例' : '可达'
      offer(
        option,
        name +
          item.name +
          ' ' +
          item.desc +
          (follow.length ? ' 再用' + follow.join('→') : '') +
          ' ' +
          outcome +
          x.route.move.to +
          '·' +
          label(x.route),
      )
    }
  }
  // Keep more than one branch when a paid scan would separate likely routes.
  const surveys = plan.surveys
    .filter((r, i) => (!patrol || r.value > 0) && (i === 0 || r.value > 0 || r.order.kind === 'focus'))
    .slice(0, 4)
  const orders = surveys.map((r) => r.order)
  if (orders.length) {
    context.push(
      '手动扫描扣' +
        scanCost(s.map) +
        '点后剩' +
        (s.points - scanCost(s.map)) +
        '点，队内情报' +
        s.intel.energy +
        '。只报告圈内总数，全队隔轮可用。' +
        (plan.scan ? '有侦察价值，比较回报后本席或后续队友能否拦截。' : '没有明确用途就保留情报，优先移动。'),
    )
    for (const [i, r] of surveys.entries()) {
      const a = r.order
      offer(
        { scan: i },
        sweeps[a.kind].name +
          ' ' +
          a.center +
          (a.line ? '/' + a.line : '') +
          ' 覆盖' +
          r.stations +
          '站，核查' +
          r.focus +
          '方向，耗' +
          price(s, a.kind) +
          '情报',
      )
    }
  }
  const routes: RouteChoice[] = []
  const unique = new Set<string>()
  const floor = plan.moves[0].value - 1.8
  const haveSignal = plan.moves[0].signal
  for (const r of plan.moves) {
    if (forced ? !r.decisive : haveSignal ? !r.signal : r.value < floor) continue
    // On one uninterrupted ride the best landing represents that plan.
    // Keep separate branches, destinations, opportunities and risk profiles.
    const key = [
      r.decisive ? r.move.to : r.move.path[0],
      r.move.line,
      r.intent.action,
      r.intent.target,
      r.intent.note,
      !!r.move.deposit,
      s.chances.includes(r.move.to),
      !!r.risk && r.risk >= 0.4,
    ].join('|')
    if (unique.has(key)) continue
    unique.add(key)
    routes.push(r)
    if (routes.length === 5) break
  }
  const hold = plan.moves.find((r) => !r.move.legs.length)
  const justScanned = paid?.round === s.round && paid.hunterId === p.id
  if (hold && !forced && !routes.includes(hold) && (justScanned || (!haveSignal && hold.move.deposit)))
    routes.push(hold)
  // Stable permutation uses public data only. Changing the hidden seed, hand
  // or location cannot change menu order or alter tie breaks.
  const orderKey = (r: RouteChoice) =>
    daySeed([p.id, s.round, p.station, r.move.to, r.move.line, r.move.cost].join('|'))
  routes.sort((a, b) => orderKey(a) - orderKey(b))
  if (routes.length)
    context.push(
      '行程将结束本次行动，已计途中换乘。' +
        (runner
          ? '优先安全推进，时限将至则争取可撤离路线。'
          : '遇人即停，匿名信号可能是假人，沿路检查多站。') +
        (primary.steps.length && !primary.uncertain && primary.value > plan.moves[0].value + 1
          ? '本轮先用准备行动能明显改善行程。'
          : '行动点剩余会浪费，有效推进优先于少花点数。'),
    )
  for (const [i, r] of routes.entries()) {
    const m = r.move
    const name = m.legs.length ? m.to + '/' + m.legs.map((l) => l.line).join('→') : '待命'
    offer({ move: i }, name + ' ' + m.cost + '点 ' + label(r))
  }
  context.push(
    '仅选一个操作。只输出一个 JSON 对象，唯一字段 pick 是行首整数编号，取值 0 至 ' +
      (options.length - 1) +
      '。',
  )
  return {
    prompt: context.join('\n'),
    routes,
    moves: routes.map((r) => r.move),
    usable,
    orders,
    options,
    allowSkill,
    observation: plan.observation,
  }
}

function submit(s: GameState, menu: ReturnType<typeof question>, answer: unknown) {
  let a = reply(answer)
  if (a.pick !== undefined) {
    if (Object.keys(a).length !== 1) throw new IllegalDecision()
    a = menu.options[index(a.pick, menu.options.length)]
  }
  const keys = Object.keys(a)
  if (s.pending) {
    if (keys.length !== 1) throw new IllegalDecision()
    return { next: decide(s, index(a.choice, s.pending.options.length)) }
  }
  if (a.move !== undefined) {
    if (keys.length !== 1) throw new IllegalDecision()
    const step = menu.moves[index(a.move, menu.moves.length)]
    return { next: move(s, step), step }
  }
  if (keys.some((k) => !['skill', 'cards', 'scan'].includes(k))) throw new IllegalDecision()
  let next = s
  if (a.skill === true) {
    if (!menu.allowSkill) throw new IllegalDecision()
    next = castSkill(s)
  }
  if (a.cards !== undefined) {
    if (!Array.isArray(a.cards) || new Set(a.cards).size !== a.cards.length) throw new IllegalDecision()
    for (const n of a.cards) {
      const id = menu.usable[index(n, menu.usable.length)]
      if (!canUseCard(next, id)) throw new IllegalDecision()
      next = useCard(next, id)
    }
  }
  if (a.scan !== undefined) {
    const scanned = probe(next, menu.orders[index(a.scan, menu.orders.length)])
    if (scanned === next) throw new IllegalDecision()
    next = scanned
  }
  if (next === s) throw new IllegalDecision()
  return { next }
}

// One live turn is a private transaction. A pause can finish an in-flight
// request but cannot commit it, start a new request, or roll the dice twice.
export function deepSeekTurn(
  initial: GameState,
  ask: Ask,
  // The study referee measures *accepted* decisions. Nothing from this
  // callback is passed to the model or used in its decision.
  audit?: (before: GameState, menu: ReturnType<typeof question>, result: ReturnType<typeof submit>) => void,
  memory?: SeatMemory,
) {
  let s = roll(initial)
  let step: Move | undefined
  let seen: Observation | undefined
  let pending: Promise<ReturnType<typeof submit>> | undefined
  return async (active: () => boolean) => {
    while (active()) {
      if (!pending) {
        const menu = question(s, memory)
        pending = ask(menu.prompt).then((raw) => {
          const result = submit(s, menu, raw)
          if (menu.observation) {
            const actual = result.step ? menu.moves.indexOf(result.step) : -1
            seen = actual < 0 ? menu.observation : { ...menu.observation, intent: menu.routes[actual].intent }
          }
          audit?.(s, menu, result)
          return result
        })
      }
      try {
        const action = await pending
        if (!active()) return
        pending = undefined
        if (action.next === s) throw new IllegalDecision()
        s = action.next
        step = action.step ?? step
        if (s.winner || s.turn !== initial.turn || s.round !== initial.round) {
          rememberTurn(memory, initial, s.players[initial.turn].station, seen, step)
          return { next: s, step, intent: step ? seen?.intent : undefined }
        }
      } catch (error) {
        if (!active()) return
        pending = undefined
        throw error
      }
    }
  }
}
