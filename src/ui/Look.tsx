import { createContext, useContext, useState, type CSSProperties } from 'react'
import { roles, teamName } from '../game/roles'
import type { Side } from '../game/types'
import { appearance, colorHex, type Look, type Worn } from './appearance'
import { asset } from './assets'
import './look.css'

export const Costumes = createContext<Worn>({})
export function useLook(role: string, variant?: string) {
  const worn = useContext(Costumes)
  return appearance(role, variant ?? worn[role])
}
export function lookStyle(look: Look): CSSProperties {
  return {
    '--ink': colorHex(look.coat),
    '--shine': colorHex(look.trim),
    '--signal': look.accent,
  } as CSSProperties
}
// The field insignia are simplified chevrons and a target. The banners carry
// the full emblems, with the same silhouettes readable in a single ink.
export function FactionMark({ side }: { side: Side }) {
  const flight = side === 'runner'
  return (
    <svg
      className={'insignia ' + (flight ? 'flight' : 'pursuit')}
      viewBox="0 0 64 64"
      role="img"
      aria-label={teamName[side] + '徽记'}
      fill="currentColor"
    >
      {flight ? (
        <g>
          <path d="M1 16 32 24 47 13 61 16 50 20 34 39 23 35Z" />
          <path d="m5 30 24 10-5 5-12-6zm26 12 10-9-12 19-16 6zM25 11l20-6-14 14-11-3Z" />
          <path opacity=".66" d="m37 48 14-23 5-1-8 17zM4 11l13 2 6 6-14-4Z" />
          <path d="m47 14-4 4 7-2Z" fill="var(--mark-cut,#0a1a2e)" />
        </g>
      ) : (
        <g>
          <path d="M3 8 25 15 32 5 39 15 61 8 54 20 43 23 32 17 21 23 10 20Z" />
          <path d="M5 24 16 27 24 39 32 43 40 39 48 27 59 24 51 39 32 59 13 39Z" />
          <path fillRule="evenodd" d="M19 29 32 21 45 29 38 38 26 38ZM32 24l-5 6 5 5 5-5Z" />
          <path opacity=".62" d="m5 35 16 17-11-5zm54 0L43 52l11-5Z" />
        </g>
      )}
    </svg>
  )
}
export function Insignia({ role }: { role: string }) {
  return <FactionMark side={roles[role].side} />
}
// Where the cloth insignia needs a legible pin, place it in the
// portrait's 2:3 coordinate space. It shares the portrait crop at every size.
const patches: Record<string, [x: number, y: number, angle: number, width: number]> = {
  skater: [103, 94, 55, 32],
  amber: [36, 181, -9, 24],
  courier: [235, 185, 8, 20],
  tracker: [57, 180, 9, 23],
  sunrise: [88, 171, -12, 19],
  violet: [211, 186, 16, 21],
  'skin-scout': [229, 181, 16, 20],
  'skin-radar': [249, 208, 14, 20],
  'skin-lucky': [85, 156, -18, 19],
  'skin-ace': [48, 209, 8, 21],
}
function uniformPin(look: Look) {
  const anchor = patches[look.variant ?? look.role]
  if (!anchor) return
  const [x, y, angle, width] = anchor
  const emblem =
    look.side === 'runner'
      ? '<path fill="#62fada" d="M-11 -7h5l6 7-6 7h-5l6-7zm10 0h5l6 7-6 7h-5l6-7Z"/>'
      : '<circle r="7" fill="none" stroke="#ff4057" stroke-width="3.5"/><circle r="2" fill="#ff4057"/>'
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="280" height="420" viewBox="0 0 280 420">
    <g transform="translate(${x} ${y}) rotate(${angle}) scale(${width / 32})">
      <rect x="-16" y="-12" width="32" height="24" rx="3" fill="#151825" stroke="#060b13" stroke-width="2"/>
      <rect x="-14" y="-10" width="28" height="20" rx="2" fill="none" stroke="#888a9a" stroke-opacity=".7" stroke-dasharray="2 2"/>
      ${emblem}
    </g>
  </svg>`
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}
// Keep the previous illustration in view while the next WebP decodes.
export function CostumeArt({ look, className = '' }: { look: Look; className?: string }) {
  const [ready, show] = useState(look.file)
  const pin = uniformPin(look)
  return (
    <span
      className={'costume-art ' + className}
      style={lookStyle(look)}
      data-look={look.variant ?? look.role}
      aria-hidden
    >
      {ready !== look.file && (
        <img key={ready} className="previous-art" src={asset(ready)} alt="" draggable={false} />
      )}
      <img
        key={look.file}
        src={asset(look.file)}
        alt=""
        fetchPriority="high"
        draggable={false}
        onLoad={() => show(look.file)}
      />
      {pin && <span key={'pin-' + look.file} className="uniform-pin" style={{ backgroundImage: pin }} />}
    </span>
  )
}
