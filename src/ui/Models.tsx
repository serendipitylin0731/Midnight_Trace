import { useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import { createFigure } from './figures'
import type { BoardMap, Player } from '../game/types'
import { teamColor } from './shared'
import type { Point } from './layout'

interface ModelProps {
  map: BoardMap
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

function journey(map: BoardMap, start: string, p: Player) {
  const line = map.lines.find((l) => l.id === p.line)
  if (!line || !line.stops.includes(start)) return [start, p.station]
  const { stops } = line,
    n = stops.length,
    a = stops.indexOf(start),
    b = stops.indexOf(p.station)
  const reverse = line.loop && Math.abs(a - b) > n / 2,
    dir = (b > a ? 1 : -1) * (reverse ? -1 : 1)
  return Array.from(
    { length: (reverse ? n - Math.abs(a - b) : Math.abs(a - b)) + 1 },
    (_, i) => stops[(a + i * dir + n) % n],
  )
}
export function Models(props: ModelProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const data = useRef(props)
  const paint = useRef<() => void>(() => {})
  useLayoutEffect(() => {
    const el = canvas.current!
    if (!el.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })) {
      props.onError()
      return
    }
    const renderer = new THREE.WebGLRenderer({ canvas: el, alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(2.25, Math.max(1.5, window.devicePixelRatio)))
    const scene = new THREE.Scene(),
      camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 30000)
    const pitch = 0.59
    camera.position.set(0, 12000 * Math.sin(pitch), 12000 * Math.cos(pitch))
    camera.lookAt(0, 0, 0)
    const main = new THREE.DirectionalLight(0xfffaf2, 2.12),
      rim = new THREE.DirectionalLight(0x92d8ff, 2.5)
    main.position.set(-4, 7, 4)
    rim.position.set(2, 5, -6)
    scene.add(new THREE.HemisphereLight(0xffffff, 0xa4b4dd, 1.7), main, rim)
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
        if (now - last < delay || document.hidden) return
      }
      last = now
      const { w, h, active, screen, units, map, scale } = data.current
      if (w < 1 || h < 1) return
      if (w !== W || h !== H) {
        renderer.setSize((W = w), (H = h), false)
        camera.left = -W / 2
        camera.right = W / 2
        camera.top = H / 2
        camera.bottom = -H / 2
        camera.updateProjectionMatrix()
      }
      delay = reduced ? 999999 : 90
      for (const p of pawns.values()) p.root.visible = false
      for (const [i, unit] of units.entries()) {
        let f = pawns.get(unit.id)
        if (!f) {
          f = makePawn(unit)
          scene.add(f.root)
          pawns.set(unit.id, f)
        }
        if (f.station !== unit.station) {
          f.route = journey(map, f.station, unit)
          f.since = now
          f.station = unit.station
          f.duration = reduced ? 0 : Math.min(620, 220 + f.route.length * 65)
        }
        const moving = now < f.since + f.duration
        const progress = moving ? THREE.MathUtils.smoothstep((now - f.since) / f.duration, 0, 1) : 1
        const at = progress * (f.route.length - 1)
        const a = screen[f.route[Math.floor(at)]],
          b = screen[f.route[Math.ceil(at)]]
        if (!a || !b) continue
        const t = at % 1,
          x = a.x + (b.x - a.x) * t,
          y = a.y + (b.y - a.y) * t
        if (x < -65 || x > W + 65 || y < -15 || y > H + 110) continue
        if (moving) delay = 16
        f.root.position.set(x - W / 2, 0, (y - H / 2) / Math.sin(pitch))
        f.root.scale.setScalar((active === unit.id ? 76 : 64) * scale)
        f.root.visible = true
        const turn = moving ? Math.atan2(b.x - a.x, (b.y - a.y) / Math.sin(pitch)) : x > W / 2 ? -0.39 : 0.39
        f.model.rotation.y = turn
        f.animate(reduced ? 0 : now * 0.001 + i * 0.7, moving)
      }
      // A returning contact appears at its new sighting without revealing its hidden route.
      for (const [id, f] of pawns)
        if (!units.some((u) => u.id === id)) {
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
      scene.traverse((m) => {
        if (m instanceof THREE.Mesh) {
          m.geometry.dispose()
          for (const material of [m.material].flat()) material.dispose()
        }
      })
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
