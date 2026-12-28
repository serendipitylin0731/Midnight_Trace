import { useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X, ZoomIn, ZoomOut } from 'lucide-react'
import { roles, organizations } from '../../game/roles'
import { CostumeArt, Insignia, lookStyle, useLook } from '../Look'
import { registerDialog } from '../dialogs'
import { pad, teamName } from '../shared'
import { heroIds } from './heroes'
import { badgeCode, profiles } from './profiles'
import './portrait.css'

// This viewer is independent of the roster filters and keeps the open
// dossier, including its selected tab and scroll position, behind it.
export function Portrait({ start, close }: { start: string; close: () => void }) {
  const modal = useRef<HTMLDialogElement>(null)
  const view = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; left: number; top: number } | undefined>(undefined)
  const [index, move] = useState(heroIds.indexOf(start))
  const [large, zoom] = useState(false)
  const id = heroIds[index]
  const hero = roles[id]
  const look = useLook(id)
  function turn(by: number) {
    zoom(false)
    move((i) => (i + heroIds.length + by) % heroIds.length)
  }
  useLayoutEffect(() => {
    const dialog = modal.current!
    const unregister = registerDialog()
    dialog.showModal()
    return () => {
      dialog.close()
      unregister()
    }
  }, [])
  useLayoutEffect(() => {
    const box = view.current!
    box.scrollTo(Math.max(0, (box.scrollWidth * look.focus) / 100 - box.clientWidth / 2), 0)
  }, [id, large, look.focus])
  return (
    <dialog
      className="portrait-view"
      style={lookStyle(look)}
      ref={modal}
      aria-label="特员立绘"
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault()
          turn(e.key === 'ArrowRight' ? 1 : -1)
        }
      }}
    >
      <div className="portrait-back" aria-hidden />
      <button className="portrait-close" onClick={close} aria-label="关闭立绘">
        <X />
      </button>
      <div className="portrait-heading" aria-live="polite">
        <b>
          {badgeCode(id)}
          <i />
          {profiles[id][0]}
        </b>
        <h2>{hero.name}</h2>
        <p>{look.name}</p>
        <span>
          <Insignia role={id} />
          {teamName[hero.side]}
        </span>
        <small>{organizations[hero.org].name}</small>
      </div>
      <div
        className={'portrait-stage' + (large ? ' magnified' : '')}
        ref={view}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          const box = e.currentTarget
          drag.current = { x: e.clientX, y: e.clientY, top: box.scrollTop, left: box.scrollLeft }
          box.setPointerCapture(e.pointerId)
        }}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !large || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          e.currentTarget.scrollTo(d.left + d.x - e.clientX, d.top + d.y - e.clientY)
        }}
        onLostPointerCapture={() => {
          drag.current = undefined
        }}
        onPointerUp={(e) => {
          const d = drag.current
          if (!d || !e.isPrimary) return
          drag.current = undefined
          const dx = e.clientX - d.x
          if (!large && Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(e.clientY - d.y)) turn(dx < 0 ? 1 : -1)
          else if (Math.hypot(dx, e.clientY - d.y) < 7) zoom(!large)
        }}
      >
        <CostumeArt look={look} />
      </div>
      <div className="portrait-controls">
        <div>
          <b>{pad(index + 1)}</b> / {heroIds.length}
        </div>
        <div>
          <button onClick={() => turn(-1)} aria-label="上一张立绘">
            <ChevronLeft />
          </button>
          <button onClick={() => turn(1)} aria-label="下一张立绘">
            <ChevronRight />
          </button>
        </div>
        <button className="portrait-zoom" onClick={() => zoom(!large)} aria-pressed={large}>
          {large ? <ZoomOut /> : <ZoomIn />}
          {large ? '看全图' : '放大'}
        </button>
      </div>
    </dialog>
  )
}
