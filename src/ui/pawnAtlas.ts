import * as THREE from 'three'
import { createFigure } from './figures'
import { createRenderer, lightStage, releaseModel } from './stage'
import type { Side } from '../game/types'

// The painter only receives poses already projected by the seat's own view.
// It never sees station names, routes, dice, or hidden actors.
export interface Pose {
  role: string
  skin?: string
  color: string
  side: Side
  angle: number
  time: number
  moving: boolean
}
export const tw = 112,
  th = 154,
  ground = 124,
  tileSize = 96,
  pitch = 0.59
function build(p: Pose) {
  const { model, animate } = createFigure(p.role, p.skin, 'board')
  const root = new THREE.Group()
  // New off-screen units must stay out of the first occupied atlas tile.
  // draw() will enable each root after assigning it a tile for this frame.
  root.visible = false
  const color = p.color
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
  root.scale.setScalar(tileSize)

  return { root, model, animate }
}

// One multisampled 3D strip, cropped to the number of poses that changed.
export function createAtlas(el: HTMLCanvasElement | OffscreenCanvas, dpr: number) {
  const renderer = createRenderer(el)
  if (!renderer) return null
  renderer.setPixelRatio(dpr)
  const scene = new THREE.Scene(),
    camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 30000)
  camera.position.set(0, 12000 * Math.sin(pitch), 12000 * Math.cos(pitch))
  camera.lookAt(0, 0, 0)
  lightStage(scene)
  const pieces = new Map<string, ReturnType<typeof build>>()
  let capacity = 0
  return {
    draw(batch: Pose[]) {
      if (renderer.getContext().isContextLost()) throw Error('Board graphics unavailable')
      for (const piece of pieces.values()) piece.root.visible = false
      batch.forEach((p, index) => {
        const id = p.skin || p.role
        let piece = pieces.get(id)
        if (!piece) {
          piece = build(p)
          pieces.set(id, piece)
          scene.add(piece.root)
        }
        piece.root.visible = true
        piece.root.position.set((index + 0.5) * tw, 0, 0)
        piece.model.rotation.y = p.angle
        piece.animate(p.time, p.moving)
      })
      if (batch.length > capacity) {
        capacity = batch.length
        renderer.setSize(tw * capacity, th, false)
        camera.left = 0
        camera.right = tw * capacity
        camera.top = ground
        camera.bottom = ground - th
        camera.updateProjectionMatrix()
      }
      renderer.setScissorTest(true)
      renderer.setScissor(0, 0, tw * batch.length, th)
      renderer.render(scene, camera)
    },
    dispose() {
      releaseModel(scene)
      renderer.dispose()
      renderer.forceContextLoss()
    },
  }
}
