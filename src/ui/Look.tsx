import { createContext, lazy, Suspense, useContext, useState, type CSSProperties } from 'react'
import { roles, teamName } from '../game/roles'
import type { Side } from '../game/types'
import { appearance, colorHex, type Look, type Worn } from './appearance'
import { asset } from './assets'
import { releases } from './skinSeries'
import './look.css'

const LiveArt = lazy(() => import('./live/LiveArt').then(({ LiveArt }) => ({ default: LiveArt })))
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
// Keep the previous illustration in view while the next WebP decodes.
export function CostumeArt({
  look,
  className = '',
  play = 0,
  paused = false,
  thumbnail = false,
}: {
  look: Look
  className?: string
  play?: number
  paused?: boolean
  thumbnail?: boolean
}) {
  const [ready, show] = useState<{ file: string; image: HTMLImageElement }>()
  const live = look.variant && releases[look.variant]?.performance
  return (
    <span
      className={'costume-art ' + className}
      style={lookStyle(look)}
      data-look={look.variant ?? look.role}
      data-live={live || undefined}
      data-live-ready={live && !paused && ready?.file === look.file ? '' : undefined}
      aria-hidden
    >
      {ready && ready.file !== look.file && (
        <img key={ready.file} className="previous-art" src={asset(ready.file)} alt="" draggable={false} />
      )}
      <img
        key={look.file}
        src={asset(look.file)}
        alt=""
        fetchPriority={thumbnail ? 'auto' : 'high'}
        loading={thumbnail ? 'lazy' : 'eager'}
        draggable={false}
        onLoad={(event) => show({ file: look.file, image: event.currentTarget })}
      />
      {live && ready?.file === look.file && (
        <Suspense fallback={null}>
          <LiveArt key={look.file} source={ready.image} kind={live} play={play} paused={paused} />
        </Suspense>
      )}
    </span>
  )
}
