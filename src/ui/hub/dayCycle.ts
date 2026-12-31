import { periodAt, type TimeOfDay } from './cityRoutes'

export const keyMinutes = { dawn: 360, day: 720, dusk: 1080, night: 0 } as const
const transitions = [
  [240, 360, 'night', 'dawn'],
  [360, 510, 'dawn', 'day'],
  [510, 930, 'day', 'day'],
  [930, 1080, 'day', 'dusk'],
  [1080, 1200, 'dusk', 'night'],
] as const

function ease(x: number) {
  const u = Math.max(0, Math.min(1, x))
  return u * u * (3 - 2 * u)
}

export type LightSample = {
  from: TimeOfDay
  to: TimeOfDay
  mix: number
  period: TimeOfDay
  daylight: number
  night: number
  minute: number
}

// The four names are UI labels. Their boundaries never select the artwork.
// Interpolation has zero slope where two successive ramps meet.
export function lightAt(minutes: number): LightSample {
  const minute = ((minutes % 1440) + 1440) % 1440
  const [start, end, from, to] =
    transitions.find(([a, b]) => minute >= a && minute < b) ?? ([0, 1440, 'night', 'night'] as const)
  const mix = from === to ? 0 : ease((minute - start) / (end - start))
  const night = from === 'night' ? 1 - mix : to === 'night' ? mix : 0
  const daylight = ease((minute - 240) / 120) * ease((1080 - minute) / 150)
  return { from, to, mix, night, daylight, minute, period: periodAt(minute / 60) }
}

// A single disk follows an arc through the sky even while the two lighting
// layers underneath it blend. Both bodies disappear at the horizon.
export function celestialBody(minutes: number, seed: number, center: number) {
  const moon = minutes < 300 || minutes >= 1140
  const phase = moon ? ((minutes + 300) % 1440) / 600 : (minutes - 300) / 840
  const height = Math.sin(Math.PI * phase)
  const y = 104 - height * (moon ? 81 - ((seed * 7) % 31) : 76 - ((seed * 11) % 22))
  const x = center + (phase - 0.5) * Math.min(center, 52)
  return { x, y, moon, high: height, opacity: ease(height / 0.19) }
}

export function timeLabel(minute: number) {
  return [Math.floor(minute / 60), Math.floor(minute % 60)].map((n) => String(n).padStart(2, '0')).join(':')
}
