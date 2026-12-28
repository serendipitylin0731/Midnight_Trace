import { createContext, useContext, useState, type CSSProperties } from 'react'
import { roles } from '../game/roles'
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
// The same insignia is sewn into the 3D uniform. Geometry and colour both
// distinguish a double-arrow patch from a tracking reticle.
export function Insignia({ role }: { role: string }) {
  const runner = roles[role].side === 'runner'
  return (
    <svg
      className={'insignia ' + (runner ? 'flight' : 'pursuit')}
      viewBox="0 0 32 28"
      aria-label={runner ? '逃跑者双箭头' : '追踪者准星'}
      role="img"
    >
      <path d="M1.5 1.5h29v20l-6 5h-23Z" fill="#0a1421" stroke="currentColor" strokeWidth="1.5" />
      {runner ? (
        <path d="M5 7h6l6 7-6 7H5l6-7zm10 0h6l6 7-6 7h-6l6-7Z" fill="currentColor" />
      ) : (
        <g fill="none" stroke="currentColor" strokeWidth="2.1">
          <circle cx="16" cy="14" r="7" />
          <path d="M16 4v5m0 10v5M6 14h5m10 0h5" />
          <circle cx="16" cy="14" r="1.25" fill="currentColor" />
        </g>
      )}
    </svg>
  )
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
