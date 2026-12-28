import { tuneScenario } from './tuning'
import { fullMaps } from './full'
import { distance, isInterchange } from '../game/rail'
import type { BoardMap, Mode } from '../game/types'
export { lineName } from '../game/rail'
export type { Mode }
export const modes: Record<Mode, { name: string; desc: string }> = {
  full: { name: '全网追逃', desc: '双方盲选角色和起点，各自完成联络，再让多数逃方从外围出口撤离。' },
  express: { name: '换乘狂潮', desc: '所有换乘少付 1 点，低至免费。换线两次还能缩短技能冷却。' },
  night: { name: '末班改道', desc: '从第 4 轮起，每 3 轮轮换一批出口，提前预告。已用出口永不重开。' },
  relay: { name: '接力验票', desc: '逃方先经过任一验票站领取通行证，再撤离。领证也会给下家送一次免费换乘。' },
  orbit: {
    name: '星环专列',
    desc: '幻想赛制。在真实线网外加一条虚构的环形列车，单次连续乘坐每 3 站只花 1 点。',
  },
}

// A fictional orbital service visits existing outer hubs. Select one stop in
// each angular sector, then connect them in order. The base city never changes.
function orbit(m: BoardMap) {
  const origin = m.runnerStarts[0],
    [x, y] = m.stations[origin]
  const candidates = Object.entries(m.stations).flatMap(([n, [a, b]]) => {
    const range = distance(m, origin, n)
    if (range < 5 || m.exits.includes(n) || m.runnerStarts.includes(n)) return []
    return [{ n, range, angle: Math.atan2(b - y, a - x), hub: isInterchange(m, n) }]
  })
  const stops: typeof candidates = []
  for (let k = 0; k < 8; k++) {
    const theta = (k * Math.PI) / 4
    const rank = (c: (typeof candidates)[number]) =>
      Math.acos(Math.cos(c.angle - theta)) * 11 + Math.abs(c.range - 9) * 0.5 + (c.hub ? 0 : 2.1)
    const pick = candidates
      .filter((c) => stops.every((p) => distance(m, p.n, c.n) >= 3))
      .sort((a, b) => rank(a) - rank(b))[0]
    if (pick) stops.push(pick)
  }
  return stops.sort((a, b) => a.angle - b.angle).map((c) => c.n)
}
export const modeIds = Object.keys(modes) as Mode[]
export function variant(m: BoardMap, mode: Mode): BoardMap {
  if (mode === 'full') return m
  const name = m.id.slice(0, -5)
  const { settings, deployment } = tuneScenario(m, name, mode)
  let lines = m.lines
  if (mode === 'express') {
    settings.refresh = 2
    settings.chances = Math.min(70, Math.round(settings.chances * 1.24))
    settings.rounds = 22
  } else if (mode === 'night') {
    settings.rounds = 22
    settings.refresh = 2
    settings.interval = 2
  } else if (mode === 'relay') {
    settings.rounds = 24
  } else if (mode === 'orbit') {
    settings.contacts = 2
    lines = [
      ...lines,
      {
        id: '星环',
        title: '星环专列 · 虚构',
        stops: orbit(m),
        color: '#d58bff',
        service: 'orbit',
        loop: true,
      },
    ]
    settings.rounds = 22
  }
  return { ...m, id: name + '-' + mode, mode, settings, lines, deployment }
}
export const boards = fullMaps.flatMap((m) =>
  modeIds.map((mode) => {
    const board = variant(m, mode)
    return { board, mode, id: board.id }
  }),
)
export function entry(map: BoardMap) {
  return boards.find((e) => e.id === map.id) ?? boards[0]
}
export function cityBoard(city: string, mode: Mode) {
  return boards.find((e) => e.mode === mode && (e.board.name === city || e.id === city + '-' + mode))!.board
}
