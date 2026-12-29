import * as THREE from 'three'

export function createRenderer(canvas: HTMLCanvasElement | OffscreenCanvas) {
  try {
    const context = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true })
    if (!context) return null
    return new THREE.WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  } catch {
    return null
  }
}

export function lightStage(scene: THREE.Scene, rimColor = 0x92d8ff) {
  const main = new THREE.DirectionalLight(0xfffaf2, 2.12),
    rim = new THREE.DirectionalLight(rimColor, 2.5)
  main.position.set(-4, 7, 4)
  rim.position.set(2, 5, -6)
  scene.add(new THREE.HemisphereLight(0xffffff, 0xa4b4dd, 1.7), main, rim)
}

// A rig shares one material across all of its meshes. Release it exactly once,
// including when a preview is replaced while the board stays on screen.
export function releaseModel(root: THREE.Object3D) {
  const materials = new Set<THREE.Material>()
  root.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.geometry.dispose()
      for (const mat of [m.material].flat()) materials.add(mat)
    }
  })
  materials.forEach((mat) => mat.dispose())
  root.removeFromParent()
}
