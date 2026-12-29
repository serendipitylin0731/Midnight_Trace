import { abilities, canCast, equipped } from './abilities'
import { observe } from './ai'
import { cards } from './cards'
import { canUseCard, castSkill, decide, legalMoves, move, probe, roll, useCard } from './engine'
import { coverage, footprint, price, scanCost, scanBlock, sweepKinds, sweeps, type ScanOrder } from './intel'
import { availableMeetings, bulletin, needsStamp, willEscape } from './operations'
import { network } from './rail'
import { roles, roleIds } from './roles'
import { objective, situation } from './seatContext'
import { rankStarts, type StartGoals } from './setup'
import { projection, reachLabel } from './sight'
import { escapePlan } from './strategy/escape'
import { pursuitPlan } from './strategy/pursuit'
import { pursuit } from './threat'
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
  const ranked = rankStarts(map, side, options, locked, goals, id).slice(0, 18)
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

// Limit only the menu sent to the model. Coverage uses public geometry,
// never the signal count a scan would return.
function scans(s: GameState, targets: string[], suggested: ScanOrder | null) {
  const orders: ScanOrder[] = []
  if (scanBlock(s)) return orders
  const p = s.players[s.turn]
  const reach = projection(s.map, p)
  const centers = new Set([suggested?.center, ...targets, p.station])
  for (const kind of sweepKinds) {
    if (scanBlock(s, kind)) continue
    const candidates: ScanOrder[] = []
    for (const center of centers) {
      if (!center || !reach.has(center)) continue
      if (kind === 'line') {
        const lines = network(s.map).lines.get(center) ?? []
        for (const line of lines) candidates.push({ kind, center, line: line.id })
      } else candidates.push({ kind, center })
    }
    if (suggested?.kind === kind) candidates.unshift(suggested)
    const seen = new Set<string>()
    for (const order of candidates) {
      if (seen.has(order.center) || !footprint(s, order)) continue
      orders.push(order)
      seen.add(order.center)
      if (seen.size === 2) break
    }
  }
  return orders
}

type Option = { move: number } | { skill: true } | { cards: number[] } | { scan: number }

function question(s: GameState) {
  const options: Option[] = []
  const p = s.players[s.turn]
  const { context, foes, targets } = situation(s)
  context[0] = title + context[0]
  if (s.pending) {
    context.push(
      s.pending.name,
      ...s.pending.options.map((o, i) => i + ' ' + o.label + ' ' + o.desc),
      '只输出一个 JSON 对象，唯一字段 choice 是所选事件行首的整数编号。',
    )
    return { prompt: context.join('\n'), moves: [], usable: [], orders: [], options }
  }
  const runner = p.side === 'runner'
  const view = observe(s, p.id)
  const chase = runner ? null : pursuitPlan(view)
  const evaluate = chase?.score ?? escapePlan(view)
  const risk = runner ? pursuit(view) : null
  const contacts = new Set(view.intel.local)
  const meetings = runner ? availableMeetings(s, p) : s.meetings
  const stamp = runner && needsStamp(s, p)
  const usable = p.hand.filter((id) => canUseCard(s, id))
  const skill = abilities[p.ability]
  const suggested = chase?.scan() ?? null
  const orders = scans(view, [...Object.values(view.sightings).map((x) => x.station), ...targets], suggested)
  context.push(
    '联络 ' +
      s.meetings.join('/') +
      '。验票 ' +
      (s.ops.checkpoints.join('/') || '无需') +
      '。出口 ' +
      s.exits.join('/'),
    '天赋 ' + roles[p.role].desc,
  )
  if (s.ops.now) context.push('当前事件 ' + bulletin(s, s.ops.now).desc)
  if (s.cast) context.push('本次已发动 ' + skill.name + ' ' + skill.desc)
  if (s.playedCards?.length) context.push('本次已使用 ' + s.playedCards.map((id) => cards[id].name).join('/'))
  // Use a single, unambiguous numbering scheme. Preparation and movement
  // get separate entries and never share an example reply with a valid move.
  const offer = (action: Option, label: string) => {
    context.push(options.length + ' ' + label)
    options.push(action)
  }
  if (canCast(s) || usable.length || orders.length) {
    context.push(
      '准备行动。使用后仍能选路、连续用卡。技能不用不会积攒次数，优先利用能增加行动点、换乘或支援的效果。',
    )
    if (canCast(s)) offer({ skill: true }, '技能 ' + skill.name + ' ' + skill.desc)
    usable.forEach((id, i) => offer({ cards: [i] }, '道具 ' + cards[id].name + ' ' + cards[id].desc))
  }
  let surveyIndex = -1
  if (orders.length) {
    context.push(
      '扫描扣' +
        scanCost(s.map) +
        '行动点，还能走' +
        (s.points - scanCost(s.map)) +
        '点。全队隔轮可扫，现有情报' +
        s.intel.energy +
        '。回报只有信号数，隐身免扫，假人也计数。',
    )
    orders.forEach((order, i) => {
      const count = coverage(s.map, footprint(view, order)!).length
      const priority =
        suggested &&
        suggested.kind === order.kind &&
        suggested.center === order.center &&
        suggested.line === order.line
      if (priority) surveyIndex = options.length
      offer(
        { scan: i },
        sweeps[order.kind].name +
          ' ' +
          order.center +
          (order.line ? '/' + order.line : '') +
          ' 覆盖' +
          count +
          '站 耗' +
          price(view, order.kind) +
          '情报' +
          (priority ? ' 根据公开线索建议侦察' : ''),
      )
    })
  }
  // Route evaluation is an advisory estimate on the masked view. The
  // model picks a specific legal path, including its transfers and fare.
  const last = view.intel.reports.at(-1)
  const swept =
    last?.round === s.round && last.count > 0 && last.heat !== false ? new Set(coverage(s.map, last)) : null
  const routes = legalMoves(s).map((m) => ({ m, estimate: evaluate(view, m) }))
  routes.sort((a, b) => b.estimate - a.estimate)
  const shortlist = routes.slice(0, 16)
  const hold = routes.find(({ m }) => !m.path.length && !m.legs.length)
  if (hold && !shortlist.includes(hold)) shortlist.push(hold)
  context.push(
    '直接走会结束行动。终点/线路 费用 局势估分(越大越好，仅比较路线)。' +
      (runner ? '优先撤离，避开追方可达站。' : '优先经过可抓目标，其次拦截信号或预判去路。'),
  )
  for (const [i, { m, estimate }] of shortlist.entries()) {
    const labels = []
    const finish = runner && willEscape(s, p, m)
    if (finish) labels.push('可立即撤离，离场后安全')
    else if (runner) {
      if (m.path.length && meetings.includes(m.to)) labels.push('联络站')
      if (stamp && m.path.some((n) => s.ops.checkpoints.includes(n))) labels.push('途经验票')
      if (risk?.get(m.to)?.close) labels.push('追方可达')
    } else {
      if (m.path.some((n) => foes.includes(n))) labels.push('可抓获')
      else if (m.path.some((n) => contacts.has(n))) labels.push('经过信号')
      if (swept && m.path.some((n) => swept.has(n))) labels.push('穿过有信号的扫描区')
      if (targets.includes(m.to)) labels.push('布防')
    }
    if (!finish && m.path.length && view.chances.includes(m.to)) labels.push('机会')
    if (m.deposit) labels.push('预付换乘')
    if (!finish && m.to !== p.station && m.to === p.previous?.from)
      labels.push(p.previous?.reversed ? '反复折返' : '回头')
    const route = m.legs.length ? m.to + '/' + m.legs.map((l) => l.line).join('→') : '待命'
    offer({ move: i }, [route, m.cost, Math.round(estimate * 10) / 10, ...labels].join(' '))
  }
  context.push(
    runner
      ? '能撤离直接撤离。否则先考虑技能与道具，再推进目标。'
      : surveyIndex >= 0
        ? '当前没有可见敌人或近距信号。公开线索显示有侦察价值，优先考虑编号' +
          surveyIndex +
          '的扫描，让本席和后续队友按回报调整路线。若有更好的选择，可以保留情报。'
        : '可抓获或能经过附近信号就优先追击。没有目标则结合线索分头堵路，利用技能和道具赶路，避免原地等待。',
    '只选一个操作。仅输出一个 JSON 对象，唯一字段 pick 是行首的整数编号，取值 0 至 ' +
      (options.length - 1) +
      '。',
  )
  return { prompt: context.join('\n'), moves: shortlist.map(({ m }) => m), usable, orders, options }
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
    if (!canCast(s)) throw new IllegalDecision()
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
) {
  let s = roll(initial)
  let step: Move | undefined
  let pending: Promise<ReturnType<typeof submit>> | undefined
  return async (active: () => boolean) => {
    while (active()) {
      if (!pending) {
        const menu = question(s)
        pending = ask(menu.prompt).then((raw) => {
          const result = submit(s, menu, raw)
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
        if (s.winner || s.turn !== initial.turn || s.round !== initial.round) return { next: s, step }
      } catch (error) {
        if (!active()) return
        pending = undefined
        throw error
      }
    }
  }
}
