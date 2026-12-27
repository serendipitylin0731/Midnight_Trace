// One private seat per role. Parallel games advance together one seat at a time.
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { maps } from '../src/maps'
import { fullMaps } from '../src/maps/full'
import {
  createGame,
  roll,
  useCard,
  move,
  legalMoves,
  visiblePlayers,
  visibleChances,
  canUseCard,
  probe,
  canProbe,
  visibleClues,
} from '../src/game/engine'
import type { CardId, GameState } from '../src/game/types'
import { cards } from '../src/game/cards'
import { roles } from '../src/game/roles'
const map = [...fullMaps, ...maps].find((m) => m.id === process.argv[2]) ?? fullMaps[0]
const count = Number(process.argv[3] || 3)
if (!Number.isSafeInteger(count) || count < 1 || count > 64) throw new Error('并行对局数应在 1–64 之间')
const base = Date.now()
const sessions = Array.from({ length: count }, (_, i) => {
  const seed = (base + Math.imul(i + 1, 1234349)) >>> 0
  const s = roll(createGame(map, map.settings, seed))
  return { s, probes: 0, items: 0, moves: 0 }
})
const seats = sessions[0].s.players
const tokens = new Map<string, string>(seats.map((p) => [randomUUID(), p.id]))
function observe(s: GameState) {
  const p = s.players[s.turn]
  const units = visiblePlayers(s, p.side)
  return {
    round: s.round,
    turn: roles[p.role].name,
    die: s.die,
    points: s.points,
    hand: p.hand,
    visible: units.map((a) => [roles[a.role].name, a.station, a.line]),
    last: s.players
      .filter((o) => o.side !== p.side && !o.captured && !units.some((v) => v.id === o.id))
      .map((o) => [roles[o.role].name, s.sightings[o.id]]),
    chances: visibleChances(s, p.side),
    clues: visibleClues(s, p.side),
    canProbe: canProbe(s),
    play: p.hand.filter((c) => canUseCard(s, c)).map((c) => [c, cards[c].desc]),
    moves: legalMoves(s).map((m, i) => i + ' ' + m.to + ' L' + m.line + ' ' + m.cost),
  }
}
const seat = (s: GameState) => (s.round - 1) * seats.length + s.turn
const next = () => Math.min(...sessions.map((g) => (g.s.winner ? Infinity : seat(g.s))))
const now = () => seats[next() % seats.length]
const server = createServer(async (req, res) => {
  const who = tokens.get(req.url!.slice(1))
  if (!who) {
    res.writeHead(404).end()
    return
  }
  const body = []
  for await (const part of req) body.push(part)
  const orders = Buffer.concat(body).toString().trim().split(/\s+/).filter(Boolean)
  const before = next()
  for (const order of orders) {
    const [num, a] = order.split('=')
    const g = sessions[Number(num) - 1]
    if (!g || g.s.winner || seat(g.s) !== before || g.s.players[g.s.turn].id !== who) {
      res.write('Rejected ' + num + '\n')
      continue
    }
    const step = /^\d+$/.test(a) ? legalMoves(g.s)[+a] : undefined
    if (step) {
      g.s = move(g.s, step)
      g.moves++
    } else if (a === 'probe' && canProbe(g.s)) {
      g.s = probe(g.s)
      g.probes++
    } else if (canUseCard(g.s, a as CardId)) {
      g.s = useCard(g.s, a as CardId)
      g.items++
    } else {
      res.write('Invalid ' + num + '\n')
      continue
    }
    if (g.s.phase === 'roll') g.s = roll(g.s)
  }
  if (!now()) {
    console.table(
      sessions.map((g) => ({
        round: g.s.round,
        result: g.s.reason,
        moves: g.moves,
        probes: g.probes,
        items: g.items,
      })),
    )
    res.end('FINISHED ' + sessions.map((g) => g.s.reason).join(' / ') + '\n')
    server.close()
    return
  }
  if (next() !== before) console.log('NEXT', now().role, Math.floor(1 + next() / seats.length))
  if (now().id !== who) {
    res.end('NEXT ' + now().role + ' R' + Math.floor(1 + next() / seats.length) + '\n')
    return
  }
  sessions.forEach((g, i) => {
    if (!g.s.winner && seat(g.s) === next())
      res.write('G' + (i + 1) + ' ' + JSON.stringify(observe(g.s)) + '\n')
  })
  res.end()
})
server.listen(47362, '127.0.0.1', () => console.log(tokens))
