import { pursuit } from '../src/game/threat'
// Private, loopback-only referee for live, turn-by-turn independent playtests.
// No match recordings or tokens are written to disk.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { boards } from '../src/maps/catalog'
import { teamSetup } from '../src/teamSizes'
import { draftLineup } from '../src/game/lineup'
import { rode } from './trips'
import {
  createGame,
  roll,
  castSkill,
  canProbe,
  probe,
  probeRadius,
  legalMoves,
  move,
  decide,
  canUseCard,
  useCard,
  visiblePlayers,
  visibleChances,
} from '../src/game/engine'
import { cards } from '../src/game/cards'
import { abilities, skillBlock } from '../src/game/abilities'
import { evidence } from '../src/game/evidence'
import { distance } from '../src/game/rail'
import { destinations } from '../src/game/planner'
import { bulletin, needsStamp, willEscape } from '../src/game/operations'
import { score, onBoard } from '../src/game/score'
import { sites } from '../src/game/stories'
import { roles } from '../src/game/roles'
import { pairing, linkDetail } from '../src/game/links'
import { visibleDevices, devices } from '../src/game/devices'
import type { GameState, CardId } from '../src/game/types'

const key = process.argv[2] ?? 'shanghai-full'
const map = boards.find((e) => e.id === key)?.board
if (!map) throw Error('找不到棋盘 ' + key)
const count = Number(process.argv[3] ?? 3),
  base = Number(process.argv[4] ?? Date.now())
if (!Number.isSafeInteger(count) || count < 1 || count > 10 || !Number.isSafeInteger(base))
  throw Error('请指定 1–10 局和整数种子')
const runners = Number(process.argv[5] ?? map.settings.runners)
if (runners !== 2 && runners !== 3 && runners !== 4) throw Error('请选择 2、3 或 4 位逃跑者')
const initial =
  runners === map.settings.runners ? map.settings : { ...map.settings, ...teamSetup(map, runners) }
// A separate, optional roster seed lets a batch cover less common characters
// without changing the opening seed, rules or per-seat observations.
const roster = process.argv[6] === undefined ? undefined : Number(process.argv[6])
if (roster !== undefined && (!Number.isSafeInteger(roster) || roster < 0 || roster > 0xffffffff))
  throw Error('阵容种子须为 32 位无符号整数')
const settings = roster === undefined ? initial : draftLineup(initial, roster)
const games = Array.from({ length: count }, (_, i) => {
  const seed = (base + Math.imul(i + 1, 1234349)) >>> 0
  const s = roll(createGame(map, settings, seed))
  return { s, seed, moves: 0, choices: 0, changes: 0, orbit: { runner: 0, hunter: 0 } }
})
const seats = games[0].s.players
const tokens = new Map<string, string>(seats.map((p) => [randomUUID(), p.id]))
const serial = (s: GameState) => (s.round - 1) * seats.length + s.turn
const next = () => Math.min(...games.map((g) => (g.s.winner ? Infinity : serial(g.s))))
const now = () => seats[next() % seats.length]
const turn = () => Math.floor(next() / seats.length) + 1
const summary = () =>
  games.map(({ s, seed, moves, choices, changes, orbit }, i) => ({
    game: i + 1,
    seed,
    orbit,
    round: s.round,
    result: s.reason,
    moves,
    choices,
    changes,
    probes: s.players.reduce((n, p) => n + p.stats.probes, 0),
    items: s.players.reduce((n, p) => n + p.stats.cards, 0),
    skills: s.players.reduce((n, p) => n + p.stats.skills, 0),
    outcomes: s.players
      .filter((p) => p.side === 'runner')
      .map((p) => [p.id, p.escaped ? '撤离' : p.captured ? '被捕' : '滞留', p.retiredAt, p.station]),
    catches: s.players.filter((p) => p.stats.catches).map((p) => [p.id, p.stats.catches]),
  }))

function observe(s: GameState) {
  const p = s.players[s.turn]
  if (s.pending)
    return (
      '请选择 ' +
      s.pending.name +
      ' ' +
      s.pending.scene +
      ' ' +
      s.pending.options.map((o, i) => 'c' + i + ' ' + o.label + ' ' + o.desc).join(' | ')
    )
  const runner = p.side === 'runner'
  const units = visiblePlayers(s, p.side)
  const foes = units.filter((q) => q.side !== p.side)
  const pool = evidence(s, p.side)
  const chance = visibleChances(s, p.side)
  const marks = visibleDevices(s, p.side)
  const result = score(s)
  const me = roles[p.role],
    ability = abilities[p.ability],
    bond = pairing(p.role, p.partner)!
  const known = units
    .map((q) => q.id + '·' + roles[q.role].name + '@' + q.station + (q.line ? '/' + q.line : ''))
    .join(' ')
  const intel = pool
    .map(
      (r) =>
        r.id +
        ' ' +
        (r.exact
          ? '锁定' + r.exact
          : r.candidates.length +
            '候选 ' +
            r.candidates.slice(0, 22).join(',') +
            ' ' +
            r.reports.map((c) => c.from + '→' + c.direction + (c.band || '?')).join('/')),
    )
    .join('; ')
  const target = needsStamp(s, p) ? s.ops.checkpoints : s.exits
  const costs = destinations(s.map, p.station, p.line, target, s.settings.transfer).slice(0, 5)
  const chip = costs
    .map(
      (t) =>
        t.to +
        ':' +
        (t.trip?.cost ?? 0) +
        (t.trip ? ' via ' + t.trip.legs.map((l) => l.line + '到' + l.to).join('→') : ''),
    )
    .join(' | ')
  const prior = s.players
    .filter((q) => q.side !== p.side && onBoard(q) && !units.some((a) => a.id === q.id) && s.sightings[q.id])
    .map((q) => q.id + ' R' + s.sightings[q.id].round + ' ' + s.sightings[q.id].station)
  const moves = legalMoves(s).map((m, i) => {
    const tags: string[] = []
    if (runner && willEscape(s, p, m)) tags.push('可撤离')
    if (foes.some((q) => m.path.includes(q.station))) tags.push('经过已知目标')
    if (chance.includes(m.to) && m.path.length) tags.push(sites[s.sites[m.to]].name)
    if (s.ops.checkpoints.some((n) => m.path.includes(n))) tags.push('验票')
    if (runner) {
      const danger = Math.min(...foes.map((h) => distance(s.map, h.station, m.to)))
      const closest = destinations(
        s.map,
        m.to,
        m.line,
        needsStamp(s, p) && !tags.includes('验票') ? target : s.exits,
        s.settings.transfer,
      )[0]
      const approach = pursuit(s).get(m.to)
      tags.push(
        '追距' + danger + '站',
        approach
          ? (approach.close ? '预警' : '') + approach.name + '最少' + approach.cost + '点'
          : '追方需超过' + (s.settings.hunterDie + 3) + '点',
        closest.to + '余' + (closest.trip?.cost ?? 0),
      )
    } else {
      for (const r of pool) {
        if (!r.candidates.length) continue
        const pass = m.path.filter((n) => r.candidates.includes(n))
        tags.push(
          r.id.slice(-1) +
            (pass.length
              ? '经' + pass.join(',')
              : '距' + Math.min(...r.candidates.map((n) => distance(s.map, n, m.to)))),
        )
      }
    }
    return (
      i +
      ' ' +
      (i ? m.legs.map((l) => l.line + '到' + l.to).join('→') : m.deposit ? '待命预付换乘' : '停留') +
      ' ' +
      m.cost +
      '点 ' +
      tags.join(' ')
    )
  })
  return [
    'R' +
      s.round +
      '/' +
      s.settings.rounds +
      ' ' +
      p.id +
      ' ' +
      me.name +
      ' ' +
      p.station +
      ' 骰' +
      s.die +
      ' 可用' +
      s.points +
      (p.prepaid ? '点 已预付本站换乘' + p.prepaid : '') +
      '点；已撤离' +
      result.escaped +
      ' 被捕' +
      result.caught +
      ' 在场' +
      result.active +
      '。' +
      (p.shield ? '有盾 ' : '') +
      (p.hidden ? '隐身 ' : '') +
      (p.revealed ? '暴露 ' : '') +
      (p.ticket ? '已验票 ' : ''),
    '可见 ' + known,
    runner
      ? '追方基础骰1–' +
        s.settings.hunterDie +
        '点。预警按当前线路、快线和换乘费用估计，不含技能、道具、事件。追方同一回合可以轮流探测并共享线索。'
      : '',
    prior.length ? '曾见 ' + prior.join(' ') : '',
    intel ? '探测 ' + intel : '',
    '出口 ' + s.exits.join('/') + (s.ops.shift ? ' 改道 ' + JSON.stringify(s.ops.shift) : ''),
    s.map.mode === 'orbit'
      ? '星环(双向，每3站1点) ' + s.map.lines.find((l) => l.service === 'orbit')!.stops.join('↔')
      : '',
    (needsStamp(s, p) ? '验票' : '出口') + '基础费用 ' + chip,
    s.ops.now ? '全城 ' + bulletin(s, s.ops.now).desc : '',
    '被动 ' + me.desc + ' 联动 ' + bond.name + ' ' + linkDetail(bond) + ' ' + s.triggers.join('+'),
    marks.length ? '我方装置 ' + marks.map((d) => d.station + ' ' + devices[d.kind].name).join(' ') : '',
    canProbe(s) ? '可用 probe，范围' + probeRadius(s) : '',
    'skill ' + ability.name + ' ' + ability.desc + ' ' + (skillBlock(s) || '可用'),
    s.usedCard
      ? '已出牌 ' + s.usedCard
      : '手牌 ' + p.hand.map((id) => id + (canUseCard(s, id) ? ' ' + cards[id].desc : ' 暂不可用')).join('/'),
    '移动编号 (距离按最短站数，余量为基础费用估算) ' + moves.join(' | '),
  ]
    .filter(Boolean)
    .join('\n')
}
const server = createServer(async (req, res) => {
  const who = tokens.get(req.url?.slice(1) ?? '')
  if (!who || !['GET', 'POST'].includes(req.method ?? '')) {
    res.writeHead(404).end()
    return
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8')
  res.setHeader('Cache-Control', 'no-store')
  let body = ''
  for await (const chunk of req) {
    body += chunk
    if (body.length > 1024) {
      res.writeHead(413).end()
      return
    }
  }
  if (!now()) {
    res.end('FINISHED')
    return
  }
  const before = next()
  if (req.method === 'POST')
    for (const order of body.trim().split(/\s+/).filter(Boolean)) {
      const [num, a] = order.split('=')
      const g = games[Number(num) - 1]
      if (!g || !a || g.s.winner || serial(g.s) !== before || g.s.players[g.s.turn].id !== who) {
        res.write('Rejected ' + num + '\n')
        continue
      }
      const s = g.s
      const step = /^\d+$/.test(a) ? legalMoves(s)[Number(a)] : undefined
      if (s.pending && /^c\d$/.test(a)) {
        g.s = decide(s, Number(a[1]))
        if (g.s !== s) g.choices++
      } else if (a === 'probe' && canProbe(s)) g.s = probe(s)
      else if (a === 'skill') g.s = castSkill(s)
      else if (step) {
        if (canProbe(s)) {
          res.write('G' + num + ' 先执行 probe\n')
          continue
        }
        const p = s.players[s.turn]
        g.s = move(s, step)
        g.moves++
        const reached = g.s.players[s.turn].stats.stops - p.stats.stops
        if (step.legs.length > 1 && reached > step.legs[0].steps) g.changes++
        if (rode(step.legs, reached, '星环')) g.orbit[p.side]++
      } else if (canUseCard(s, a as CardId)) g.s = useCard(s, a as CardId)
      if (g.s === s) res.write('Invalid ' + num + ' ' + a + '\n')
      if (g.s.phase === 'roll') g.s = roll(g.s)
    }
  if (!now()) {
    console.log('RESULT', JSON.stringify(summary()))
    res.end('FINISHED ' + games.map((g) => g.s.reason).join(' / ') + '\n')
    server.close()
    return
  }
  if (next() !== before) console.log('NEXT', now().id, 'R' + turn())
  if (now().id !== who) {
    res.end('NEXT ' + now().id + ' R' + turn() + '\n')
    return
  }
  games.forEach((g, i) => {
    if (!g.s.winner && serial(g.s) === next()) res.write('\nG' + (i + 1) + ' ' + observe(g.s) + '\n')
  })
  res.end()
})
server.listen(Number(process.env.REFEREE_PORT ?? 47362), '127.0.0.1', () => {
  console.log('BOARD', map.name, key, 'games', count, 'base', base)
  if (roster !== undefined)
    console.log(
      'ROSTER',
      roster,
      seats.map((p) => roles[p.role].name + '·' + abilities[p.ability].name).join(' / '),
    )
  for (const [token, id] of tokens) console.log(id, roles[seats.find((p) => p.id === id)!.role].name, token)
})
