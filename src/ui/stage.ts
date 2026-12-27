import * as THREE from 'three'

export function createRenderer(canvas: HTMLCanvasElement) {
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

// Figure materials are shared across canvases. Only dispose the materials
// unique to the object (such as the base). A renderer owns its GPU programs.
export function releaseModel(root: THREE.Object3D) {
  root.traverse((m) => {
    if (m instanceof THREE.Mesh) {
      m.geometry.dispose()
      for (const mat of [m.material].flat()) if (!mat.userData.shared) mat.dispose()
    }
  })
  root.removeFromParent()
}
