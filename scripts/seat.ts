// DeepSeek is a player, never the referee. All messages are constructed from a
// whitelist. No game save, token, deployment plan or future RNG is serialized.
import { abilities, canCast, skillChoices } from '../src/game/abilities'
import { localSignals, nearStations, projection, reachLabel } from '../src/game/sight'
import { devices, visibleDevices } from '../src/game/devices'
import { cards } from '../src/game/cards'
import { canUseCard, legalMoves, visibleChances, visiblePlayers } from '../src/game/engine'
import { roles, organizations, roleIds } from '../src/game/roles'
import { meetingRule, objectives, needsMeeting, needsStamp, willEscape } from '../src/game/operations'
import { destinations, plan } from '../src/game/planner'
import { network, distance, bearingNames, bearing } from '../src/game/rail'
import {
  coverage,
  footprint,
  price,
  radiusFor,
  reportText,
  scanActionCost,
  scanBlock,
  sweepKinds,
} from '../src/game/intel'
import { sites } from '../src/game/stories'
import { score } from '../src/game/score'
import { pursuit } from '../src/game/threat'
import type { Opening } from '../src/game/setup'
import type { BoardMap, GameState, Side, Settings } from '../src/game/types'

export const systemRules =
  '你是《零时暗线》的一名玩家。只决定本席操作，争取本队胜利。只输出一个严格 JSON 对象，无解释。逃方各自按本局要求完成联络再停在出口离场，路过不算。每口限一人。全队过半逃脱胜，恰半平。追方经过逃方所在站立即抓人，逃方不能穿越追方。所有逃方先依次行动，再由追方依次行动。随时可少走，途中可换线，给出的合法选项已计换乘费用。'
function objective(map: BoardMap, settings: Settings, side: Side, index: number) {
  return (
    map.title +
    ' ' +
    settings.runners +
    '逃' +
    settings.hunters +
    '追，双方骰面' +
    settings.runnerDie +
    '/' +
    settings.hunterDie +
    '，上限' +
    settings.rounds +
    '轮。每名逃方联络目标 ' +
    (settings.contacts ?? 1) +
    ' 站。你是' +
    (side === 'runner' ? '逃' : '追') +
    '方第' +
    (index + 1) +
    '席。' +
    (map.mode === 'relay' ? '另须途经验票站。' : map.mode === 'night' ? '每三轮更换部分出口。' : '')
  )
}
function ability(id: string) {
  const a = abilities[id]
  return a.name + '(' + a.cooldown + '轮)' + a.desc
}
function roster(side: Side, s: Settings) {
  return (side === 'runner' ? s.runnerRoles : s.hunterRoles) ?? roleIds(side)
}
function point(map: BoardMap, n: string) {
  const [x, y] = map.stations[n]
  return [x, y].map(Math.round).join(',')
}
function location(map: BoardMap, n: string) {
  return (
    n +
    '(' +
    bearingNames[bearing(map, map.runnerStarts[0], n)] +
    distance(map, map.runnerStarts[0], n) +
    '站/' +
    network(map)
      .lines.get(n)
      ?.map((l) => l.id)
      .join(',') +
    ')'
  )
}
export function draftQuestion(map: BoardMap, s: Settings, side: Side, index: number, o: Opening) {
  const allies = roster(side, s).slice(0, index)
  const available = roleIds(side).filter((n) => !allies.includes(n))
  const orgs = [...new Set(available.map((n) => roles[n].org))]
  const team = allies.map((r, i) => roles[r].name + '·' + abilities[s.abilities?.[side + (i + 1)] ?? r].name)
  const prompt = [
    objective(map, s, side, index),
    '双方互盲。出口' +
      o.exits.join('/') +
      '。联络点' +
      o.meetings.join('/') +
      '。队友已选' +
      (team.join('/') || '暂无') +
      `。独立选择本席角色及技能。每人有被动和1个可选主动。扫描需${scanActionCost}行动点及全队情报，剩余点可移动。只报告信号数，隐身免扫，假人算信号。`,
    '主动按每人的列表从编号0开始。组织技见下表。本局没有激活搭档特性。',
    '组织技 ' + orgs.map((o) => organizations[o].name + '=' + ability(o)).join('|'),
    ...available.map(
      (id, i) =>
        i +
        ' ' +
        roles[id].name +
        ' ' +
        organizations[roles[id].org].name +
        ' ' +
        roles[id].desc +
        ' 可选 ' +
        skillChoices(id)
          .map((k, i) => i + ' ' + (k === roles[id].org ? '组织' : ability(k)))
          .join(' / ') +
        ' ' +
        reachLabel(id, map),
    ),
    '只输出 {"role":角色编号,"skill":主动编号}，两个值都是整数。',
  ].join('\n')
  return { available, prompt }
}
export function placementQuestion(
  map: BoardMap,
  s: Settings,
  side: Side,
  index: number,
  o: Opening,
  taken: string[],
) {
  const team = roster(side, s).slice(0, side === 'runner' ? s.runners : s.hunters)
  const available = (side === 'runner' ? o.runners : o.hunters).filter((n) => !taken.includes(n))
  const prompt = [
    objective(map, s, side, index),
    '盲选出生点。双方锁定后追方会获知全部逃方的出发站，之后不会跟踪更新。你是' +
      roles[team[index]].name +
      '，' +
      ability(s.abilities?.[side + (index + 1)] ?? team[index]) +
      '。本队已部署' +
      taken.map((n, i) => roles[team[i]].name + '@' + n).join('/') +
      '。括号为相对市中心的方向和站数/交路。' +
      meetingRule({ settings: s, meetings: o.meetings, gap: o.gap }),
    '出口 ' + o.exits.map((n) => location(map, n)).join(' '),
    '联络 ' + o.meetings.map((n) => location(map, n)).join(' '),
    '可选出生站，后缀>表示最近联络点和最少站数',
    ...available.map((n, i) => {
      const first = o.meetings.slice().sort((a, b) => distance(map, a, n) - distance(map, b, n))[0]
      return i + ' ' + location(map, n) + (first ? '>' + first + distance(map, first, n) : '')
    }),
    '只输出 {"start":出生站编号}',
  ].join('\n')
  return { available, prompt }
}

export function situation(s: GameState) {
  const p = s.players[s.turn],
    map = s.map
  const runner = p.side === 'runner',
    result = score(s)
  const visible = visiblePlayers(s, p.side)
  const base = objective(map, s.settings, p.side, s.turn - (runner ? 0 : s.settings.runners))
  const context = [
    base + ' R' + s.round + ' 已撤' + result.escaped + '被捕' + result.caught + '剩' + result.active,
    roles[p.role].name +
      '@' +
      p.station +
      '/' +
      (p.line ?? '-') +
      ' 本次剩' +
      s.points +
      '点' +
      (p.shield ? ' 有盾' : ''),
    '可见角色 ' +
      visible
        .filter((v) => v.id !== p.id)
        .map(
          (v) =>
            (v.side === 'runner' ? '逃' : '追') +
            roles[v.role].name +
            '@' +
            v.station +
            (v.line ? '/' + v.line : ''),
        )
        .join(' '),
  ]
  const foes = visible.filter((v) => v.side !== p.side).map((v) => v.station)
  const local = localSignals(s, p)
  const near = nearStations(map, p)
  context.push(
    reachLabel(p.role, map) +
      '（最短轨道站数）。近距范围 ' +
      [...near.keys()].join('/') +
      '。附近有敌方信号 ' +
      (local.join('/') || '无') +
      (runner ? '。' : '。隐身免显，假人也会亮信号，同站不计人数。'),
  )
  const traps = visibleDevices(s, p.side, p).filter((d) => d.side !== p.side)
  if (traps.length)
    context.push('视野内陷阱 ' + traps.map((d) => devices[d.kind].name + '@' + d.station).join('/'))
  const targets = runner
    ? objectives(s, p)
    : Array.from(
        new Set([
          ...foes,
          ...local,
          ...s.meetings,
          ...s.exits,
          ...s.intel.reports.slice(-2).map((r) => r.center),
        ]),
      )
  if (runner) {
    context.push(
      '已联络 ' +
        (p.visits.join('/') || '0') +
        '。' +
        meetingRule(s) +
        '当前要' +
        (needsStamp(s, p) ? '先途经验票站' : needsMeeting(s, p) ? '停靠联络站' : '停在出口') +
        '。隐身可躲过近距视野和常规扫描，仍能被经过的追方抓获，避免停在追方可达范围。',
    )
    if (s.intel.echoes.length) context.push('己方假人 ' + s.intel.echoes.map((e) => e.station).join('/'))
    const tap = s.intel.intercepted
    if (tap)
      context.push(
        '已截获 R' +
          tap.round +
          '扫描中心 ' +
          tap.center +
          (tap.kind === 'line'
            ? ' 交路' + tap.line + ' 区间 ' + coverage(s.map, tap).join('→')
            : ' 图上半径' + tap.radius),
      )
  } else {
    context.push(
      '尝试拦截，不要和队友扎堆。历史线索（不随移动更新） ' +
        Object.entries(s.sightings)
          .filter(([id]) => id.startsWith('runner'))
          .map(([, x]) => x.station + (x.origin ? '（出发站）' : '（R' + x.round + '目击）'))
          .join('/'),
    )
    for (const r of s.intel.reports.slice(-2)) context.push(reportText(r, s.map))
  }
  if (s.ops.shift) context.push('R' + s.ops.shift.round + '关闭' + s.ops.shift.closing.join('/'))
  return { context, foes, targets }
}
export function tacticsQuestion(s: GameState, previous?: string) {
  const p = s.players[s.turn],
    map = s.map,
    runner = p.side === 'runner'
  const { context, foes, targets } = situation(s)
  context.push(
    '被动 ' +
      roles[p.role].desc +
      '。出发坐标 ' +
      point(map, p.station) +
      '。公开对方阵容 ' +
      s.players
        .filter((q) => q.side !== p.side && !q.captured && !q.escaped)
        .map((q) => roles[q.role].name + '·' + abilities[q.ability].name)
        .join('/'),
  )
  const plans = destinations(map, p.station, p.line, targets, s.settings.transfer, {
    prepaid: p.prepaid,
    avoid: runner ? new Set(foes) : undefined,
  })
  const names = plans.map((d) => d.to)
  const modes = sweepKinds.filter((k) => !scanBlock(s, k))
  const listening = modes.includes('line')
  const legal = projection(map, p)
  // Only public geometry. Append the count to each route already listed,
  // so a short branch and a trunk at the same stop can be distinguished.
  function routeHint(center: string, line: string) {
    if (!listening || !legal.has(center)) return line
    const area = footprint(s, { center, kind: 'line', line })
    return line + '#' + (area ? coverage(map, area).length : 0)
  }
  const usable = p.hand.filter((id) => canUseCard(s, id))
  const skill = canCast(s)
  const fallback = runner
    ? '本次选一处作目标，下次可继续，也能改道。'
    : `你可围堵公开联络站或出口。扫描扣${scanActionCost}行动点和团队情报，剩余点可移动，点数用尽则结束。团队隔轮可再扫，信号含假人，隐身不计。`
  context.push('先做战术决策，剩余行动点可用于后续移动。' + fallback + (previous ? ' 上轮本人目标 ' + previous : ''))
  context.push(
    '目标 编号=站名(基础费用)' +
      (modes.length ? '@横纵坐标/交路' + (listening ? '#可监听站数' : '') : '') +
      ' ' +
      plans
        .map(
          ({ to, trip }, i) =>
            i +
            '=' +
            to +
            (s.exits.includes(to) ? '出口' : s.ops.checkpoints.includes(to) ? '验票' : '') +
            '(' +
            (to === p.station ? 0 : (trip?.cost ?? '封锁')) +
            ')' +
            (modes.length
              ? '@' +
                point(map, to) +
                '/' +
                network(map)
                  .lines.get(to)
                  ?.map((l) => routeHint(to, l.id))
                  .join(',')
              : ''),
        )
        .join(' '),
  )
  if (runner && needsMeeting(s, p)) context.push('之后可走出口 ' + s.exits.join('/'))
  if (!runner) {
    context.push(
      '团队情报 ' +
        s.intel.energy +
        '/10，每轮+1。' +
        (p.filter ? '装有' + (p.filter === 'heat' ? '热成像' : '鉴别器') : ''),
    )
    if (modes.length) {
      context.push(
        '可选扫描 ' +
          modes
            .map(
              (k) =>
                k +
                '耗' +
                price(s, k) +
                '情报，' +
                (k === 'line' ? '线路两边各至多' : '图上半径') +
                radiusFor(s, k),
            )
            .join('、') +
          '。只能选择以下范围内的中心，覆盖站数与信号数不同。',
      )
      if (listening)
        context.push(
          '线路监听只覆盖选中交路中心附近一段，最多半条线。到端点不补齐，不跨线。#0 为短线或接驳，不可监听。line 只填 # 前的交路编号。',
        )
      const circles = modes.filter((k) => k !== 'line')
      // This is the public map preview for each location. No counterfactual
      // scan is ever resolved and no private location is used for the counts.
      context.push(
        '可投放中心（站名=距离' +
          (listening ? '/交路#可监听站数' : '') +
          '）' +
          Array.from(
            legal,
            ([n, d]) =>
              n +
              '=' +
              d +
              (listening
                ? '/' +
                  network(map)
                    .lines.get(n)
                    ?.map((l) => routeHint(n, l.id))
                    .join(',')
                : ''),
          ).join(' '),
      )
      const centers = [...new Set([...targets, map.runnerStarts[0], p.station])].filter((n) => legal.has(n))
      context.push(
        circles.join('/') +
          '覆盖站数 ' +
          centers
            .map(
              (n) =>
                n +
                ' ' +
                circles.map((kind) => coverage(map, footprint(s, { kind, center: n })!).length).join('/'),
            )
            .join(' '),
      )
    }
    const last = s.intel.reports.at(-1)
    if (last && s.round - last.round < 3)
      context.push('上次覆盖 ' + coverage(map, last).slice(0, 45).join('/'))
  }
  context.push(
    '技能 ' +
      (skill ? ability(p.ability) : '冷却中') +
      '。可用卡 ' +
      (usable.map((id, i) => i + '=' + cards[id].name + cards[id].desc).join('；') || '无') +
      '。技能先发动。手牌可连续使用，按此计划选择最优先的一张。',
  )
  context.push(
    '返回 JSON。aim 必填目标编号；skill 填 true 发动或 false；card 填 0 起可用卡编号或 -1 保留手牌。' +
      (modes.length
        ? '若决定扫描，另填 scan 值为可选扫描种类，center 值为站名，选 line 时另填 line 为交路编号字符串。否则省略 scan 和 center。'
        : ''),
  )
  return { prompt: context.join('\n'), names, usable }
}
export function decisionQuestion(s: GameState, aim?: string) {
  const p = s.players[s.turn],
    map = s.map,
    runner = p.side === 'runner'
  const { context, foes, targets } = situation(s)
  if (s.pending)
    return {
      moves: [],
      prompt: [
        ...context,
        s.pending.name,
        ...s.pending.options.map((opt, i) => i + ' ' + opt.label + ' ' + opt.desc),
        '只输出 {"choice":选项编号}',
      ].join('\n'),
    }
  const contacts = localSignals(s, p)
  const moves = legalMoves(s)
  const scan = !runner && s.intel.reports.at(-1)
  if (scan && scan.hunterId === p.id && scan.round === s.round) {
    const reachable = new Set(moves.flatMap((m) => m.path))
    const covered = coverage(map, scan).filter((n) => reachable.has(n))
    context.push('本次扫描可经过的覆盖站 ' + (covered.join('/') || '无') + '。可按报告调整目标。')
  }
  const danger = runner ? pursuit(s) : null,
    chances = visibleChances(s, p.side)
  const avoid = runner ? new Set(foes) : undefined
  context.push(
    '当前目标 ' +
      (aim ?? '自主决定') +
      '。下列格式为编号 站名/到达线 本次费用 剩余到目标费用（越小越近）。' +
      (runner
        ? ' !表示有追方可能到达，请注意甩开或绕行。'
        : ' *表示经过公开逃方，?表示经过近距信号，可能是假人。') +
      '停靠机会站有额外效果。',
  )
  for (const [i, m] of moves.entries()) {
    const site = chances.includes(m.to) && m.path.length ? ' ' + sites[s.sites[m.to]]?.name : ''
    const gap = aim
      ? m.to === aim
        ? 0
        : (plan(map, m.to, m.line, aim, s.settings.transfer, {
            avoid,
            prepaid: m.deposit ? (p.prepaid ?? 0) + m.deposit : undefined,
          })?.cost ?? '封锁')
      : ''
    context.push(
      i +
        ' ' +
        (i === 0
          ? '待命' + (m.deposit ? '预付' + m.deposit : '')
          : m.to + '/' + m.legs.map((l) => l.line).join('→') + ' ' + m.cost) +
        ' 余' +
        gap +
        (runner
          ? (danger?.get(m.to)?.close ? '!' : '') +
            (willEscape(s, p, m) ? '>撤离' : targets.includes(m.to) ? '>任务' : '')
          : (m.path.some((n) => foes.includes(n))
              ? '*'
              : m.path.some((n) => contacts.includes(n))
                ? '?'
                : '') + (targets.includes(m.to) ? '>布防' : '')) +
        site,
    )
  }
  context.push('请独立决定行程，返回 JSON，move 字段填一个合法编号。')
  return { moves, prompt: context.join('\n') }
}
