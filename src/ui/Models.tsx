import type { Clip } from './motion'
import { createRenderer, lightStage, releaseModel } from './stage'
import { useLayoutEffect, useRef } from 'react'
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

function makePawn(p: Player) {
  const { model, animate } = createFigure(p.role)
  const root = new THREE.Group()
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
  return { root, model, animate, station: p.station, since: -1e6, route: [p.station], duration: 0 }
}

export function Models(props: ModelProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const data = useRef(props)
  const paint = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const el = canvas.current!
    const gl = createRenderer(el)
    if (!gl) {
      props.onError()
      return
    }
    const renderer = gl
    const lost = () => props.onError()
    el.addEventListener('webglcontextlost', lost)
    renderer.setPixelRatio(Math.min(2.25, Math.max(1.5, window.devicePixelRatio)))
    const scene = new THREE.Scene(),
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 30000)
    const pitch = 0.59
    camera.position.set(0, 12000 * Math.sin(pitch), 12000 * Math.cos(pitch))
    camera.lookAt(0, 0, 0)
    lightStage(scene)
    const pawns = new Map<string, ReturnType<typeof makePawn>>()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let W = 0,
      H = 0,
      raf = 0,
      last = 0,
      delay = 0
    function frame(now: number, force = false) {
      if (!force) {
        raf = requestAnimationFrame(frame)
        if (now - last < delay || document.hidden || data.current.suspended) return
      }
      last = now
      const { w, h, active, screen, units, clip, scale } = data.current
      if (w < 1 || h < 1) return
      if (w !== W || h !== H) {
        renderer.setSize((W = w), (H = h), false)
        camera.left = -W / 2
        camera.right = W / 2
        camera.top = H / 2
        camera.bottom = -H / 2
        camera.updateProjectionMatrix()
      }
      delay = reduced ? 999999 : 50
      for (const p of pawns.values()) p.root.visible = false
      for (const [i, unit] of units.entries()) {
        let f = pawns.get(unit.id)
        if (!f) {
          f = makePawn(unit)
          scene.add(f.root)
          pawns.set(unit.id, f)
        }
        if (f.station !== unit.station) {
          const play =
            clip?.id === unit.id && clip.stops[0] === f.station && clip.stops.at(-1) === unit.station
          f.route = play ? clip.stops : [unit.station]
          f.since = now
          f.station = unit.station
          f.duration = !reduced && play ? clip.duration : 0
        }
        draw(f, unit.id, i)
      }
      function draw(f: ReturnType<typeof makePawn>, id: string, i: number, retiring = false) {
        const moving = now < f.since + f.duration
        const progress = moving ? THREE.MathUtils.smoothstep((now - f.since) / f.duration, 0, 1) : 1
        const at = progress * (f.route.length - 1)
        const leg = Math.floor(at)
        const a = screen[f.route[leg]],
          b = screen[f.route[Math.min(leg + 1, f.route.length - 1)]]
        if (!a || !b) return
        const t = at % 1,
          x = a.x + (b.x - a.x) * t,
          y = a.y + (b.y - a.y) * t
        if (x < -65 || x > W + 65 || y < -15 || y > H + 110) return
        if (moving) delay = 16
        f.root.position.set(x - W / 2, 0, (y - H / 2) / Math.sin(pitch))
        f.root.scale.setScalar(
          (active === id ? 76 : 64) *
            scale *
            (retiring ? 1 - THREE.MathUtils.smoothstep(progress, 0.76, 1) : 1),
        )
        f.root.visible = true
        const turn = moving ? Math.atan2(b.x - a.x, (b.y - a.y) / Math.sin(pitch)) : x > W / 2 ? -0.39 : 0.39
        const delta = turn - f.model.rotation.y
        f.model.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (moving ? 0.68 : 1)
        f.animate(reduced ? 0 : now * 0.001 + i * 0.7, moving)
      }
      // A returning contact appears at its new sighting without revealing its hidden route.
      for (const [id, f] of pawns)
        if (!units.some((u) => u.id === id)) {
          if (clip?.escaped && clip.id === id && f.station === clip.stops[0] && !reduced) {
            if (f.route !== clip.stops) {
              f.route = clip.stops
              f.since = now
              f.duration = clip.duration
            }
            if (now < f.since + f.duration) {
              draw(f, id, 0, true)
              continue
            }
          }
          f.station = ''
          f.since = -1e6
        }
      renderer.render(scene, camera)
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
    raf = requestAnimationFrame(frame)
    return () => {
      cancelAnimationFrame(raf)
      el.removeEventListener('webglcontextlost', lost)
      releaseModel(scene)
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [])
  useLayoutEffect(() => {
    data.current = props
    paint.current()
  }, [props])
  return <canvas aria-hidden="true" className="figures" ref={canvas} />
}
