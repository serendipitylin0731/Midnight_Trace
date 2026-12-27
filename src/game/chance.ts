import { cards } from './cards'
import { events, stories, type Site, type Story, type Reward } from './stories'
import { receive, poolFor, following, log, absorb } from './effects'
import { random, shuffled } from './random'
import { onBoard } from './score'
import type { GameState, Player } from './types'

const pattern: Site[] = [
  'supply',
  'event',
  'choice',
  'supply',
  'event',
  'market',
  'supply',
  'choice',
  'event',
  'supply',
]
export function assignSites(s: GameState) {
  // A shuffled mix rather than independent draws keeps small maps varied.
  // The marker category and the two teams' claim records are separate.
  const order = shuffled(
    s,
    Array.from({ length: s.chances.length }, (_, i) => pattern[i % pattern.length]),
  )
  s.sites = Object.fromEntries(s.chances.map((n, i) => [n, order[i]]))
}
export function award(s: GameState, p: Player, r: Reward, name: string): void {
  if (r.risk) return award(s, p, r.risk[random(s, 2)], name)
  if (r.bad && absorb(s, p, name)) return
  if (r.discard && p.hand.length) p.hand.pop()
  if (r.takeShield) p.shield = false
  if (r.lock) p.ready = Math.max(s.round + 1, p.ready) + r.lock
  if (r.vest) receive(s, p, p.shield ? { bonus: 1 } : { shield: true })
  if (r.alert) {
    if (p.side === 'hunter' || p.revealed) receive(s, p, { bonus: -1 })
    else {
      p.hidden = false
      p.revealed = true
    }
  }
  if (r.cover) {
    if (p.side === 'hunter') receive(s, p, { signal: 2 })
    else if (!s.mods.expose) {
      p.revealed = false
      p.hidden = true
    }
  }
  receive(s, p, r)
  if (r.gift) receive(s, following(s, p.side) ?? p, r.gift)
  if (r.team) for (const q of s.players) if (q.side === p.side && onBoard(q)) receive(s, q, r.team)
  if (r.delay) {
    const target = following(s, p.side === 'runner' ? 'hunter' : 'runner')
    if (target && !absorb(s, target, '临时限行')) {
      receive(s, target, { bonus: -r.delay })
      log(s, 'card', target.name + ' 受到临时限行，下次行动点 −' + r.delay, target.side, target.side)
    }
  }
}
function market(s: GameState, p: Player): Story {
  const offers = shuffled(s, poolFor(p)).slice(0, 2)
  const full = p.hand.length >= 3
  return {
    id: 'market',
    name: '交换窗口',
    scene: full
      ? '手牌已满，选牌会替换最后一张「' + cards[p.hand[2]].name + '」。'
      : '挑一件趁手的装备，或者换一张车票。',
    options: [
      ...offers.map((id) => ({
        label: cards[id].name,
        desc: cards[id].desc,
        effect: { card: id, discard: full },
      })),
      { label: '折成票款', desc: '不拿道具，下次行动点 +1。', effect: { bonus: 1 } },
    ],
  }
}
export function chance(s: GameState, p: Player) {
  s.claimed[p.side].push(p.station)
  p.stats.finds++
  const site = s.sites[p.station] ?? 'supply'
  if (site === 'supply' && p.hand.length < 3) {
    const pool = poolFor(p),
      id = pool[random(s, pool.length)]
    p.hand.push(id)
    log(s, 'chance', p.name + ' 获得' + cards[id].name, p.side, p.side)
  } else if (site === 'choice' || site === 'market') {
    s.pending = site === 'market' ? market(s, p) : stories[random(s, stories.length)]
    s.phase = 'choice'
  } else {
    const event = events[random(s, events.length)]
    log(s, 'chance', p.name + ' · ' + event.name + '，' + event.desc, p.side, p.side).eventId = event.id
    award(s, p, event.effect, event.name)
  }
}
