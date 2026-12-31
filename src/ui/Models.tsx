import { margin } from './camera'
import { fractions, pointAt, type Clip } from './motion'
import { tw, th, ground, tileSize as size, pitch, type Pose } from './pawnAtlas'
import { PawnPainter, SharedPainter } from './paintPawns'
import { useContext, useLayoutEffect, useRef } from 'react'
import { Costumes } from './Look'
import { MathUtils } from 'three'
import { timing } from './figurines/gesture'
import { stance } from './stances'
import type { Player } from '../game/types'
import { teamColor } from './shared'
import type { Point } from './layout'

interface ModelProps {
  clip: Clip | null
  suspended: boolean
  units: Player[]
  active: string
  w: number
  h: number
  scale: number
  screen: Record<string, Point>
  onError: () => void
}

function makePawn(p: Player, dpr: number, skin?: string) {
  const { facing } = stance(p.role, skin || undefined)
  const canvas = document.createElement('canvas')
  canvas.className = 'figures'
  canvas.dataset.look = skin ?? p.role
  canvas.width = tw * dpr
  canvas.height = th * dpr
  const ctx = canvas.getContext('2d')!
  return {
    role: p.role,
    clock: timing(skin || p.role),
    skin,
    facing,
    angle: facing,
    side: p.side,
    painted: false,
    canvas,
    ctx,
    inView: false,
    tick: -1,
    station: p.station,
    since: -1e6,
    route: [p.station],
    schedule: [0],
    duration: 0,
  }
}

export function Models(props: ModelProps) {
  const stage = useRef<HTMLDivElement>(null)
  const shared = useContext(SharedPainter)
  const skins = useContext(Costumes)
  const data = useRef({ ...props, skins })
  const paint = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const holder = stage.current!
    const painter = shared ?? new PawnPainter()
    const { dpr } = painter
    type Pawn = ReturnType<typeof makePawn>
    const updates = new Map<Pawn, Pose>()
    let closed = false,
      rendering = false
    async function flush() {
      if (rendering || closed || !updates.size) return
      const batch = [...updates].filter(([p]) => p.inView)
      updates.clear()
      if (!batch.length) return
      rendering = true
      const strip = await painter.draw(batch.map(([, pose]) => pose))
      try {
        if (closed) return
        if (!strip) {
          props.onError()
          return
        }
        holder.dataset.renderer = strip instanceof HTMLCanvasElement ? 'main' : 'worker'
        for (const [index, [p]] of batch.entries()) {
          if (!p.inView || p.canvas.parentNode !== holder) continue
          const { width: w, height: h } = p.canvas
          p.ctx.globalCompositeOperation = 'copy'
          p.ctx.drawImage(strip, index * w, 0, w, h, 0, 0, w, h)
          p.painted = true
        }
        if ([...pawns.values()].every((p) => !p.inView || p.painted)) delete holder.dataset.pending
      } finally {
        if (strip && !(strip instanceof HTMLCanvasElement)) strip.close()
        rendering = false
        if (!closed && strip && updates.size) void flush()
      }
    }
    const pawns = new Map<string, ReturnType<typeof makePawn>>()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let raf = 0
    function frame(now: number, force = false) {
      const reduced = motion.matches
      if (!force) {
        raf = requestAnimationFrame(frame)
        if (document.hidden || data.current.suspended || reduced || holder.closest('.moving')) return
      }
      const { w: W, h: H, active, screen, units, clip, scale } = data.current
      if (W < 1 || H < 1) return
      for (const p of pawns.values()) {
        p.inView = false
      }
      for (const [i, unit] of units.entries()) {
        let f = pawns.get(unit.id)
        const skin = data.current.skins[unit.role]
        if (f && (f.role !== unit.role || f.skin !== skin)) {
          updates.delete(f)
          f.canvas.remove()
          f = undefined
        }
        if (!f) {
          f = makePawn(unit, dpr, skin)
          pawns.set(unit.id, f)
        }
        if (f.station !== unit.station) {
          const play =
            clip?.id === unit.id && clip.stops[0] === f.station && clip.stops.at(-1) === unit.station
          f.route = play ? clip.stops : [unit.station]
          f.schedule = fractions(f.route, screen)
          f.since = now
          f.station = unit.station
          f.duration = !reduced && play ? clip.duration : 0
        }
        draw(f, unit.id, i)
      }
      function draw(f: Pawn, id: string, i: number, retiring = false) {
        const moving = now < f.since + f.duration
        const progress = moving ? MathUtils.smoothstep((now - f.since) / f.duration, 0, 1) : 1
        const { leg, t } = moving ? pointAt(f.schedule, progress) : { leg: f.route.length - 1, t: 0 }
        const a = screen[f.route[leg]],
          b = screen[f.route[Math.min(leg + 1, f.route.length - 1)]]
        if (!a || !b) return
        const x = a.x + (b.x - a.x) * t,
          y = a.y + (b.y - a.y) * t
        if (x < -margin.x || x > W + margin.x || y < -margin.y || y > H + margin.y) return
        f.inView = true
        const entering = f.canvas.parentNode !== holder
        const inside = x >= -60 && x <= W + 60 && y >= -25 && y <= H + 120
        const ratio =
          ((active === id ? 76 : 64) * scale * (retiring ? 1 - MathUtils.smoothstep(progress, 0.76, 1) : 1)) /
          size
        const left = x - tw * 0.5 * ratio,
          top = y - ground * ratio
        if (entering) {
          holder.appendChild(f.canvas)
          if (!f.painted) holder.dataset.pending = 'true'
        }
        f.canvas.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0) scale(' + ratio + ')'
        f.canvas.style.zIndex = String(id === active ? H + margin.y + 80 : Math.max(0, Math.round(y + 50)))
        const turn = moving ? Math.atan2(b.x - a.x, (b.y - a.y) / Math.sin(pitch)) : f.facing
        const delta = turn - f.angle
        // Each visible pawn keeps its own phase when a different player
        // enters sight. After a move, settle before starting another gesture.
        const idle = f.since < 0 ? now * 0.001 + f.clock.seed * 7 : (now - f.since - f.duration) * 0.001
        const time = reduced ? 0 : moving ? (now - f.since) * 0.001 : idle
        const cue = f.clock.auto(time)
        const acting = cue > 0 && cue < f.clock.action.duration
        // Spend the extra frames on active gestures, not distant breathing.
        const interval = acting ? (id === active ? 42 : 64) : id === active ? 82 : 154
        const tick = reduced ? -3 : moving ? -2 : Math.floor((now + i * 21) / interval)
        if (!entering && !moving && f.tick !== -2 && Math.abs(delta) < 0.01 && (f.tick === tick || !inside))
          return
        f.tick = tick
        f.angle += Math.atan2(Math.sin(delta), Math.cos(delta)) * (moving ? 0.68 : 1)
        updates.set(f, {
          role: f.role,
          skin: f.skin,
          side: f.side,
          color: teamColor[f.side],
          angle: f.angle,
          time,
          moving,
        })
      }
      // A returning contact appears at its new sighting without revealing its hidden route.
      for (const [id, f] of pawns)
        if (!units.some((u) => u.id === id)) {
          if (clip?.escaped && clip.id === id && f.station === clip.stops[0] && !reduced) {
            if (f.route !== clip.stops) {
              f.route = clip.stops
              f.schedule = fractions(f.route, screen)
              f.since = now
              f.duration = clip.duration
            }
            if (now < f.since + f.duration) {
              draw(f, id, 0, true)
              continue
            }
          }
          // Keep a previously visible target until contact. An unseen
          // target has no cached station and never appears before impact.
          if (clip?.caught === id && f.station && f.station === clip.stops.at(-1) && !reduced) {
            const hunter = pawns.get(clip.id)
            if (hunter && now < hunter.since + hunter.duration * 0.87) {
              f.route = [f.station]
              f.duration = 0
              draw(f, id, 0)
              continue
            }
          }
          f.station = ''
          f.since = -1e6
        }
      for (const p of pawns.values()) if (!p.inView && p.canvas.parentNode === holder) p.canvas.remove()
      if (!updates.size && !rendering) delete holder.dataset.pending
      void flush()
    }
    paint.current = () => {
      for (const p of data.current.units) {
        const f = pawns.get(p.id)
        if (f && !f.station) {
          f.station = p.station
          f.route = [p.station]
          f.duration = 0
        }
      }
      frame(performance.now(), true)
    }
    const updateMotion = () => {
      frame(performance.now(), true)
    }
    motion.addEventListener('change', updateMotion)
    raf = requestAnimationFrame(frame)
    return () => {
      motion.removeEventListener('change', updateMotion)
      holder.replaceChildren()
      cancelAnimationFrame(raf)
      closed = true
      updates.clear()
      if (!shared) painter.close()
    }
  }, [shared])
  useLayoutEffect(() => {
    data.current = { ...props, skins }
    paint.current()
  }, [props, skins])
  return <div aria-hidden="true" className="pawn-stage" ref={stage} />
}
