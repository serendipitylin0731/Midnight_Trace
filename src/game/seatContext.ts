import { visiblePlayers } from './engine'
import { roles } from './roles'
import { localSignals, nearStations, reachLabel } from './sight'
import { devices, visibleDevices } from './devices'
import { coverage, reportText } from './intel'
import { availableMeetings, meetingRule, objectives, needsMeeting, needsStamp } from './operations'
import { currentPatrol, patrolRate } from './patrol'
import { score } from './score'
import type { BoardMap, GameState, Side, Settings } from './types'

// Shared by the interactive client and the command-line referee. Build the
// prompt from an allowlist, never by serializing a player or a game state.
export const systemRules =
  '你是《零时暗线》的一名玩家。只决定本席操作，争取本队胜利。只输出一个严格 JSON 对象，无解释。逃方各自按本局要求完成联络再停在出口离场，路过不算。每口限一人。全队过半逃脱胜，恰半平。追方经过逃方所在站立即抓人，逃方不能穿越追方。所有逃方先依次行动，再由追方依次行动。随时可少走，途中可换线，给出的合法选项已计换乘费用。'
export function objective(map: BoardMap, settings: Settings, side: Side, index: number) {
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
  if (p.previous?.from && p.previous.from !== p.station)
    context.push(
      '上次从' +
        p.previous.from +
        '出发。' +
        (p.previous.reversed ? '已经折返过，除非追击或避险，避免反复往返。' : ''),
    )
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
    if (patrolRate(map))
      context.push(
        '己方全部行动后会有随机巡检，覆盖约' +
          Math.round(100 * patrolRate(map)) +
          '%车站。对方只收到区域信号数，隐身免检，假人会计入。',
      )
    context.push(
      '已联络 ' +
        (p.visits.join('/') || '0') +
        '。' +
        meetingRule(s) +
        (needsMeeting(s, p)
          ? '下次有效联络须停在 ' + availableMeetings(s, p).join('/') + '。'
          : '联络已满足。') +
        (needsStamp(s, p)
          ? '还需途经任一验票站，联络前后均可，也可在撤离路上验票'
          : '验票要求已满足，完成联络后停在开放出口') +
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
          .map(([id, x]) => id + '@' + x.station + (x.origin ? '（出发站）' : '（R' + x.round + '目击）'))
          .join('/'),
    )
    for (const r of s.intel.reports.slice(-2)) context.push(reportText(r, s.map))
    const patrol = currentPatrol(s)
    if (patrol) {
      const active = patrol.circles.filter((c) => c.count)
      context.push('本轮免费巡检 ' + patrol.circles.length + ' 圈。早于全队行动，含假人，不含隐身。')
      for (const c of active) {
        const members = coverage(map, c)
        const remaining = members.filter((n) => !s.intel.checked?.stops.includes(n))
        const caught = s.intel.checked?.arrests.filter((n) => members.includes(n)).length ?? 0
        context.push(
          '原有' +
            c.count +
            '个信号' +
            (caught ? '，圈内已抓' + caught + '人' : '') +
            '，' +
            (remaining.length ? '待查 ' + remaining.join('/') : '已查完'),
        )
      }
      if (!active.length) context.push('所有巡检圈都未发现信号，继续查找未覆盖方向。')
    }
  }
  if (s.ops.shift)
    context.push(
      'R' +
        s.ops.shift.round +
        '关闭' +
        s.ops.shift.closing.join('/') +
        '，新开' +
        s.ops.shift.opening.join('/'),
    )
  return { context, foes, targets }
}
