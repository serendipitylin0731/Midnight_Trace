import summaries from '../paceData.json'
import type { Pace } from '../pace'
import { projectedSeconds } from '../pace'
import { teamSetup } from '../teamSizes'
import type { BoardMap, Settings } from '../game/types'
import { knobs } from './saves'

const data: Record<string, Pace> = summaries
export function typicalGame(map: BoardMap, settings: Settings) {
  const n = settings.runners
  const p = data[map.id + '/' + n]
  if (!p || p.hunters !== settings.hunters || (n !== 2 && n !== 3 && n !== 4)) return
  const defaults = map.mode === 'full' ? { ...map.settings, ...teamSetup(map, n) } : map.settings
  if (knobs.some(([key]) => defaults[key] !== settings[key])) return
  return p
}
export function timeLabel(p: Pace, players: string[], speed: number) {
  const seconds = projectedSeconds(p, players, 30, speed)
  if (seconds < 60) return '约 ' + Math.round(seconds) + ' 秒'
  return '约 ' + Math.round(seconds / 60) + ' 分钟'
}
