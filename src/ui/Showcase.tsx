import { useLayoutEffect, useRef, useState } from 'react'
import { Expand, Footprints, Minimize, Rotate3d, UserRound } from 'lucide-react'
import * as THREE from 'three'
import { roles } from '../game/roles'
import { createFigure } from './figures'
import { useLook } from './Look'
import { createRenderer, lightStage, releaseModel } from './stage'
import { Face, teamColor } from './shared'
import './showcase.css'

// Both sizes use the exact same rig and walking cycle as the board.
export function Showcase({ role, display = false }: { role: string; display?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [unavailable, fail] = useState(false)
  const [large, enlarge] = useState(display)
  const [moving, run] = useState(false)
  const { variant: skin } = useLook(role)
  const input = useRef({ role, skin, moving, large, angle: 0, touched: 0, left: 0, drag: false })
  const state = input.current
  const color = teamColor[roles[role].side]
  useLayoutEffect(() => {
    state.role = role
    state.skin = skin
    state.moving = moving
    state.large = large
    state.touched = performance.now()
  }, [role, skin, moving, large])
  useLayoutEffect(() => {
    const el = canvas.current!
    const renderer = createRenderer(el)
    if (!renderer) {
      fail(true)
      return
    }
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 30)
    const pitch = 0.44
    camera.position.set(0, 10 * Math.sin(pitch) + 0.49, 10 * Math.cos(pitch))
    camera.lookAt(0, 0.49, 0)
    lightStage(scene, 0xb8d9ff)
    renderer.setPixelRatio(Math.min(2.25, Math.max(1.55, window.devicePixelRatio)))
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let model: ReturnType<typeof createFigure> | undefined
    let selected = '',
      frame = 0,
      prev = 0,
      last = 0,
      visible = true,
      w = 0,
      h = 0
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
    })
    io.observe(el)
    const lost = () => fail(true)
    el.addEventListener('webglcontextlost', lost)
    function render(now: number) {
      frame = requestAnimationFrame(render)
      if (!renderer || !visible || document.hidden) return
      const reduced = motion.matches
      const identity = state.skin ?? state.role
      const changed = selected !== identity
      const dirty = changed || state.touched > prev || el.clientWidth !== w || el.clientHeight !== h
      if (
        !dirty &&
        ((!state.moving && reduced) ||
          now - prev < (state.drag || state.moving || now - last < 320 ? 15 : 45))
      )
        return
      prev = now
      if (changed) {
        if (model) releaseModel(model.model)
        selected = identity
        model = createFigure(state.role, state.skin)
        el.dataset.look = identity
        scene.add(model.model)
        state.angle = model.facing
        last = now
      }
      if (w !== el.clientWidth || h !== el.clientHeight) {
        w = el.clientWidth
        h = el.clientHeight
        if (w && h) {
          renderer.setSize(w, h, false)
          const span = Math.max(0.645, (0.51 * h) / w)
          camera.left = (-span * w) / h
          camera.right = (span * w) / h
          camera.top = span
          camera.bottom = -span
          camera.updateProjectionMatrix()
        }
      }
      if (!w || !h || !model) return
      const phase = reduced ? 1 : Math.min(1, (now - last) / 280)
      const idle = state.drag || reduced ? 0 : Math.sin(now / 1700) * 0.068
      model.model.rotation.y = state.angle + idle + 0.24 * Math.sign(model.facing) * (1 - phase) ** 3
      model.model.scale.setScalar(1 - 0.19 * (1 - phase) ** 3)
      model.animate(reduced && !state.moving ? 0 : now * 0.001, state.moving)
      renderer.render(scene, camera)
    }
    frame = requestAnimationFrame(render)
    return () => {
      cancelAnimationFrame(frame)
      io.disconnect()
      el.removeEventListener('webglcontextlost', lost)
      releaseModel(scene)
      renderer.dispose()
      renderer.forceContextLoss()
    }
  }, [])
  if (unavailable)
    return display ? (
      <div className="no-3d">
        <Face id={role} />
        <small>此设备无法显示 3D，已切换为角色画像。</small>
      </div>
    ) : null
  const name = roles[role].name
  return (
    <div className={'showcase' + (large ? ' enlarged' : '')} style={{ color }}>
      <div className="showcase-floor" />
      <canvas
        ref={canvas}
        role="img"
        aria-label={name + '的 3D 模型，左右拖动旋转'}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          state.left = e.clientX
          state.drag = true
        }}
        onPointerMove={(e) => {
          if (!state.drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          state.angle += (e.clientX - state.left) * 0.025
          state.left = e.clientX
          state.touched = performance.now()
        }}
        onLostPointerCapture={() => {
          state.drag = false
        }}
      />
      {!display && (
        <button
          className="showcase-expand"
          aria-expanded={large}
          title={large ? '收起模型' : '查看 3D 模型'}
          aria-label={large ? '收起模型' : '查看 3D 模型'}
          onClick={() => {
            enlarge(!large)
            run(false)
          }}
        >
          {large ? <Minimize size={15} /> : <Expand size={14} />}
        </button>
      )}
      {large && (
        <>
          {!display && <b>{name}</b>}
          <div className="showcase-controls">
            <button
              title="向右旋转 45 度，或拖动模型"
              onClick={() => {
                state.angle += Math.PI / 4
                state.touched = performance.now()
              }}
            >
              <Rotate3d size={16} />
              旋转
            </button>
            <button onClick={() => run(!moving)}>
              {moving ? <UserRound size={16} /> : <Footprints size={16} />}
              {moving ? '站立' : '跑动'}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
