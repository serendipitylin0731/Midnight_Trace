import { nearStations } from './sight'
import { absorb, log, receive } from './effects'
import type { DeviceId, GameState, Player, Side } from './types'

export const devices: Record<DeviceId, { name: string; good: boolean; desc: string }> = {
  store: { name: '维修小站', good: true, desc: '友方经过可补盾并抽一张道具，用完消失。' },
  coil: { name: '感应线圈', good: true, desc: '友方经过，主动技能提前 1 轮就绪。' },
  mist: { name: '静音隧道', good: true, desc: '友方经过即隐身，主动暴露时无效。' },
  snare: { name: '黏胶轨枕', good: false, desc: '对方经过后下次行动点 −1。' },
  tape: { name: '警戒带', good: false, desc: '对方经过后主动技能延后 1 轮。' },
}
export function visibleDevices(s: GameState, side: Side, viewer?: Player) {
  const near = viewer?.side === side && s.devices.length ? nearStations(s.map, viewer) : null
  return s.devices.filter((d) => d.side === side || (!devices[d.kind].good && near?.has(d.station)))
}
export function place(s: GameState, p: Player, kind: DeviceId) {
  s.devices = s.devices.filter((d) => d.station !== p.station || d.side !== p.side)
  s.devices.push({ kind, side: p.side, station: p.station, through: s.round + 2 })
}
// Hostile installations have no trigger indicator on the owner's map.
// Consumption, action logs or placement validation must not reveal a crossing.
export function crossDevices(s: GameState, p: Player, path: string[]) {
  if (!path.length || !s.devices.length) return
  for (const d of s.devices) {
    const def = devices[d.kind]
    if (def.good !== (d.side === p.side) || !path.includes(d.station)) continue
    if (!def.good && absorb(s, p, def.name)) continue
    switch (d.kind) {
      case 'snare':
        receive(s, p, { bonus: -1 })
        break
      case 'tape':
        p.ready = Math.max(s.round + 1, p.ready) + 1
        break
      case 'mist':
        if (!p.revealed) p.hidden = true
        break
      case 'coil':
        receive(s, p, { charge: 1 })
        break
      case 'store':
        receive(s, p, { shield: true, draw: 1 })
        s.devices = s.devices.filter((x) => x !== d)
        break
    }
    log(s, 'chance', p.name + ' 途经' + d.station + ' · ' + def.name, p.side, p.side)
  }
}
