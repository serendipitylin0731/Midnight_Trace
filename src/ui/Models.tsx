import { margin } from './camera'
import { fractions, pointAt, type Clip } from './motion'
import { createRenderer, lightStage, releaseModel } from './stage'
import { useContext, useLayoutEffect, useRef } from 'react'
import { Costumes } from './Look'
import * as THREE from 'three'
import { createFigure } from './figures'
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

// Draw all visible meshes together into a narrow strip. Each canvas copies
// only its own tile. A 4K display no longer allocates a 4K multisampled
// drawing buffer for a handful of 70-pixel game pieces.
const tw = 112,
  th = 154,
  ground = 124,
  size = 96
function makePawn(p: Player, dpr: number, skin?: string) {
  const { model, animate, facing } = createFigure(p.role, skin)
  const root = new THREE.Group()
  // New off-screen units must stay out of the first occupied atlas tile.
  // draw() will enable each root after assigning it a tile for this frame.
  root.visible = false
  const color = teamColor[p.side]
  const pad = (top: number, bot: number, height: number, y: number, color: string, lit = false) => {
    const obj = new THREE.Mesh(
      new THREE.CylinderGeometry(top, bot, height, 36),
      lit
        ? new THREE.MeshBasicMaterial({ color })
        : new THREE.MeshStandardMaterial({ color, roughness: 0.7 }),
    )
    obj.position.y = y
    root.add(obj)
    return obj
  }
  pad(0.36, 0.39, 0.06, 0.035, '#0a111b')
  pad(0.38, 0.39, 0.035, 0.076, color, true)
  pad(0.355, 0.37, 0.035, 0.105, '#1f3540')
  pad(0.31, 0.31, 0.009, 0.125, p.side === 'runner' ? '#17745e' : '#872935')
  model.position.y = 0.127
  root.add(model)
  root.scale.setScalar(size)
  const canvas = document.createElement('canvas')
  canvas.className = 'figures'
  canvas.dataset.look = skin ?? p.role
  canvas.width = tw * dpr
  canvas.height = th * dpr
  const ctx = canvas.getContext('2d')!
  return {
    role: p.role,
    skin,
    root,
    model,
    facing,
    animate,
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
  const skins = useContext(Costumes)
  const data = useRef({ ...props, skins })
  const paint = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const holder = stage.current!
    const el = document.createElement('canvas')
    const gl = createRenderer(el)
    if (!gl) {
      props.onError()
      return
    }
    const renderer = gl
    const lost = () => props.onError()
    el.addEventListener('webglcontextlost', lost)
    const dpr = window.devicePixelRatio >= 1.7 ? 2 : 1.5
    renderer.setPixelRatio(dpr)
    const scene = new THREE.Scene(),
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 30000)
    const pitch = 0.59
    camera.position.set(0, 12000 * Math.sin(pitch), 12000 * Math.cos(pitch))
    camera.lookAt(0, 0, 0)
    lightStage(scene)
    const pawns = new Map<string, ReturnType<typeof makePawn>>()
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let capacity = 0,
      raf = 0
    function frame(now: number, force = false) {
      const reduced = motion.matches
      if (!force) {
        raf = requestAnimationFrame(frame)
        if (document.hidden || data.current.suspended || reduced || holder.closest('.moving')) return
      }
      const { w: W, h: H, active, screen, units, clip, scale } = data.current
      if (W < 1 || H < 1) return
      const visible: Array<ReturnType<typeof makePawn>> = []
      for (const p of pawns.values()) {
        p.root.visible = false
        p.inView = false
      }
      for (const [i, unit] of units.entries()) {
        let f = pawns.get(unit.id)
        const skin = data.current.skins[unit.role]
        if (f && (f.role !== unit.role || f.skin !== skin)) {
          releaseModel(f.root)
          f.canvas.remove()
          f = undefined
        }
        if (!f) {
          f = makePawn(unit, dpr, skin)
          scene.add(f.root)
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
      function draw(f: ReturnType<typeof makePawn>, id: string, i: number, retiring = false) {
        const moving = now < f.since + f.duration
        const progress = moving ? THREE.MathUtils.smoothstep((now - f.since) / f.duration, 0, 1) : 1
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
          ((active === id ? 76 : 64) *
            scale *
            (retiring ? 1 - THREE.MathUtils.smoothstep(progress, 0.76, 1) : 1)) /
          size
        const left = x - tw * 0.5 * ratio,
          top = y - ground * ratio
        if (entering) holder.appendChild(f.canvas)
        f.canvas.style.transform = 'translate3d(' + left + 'px,' + top + 'px,0) scale(' + ratio + ')'
        f.canvas.style.zIndex = String(Math.max(0, Math.round(y + 50)))
        const turn = moving ? Math.atan2(b.x - a.x, (b.y - a.y) / Math.sin(pitch)) : f.facing
        const delta = turn - f.model.rotation.y
        // Only a running piece needs a pose on every frame. Stagger the
        // sub-pixel breathing / head turns and retain each unchanged tile.
        const tick = reduced ? -3 : moving ? -2 : Math.floor((now + i * 21) / (id === active ? 74 : 134))
        if (!entering && !moving && f.tick !== -2 && Math.abs(delta) < 0.01 && (f.tick === tick || !inside))
          return
        f.tick = tick
        f.root.visible = true
        f.root.position.set((visible.length + 0.5) * tw, 0, 0)
        visible.push(f)
        f.model.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (moving ? 0.68 : 1)
        f.animate(reduced ? 0 : now * 0.001 + i * 0.7, moving)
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
      if (!visible.length) return
      if (visible.length > capacity) {
        capacity = visible.length
        renderer.setSize(tw * capacity, th, false)
        camera.left = 0
        camera.right = tw * capacity
        camera.top = ground
        camera.bottom = ground - th
        camera.updateProjectionMatrix()
      }
      renderer.setScissorTest(true)
      renderer.setScissor(0, 0, tw * visible.length, th)
      renderer.render(scene, camera)
      for (const [i, p] of visible.entries()) {
        const { width: w, height: h } = p.canvas
        p.ctx.globalCompositeOperation = 'copy'
        p.ctx.drawImage(el, i * w, 0, w, h, 0, 0, w, h)
      }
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
      el.removeEventListener('webglcontextlost', lost)
      releaseModel(scene)
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [])
  useLayoutEffect(() => {
    data.current = { ...props, skins }
    paint.current()
  }, [props, skins])
  return <div aria-hidden="true" className="pawn-stage" ref={stage} />
}
