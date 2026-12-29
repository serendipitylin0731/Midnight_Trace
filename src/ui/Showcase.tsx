import { useLayoutEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { roles } from '../game/roles'
import { createFigure } from './figures'
import { useLook } from './Look'
import { createRenderer, releaseModel } from './stage'
import { teamColor } from './shared'
import './showcase.css'

// A single canvas is part of the portrait. The uniform and the joints are
// shared with the board figure. Manual rotation interrupts the slow turn.
export function Showcase({
  role,
  variant,
  zoomable = false,
}: {
  role: string
  variant?: string
  zoomable?: boolean
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [unavailable, fail] = useState(false)
  const [large, expand] = useState(false)
  const [closeUp, focusFace] = useState(false)
  const { variant: skin } = useLook(role, variant)
  const input = useRef({
    role,
    skin,
    angle: 0,
    touched: 0,
    left: 0,
    top: 0,
    drag: false,
    moved: false,
    hold: 0,
    closeUp: false,
  })
  const state = input.current
  const color = teamColor[roles[role].side]
  useLayoutEffect(() => {
    state.role = role
    state.skin = skin
    state.closeUp = large && closeUp
    state.touched = performance.now()
    state.hold = state.touched + 1700
  }, [role, skin, large, closeUp])
  function toggle() {
    focusFace(false)
    expand(!large)
  }
  useLayoutEffect(() => {
    const el = canvas.current!
    const renderer = createRenderer(el)
    if (!renderer) {
      fail(true)
      return
    }
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 30)
    renderer.setPixelRatio(Math.min(2.25, Math.max(1.8, window.devicePixelRatio)))
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    let model: ReturnType<typeof createFigure> | undefined
    let selected = '',
      frame = 0,
      prev = 0,
      last = 0,
      focus = 0,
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
      if (!dirty && (reduced || now - prev < (state.drag || now - last < 320 ? 14 : 31))) return
      const elapsed = Math.min(66, Math.max(0, now - prev))
      prev = now
      if (changed) {
        if (model) releaseModel(model.model)
        selected = identity
        model = createFigure(state.role, state.skin)
        el.dataset.look = identity
        scene.add(model.model)
        state.angle = model.facing
        state.hold = now + 610
        last = now
      }
      const target = Number(state.closeUp)
      const resize = w !== el.clientWidth || h !== el.clientHeight
      if (resize || target !== focus) {
        const delta = target - focus
        focus =
          reduced || resize || Math.abs(delta) < 0.003
            ? target
            : focus + delta * (1 - Math.exp(-elapsed / 68))
        w = el.clientWidth
        h = el.clientHeight
        if (w && h) {
          if (resize) renderer.setSize(w, h, false)
          const center = 0.461 + 0.323 * focus
          const pitch = 0.086 - 0.061 * focus
          camera.position.set(0, 10 * Math.sin(pitch) + center, 10 * Math.cos(pitch))
          camera.lookAt(0, center, 0)
          const span = Math.max(0.58 - 0.337 * focus, ((0.4 - 0.214 * focus) * h) / w)
          camera.left = (-span * w) / h
          camera.right = (span * w) / h
          camera.top = span
          camera.bottom = -span
          camera.updateProjectionMatrix()
        }
      }
      if (!w || !h || !model) return
      const phase = reduced ? 1 : Math.min(1, (now - last) / 280)
      if (!state.drag && !reduced && now > state.hold) state.angle += elapsed * 0.000245
      model.model.rotation.y = state.angle + 0.24 * Math.sign(model.facing) * (1 - phase) ** 3
      model.model.scale.setScalar(1 - 0.19 * (1 - phase) ** 3)
      model.animate(reduced ? 0 : (now - last) * 0.001, false)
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
  if (unavailable) return null
  const name = roles[role].name
  return (
    <div className="showcase" style={{ color }} data-expanded={zoomable ? large : undefined}>
      {!closeUp && <div className="showcase-floor" />}
      <canvas
        ref={canvas}
        role={zoomable ? 'button' : 'img'}
        aria-pressed={zoomable ? large : undefined}
        tabIndex={0}
        onKeyDown={(e) => {
          if (zoomable && (e.key === 'Enter' || e.key === ' ' || (large && e.key === 'Escape'))) {
            e.preventDefault()
            e.stopPropagation()
            if (!e.repeat) toggle()
          }
          if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault()
            state.angle += e.key === 'ArrowLeft' ? -Math.PI / 8 : Math.PI / 8
            state.touched = performance.now()
            state.hold = state.touched + 2000
          }
        }}
        aria-label={
          name + '的 3D 模型，左右拖动旋转' + (zoomable ? (large ? '，点击收起' : '，点击放大') : '')
        }
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          state.left = e.clientX
          state.top = e.clientY
          state.moved = false
          state.drag = true
        }}
        onPointerMove={(e) => {
          if (!state.drag || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          if (!state.moved && Math.hypot(e.clientX - state.left, e.clientY - state.top) < 5) return
          state.moved = true
          state.angle += (e.clientX - state.left) * (large ? 0.013 : 0.025)
          state.left = e.clientX
          state.touched = performance.now()
        }}
        onClick={(e) => {
          // Resize after the native click so a touch can't land on the portrait underneath.
          if (zoomable && (!state.moved || e.detail === 0)) toggle()
        }}
        onLostPointerCapture={() => {
          state.drag = false
          state.hold = performance.now() + 1800
        }}
      />
      {large && (
        <button
          type="button"
          className="model-zoom"
          onClick={() => {
            focusFace(!closeUp)
            canvas.current?.focus({ preventScroll: true })
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault()
              e.stopPropagation()
              toggle()
              canvas.current?.focus({ preventScroll: true })
            }
          }}
        >
          {closeUp ? '看全身' : '看特写'}
        </button>
      )}
      {zoomable && (
        <span className="model-scale" aria-hidden>
          {large ? '拖动旋转　·　点击收起' : '3D ↗'}
        </span>
      )}
    </div>
  )
}
