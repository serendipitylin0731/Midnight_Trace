import { registerDialog } from './dialogs'
import { useLayoutEffect, useRef } from 'react'
import { asset } from './assets'
import { LogOut, X } from 'lucide-react'
import type { ReactNode } from 'react'
import { lineName } from '../maps/catalog'
import { useLook, lookStyle } from './Look'
import { roles } from '../game/roles'
export { ItemArt, items } from './Illustrations'
import type { GameState, Side, Player, GameLog } from '../game/types'

export const teamName = { runner: '逃跑者', hunter: '追踪者' }
export const teamColor = { runner: '#37f3c2', hunter: '#ff596a' }
export type Mode = Side | 'local'
export const pad = (n: number) => String(n).padStart(2, '0')
// The card, marker and replay share one crop and never modify player data.
export function usePortrait(id: string, variant?: string) {
  const look = useLook(id, variant)
  const { width } = look
  const x = (look.focus / 100) * width - 0.5
  const y = look.top / 100
  const root = import.meta.env.METRO_FACE_ROOT ?? ''
  return { url: asset(root + look.file), width, x, y, look }
}
export function Face({ id, className = '', variant }: { id: string; className?: string; variant?: string }) {
  const { url, width, x, y, look } = usePortrait(id, variant)
  return (
    <span
      className={'face ' + className}
      role="img"
      aria-label={roles[id].name}
      data-look={look.variant ?? id}
      style={{
        ...lookStyle(look),
        backgroundImage:
          'url("' + url + '"),radial-gradient(ellipse at 62% 36%,var(--shine),var(--ink) 62%,#0c1b34 126%)',
        backgroundSize: width * 100 + '% auto,cover',
        backgroundRepeat: 'no-repeat',
        backgroundPosition: (x * 100) / (width - 1) + '% ' + (y * 100) / (1.5 * width - 1) + '%,center',
      }}
    />
  )
}
export function Lines({ state, name, active }: { state: GameState; name: string; active?: string | null }) {
  return (
    <span className="badges">
      {state.map.lines
        .filter((l) => l.stops.includes(name))
        .map((l) => (
          <span
            className="lineNo"
            key={l.id}
            title={lineName(l.id, state.map)}
            style={{ background: l.color, opacity: !active || l.id === active ? 1 : 0.45 }}
          >
            {l.id}
          </span>
        ))}
    </span>
  )
}
export function ExitIcon({ size = 16 }: { size?: number }) {
  return (
    <span className="exit-icon" style={{ width: size, height: size }}>
      <LogOut size={size * 0.74} strokeWidth={3} />
    </span>
  )
}
export function Dialog({
  title,
  actions,
  children,
  close,
  wide = false,
}: {
  title: string
  actions?: ReactNode
  children: ReactNode
  close: () => void
  wide?: boolean
}) {
  const root = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const dialog = root.current!
    const previous = document.activeElement
    const unregister = registerDialog()
    dialog.focus({ preventScroll: true })
    return () => {
      unregister()
      if (previous instanceof HTMLElement && previous.isConnected) previous.focus({ preventScroll: true })
    }
  }, [])
  return (
    <div
      className="veil"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        className={'dialog' + (wide ? ' wide' : '')}
        ref={root}
        tabIndex={-1}
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            e.stopPropagation()
            close()
            return
          }
          if (e.key !== 'Tab') return
          const buttons = Array.from(
            e.currentTarget.querySelectorAll<HTMLElement>(
              'button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],summary,[tabindex="0"]',
            ),
          ).filter((b) => b.getClientRects().length > 0)
          const first = buttons.at(0),
            last = buttons.at(-1)
          if (!first || !last) return
          if (
            e.shiftKey &&
            (document.activeElement === first || document.activeElement === e.currentTarget)
          ) {
            e.preventDefault()
            last.focus()
          } else if (!e.shiftKey && document.activeElement === last) {
            e.preventDefault()
            first.focus()
          }
        }}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="dialog-head">
          <h2>{title}</h2>
          {actions}
          <button aria-label="关闭" className="icon-btn" onClick={close}>
            <X size={20} />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
export function LogList({ entries, state }: { entries: GameLog[]; state: GameState }) {
  function formatLog(text: string) {
    for (const p of state.players) text = text.replace(p.name, roles[p.role].name)
    return text
  }
  return (
    <div className="events">
      {[...entries].reverse().map((l, i) => (
        <div key={entries.length - i} className={'event ' + (l.side || 'system')}>
          <span className="round-tag">R{pad(l.round)}</span>
          <span className="bullet" />
          <span>{formatLog(l.text)}</span>
        </div>
      ))}
    </div>
  )
}
export function UnitName({ player }: { player: Player }) {
  return <span style={{ color: teamColor[player.side] }}>{roles[player.role].name}</span>
}
