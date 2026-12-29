import { needsMeeting, needsStamp } from '../game/operations'
import type { GameState, Player } from '../game/types'
import './routeIcon.css'

export const routeNames = { meeting: '联络站', stamp: '验票站', exit: '撤离点' }
export type RouteKind = keyof typeof routeNames
export const routeColors = { meeting: '#72deff', stamp: '#66ffbe', exit: '#ffda56' }

// Keep the action bar and the initially selected list on the same objective.
// A hunter can inspect the public stations but never another player's progress.
export function nextRoute(s: GameState, p: Player): RouteKind {
  if (needsStamp(s, p)) return 'stamp'
  if (needsMeeting(s, p) || (p.side === 'hunter' && s.meetings.length)) return 'meeting'
  return 'exit'
}

const face = {
  meeting: 'M0 -16 16 0 0 16 -16 0Z',
  stamp: 'M-16 -12 H16 V-5 C9 -5 9 5 16 5 V12 H-16 V5 C-9 5 -9 -5 -16 -5Z',
  exit: 'M-14 -14 H9 L14 -9 V14 H-14Z',
}
const ink = { meeting: '#062d46', stamp: '#04362c', exit: '#302007' }

// These silhouettes are shared by the board, blind setup, route list and HUD.
// Only the board supplies the metallic gradients and the raised lower edge.
export function RouteGlyph({
  kind,
  checked = false,
  raised = false,
}: {
  kind: RouteKind
  checked?: boolean
  raised?: boolean
}) {
  const shape = face[kind]
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {raised && (
        <path d={shape} transform="translate(0 2.5)" fill={ink[kind]} stroke="#020e1b" strokeWidth="2.4" />
      )}
      <path
        d={shape}
        fill={raised ? 'url(#route-' + kind + ')' : routeColors[kind]}
        stroke="#051426"
        strokeWidth={raised ? 2.2 : 1.3}
      />
      <g fill="none" stroke={ink[kind]} strokeWidth="3.3">
        {kind === 'exit' ? (
          <path d="M-2 -8H-8V8H-2 M-2 0H9 M4 -5L9 0 4 5" />
        ) : kind === 'stamp' || checked ? (
          <path d="M-6 0 -2 4.2 6 -4.7" strokeWidth="3.9" />
        ) : (
          <>
            <path d="M-5 -5Q-10 0 -5 5 M5 -5Q10 0 5 5" strokeWidth="2.8" />
            <circle r="2.65" stroke="none" fill={ink.meeting} />
          </>
        )}
      </g>
    </g>
  )
}

export function RouteIcon({ kind, size = 18 }: { kind: RouteKind; size?: number }) {
  return (
    <svg
      aria-hidden="true"
      className="route-icon"
      data-route={kind}
      viewBox="-17 -17 34 34"
      width={size}
      height={size}
    >
      <RouteGlyph kind={kind} />
    </svg>
  )
}
