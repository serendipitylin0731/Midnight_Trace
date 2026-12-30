import {
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  Mesh,
  OrthographicCamera,
  Scene,
  ShaderMaterial,
  Texture,
  WebGLRenderer,
} from 'three'
import { software } from './software'
import { Acting, boneCount, Joint } from './acting'
import { step, type Brush, type Point } from './paint'
import type { Performance } from '../skinSeries'

const {
  Root,
  Spine,
  Head,
  Hair,
  Ends,
  Shoulder,
  Elbow,
  Wrist,
  Index,
  Knuckle,
  Sleeve,
  FarShoulder,
  FarElbow,
  Prop,
  Hem,
} = Joint
const blend = (x: number, from: number, to: number) => step((x - from) / (to - from))

// The long silk sleeve overlaps the trousers. Give each its own boundary
// vertices along the line of negative space so a raised elbow doesn't pull
// the leg along with it. Keys are [height, seam] in the original costume.
const split = [
  [784, 717],
  [800, 730],
  [820, 751],
  [860, 747],
  [872, 767],
  [880, 790],
  [892, 797],
  [960, 799],
  [982, 827],
  [996, 848],
  [1088, 877],
  [1120, 886],
  [1160, 906],
  [1200, 952],
  [1280, 1008],
]
function innerEdge(y: number) {
  if (y <= 784) return 717
  for (let i = 1; i < split.length; i++) {
    const [h, x] = split[i]
    const [top, left] = split[i - 1]
    if (y <= h) return left + ((x - left) * (y - top)) / (h - top)
  }
  return 1008
}

// Skin weights are authored in the costume's bind pose. A hard surface
// (book cover, eyes, bracelets) belongs to one bone, fabric can span joints.
function bind(kind: Performance, x: number, y: number, weights: Float32Array, outer = x > innerEdge(y)) {
  weights.fill(0)
  weights[Root] = 1
  function paint(j: Joint, w: number) {
    if (!w) return
    for (let i = 0; i < boneCount; i++) weights[i] *= 1 - w
    weights[j] += w
  }
  if (kind === 'origami') {
    paint(Spine, blend(y, 1000, 696))
    paint(Hem, blend(y, 902, 1170) * blend(y, 1510, 1280) * blend(x, 560, 349))
    const fanSide = blend(x, 435 - (y - 480) * 0.19, 289 - (y - 480) * 0.19)
    paint(FarShoulder, fanSide * blend(y, 395, 552))
    paint(FarElbow, blend(x, 394, 240) * blend(y, 702, 948) * blend(y, 1275, 1080))
    paint(Prop, blend(y, 1140, 1248) * blend(x + 0.45 * (y - 1200) + 0.52 * Math.max(0, y - 1300), 347, 269))
    const edge = 580 + 0.47 * Math.min(y - 465, 240)
    const seam = blend(y, 668, 784)
    const armpit = blend(x, edge - 55, edge + 71) * (1 - seam) + blend(x, 704, 820) * seam
    const arm = (outer ? Math.max(armpit, blend(y, 784, 975)) : y > 784 ? 0 : armpit) * blend(y, 383, 500)
    paint(Shoulder, arm)
    paint(Sleeve, arm * blend(y, 535, 738))
    paint(Elbow, blend(x, 696, 781) * blend(y, 759, 548))
    paint(Wrist, blend(x, 715, 809) * blend(y, 496, 425))
    paint(Index, blend(x, 881, 943) * blend(y, 528, 444))
    paint(Knuckle, blend(x, 944, 984) * blend(y, 496, 409))
    const limit = 367 + 40 * blend(x, 470, 542) + 34 * blend(x, 425, 350) + 52 * blend(x, 266, 147)
    const head =
      blend(y, limit + 26 + 38 * blend(x, 252, 131), limit - 42 - 54 * blend(x, 208, 123)) *
      blend(x, 804, 740)
    paint(Head, head)
    paint(Hair, head * blend(x, 404, 269))
    paint(Ends, head * blend(x, 286, 81))
  } else {
    paint(Spine, blend(y, 1090, 830))
    paint(Hem, blend(y, 801, 1115) * blend(x, 441, 235) * blend(y, 1550, 1262))
    const book = blend(x + 0.36 * (y - 761), 680, 801) * blend(y, 549, 672) * blend(y, 1102, 1004)
    paint(FarShoulder, blend(x, 675, 890) * blend(y, 474, 691) * blend(y, 1054, 937))
    paint(FarElbow, book)
    paint(Prop, blend(x + 0.37 * (y - 740), 741, 806) * blend(y, 562, 615) * blend(y, 1061, 991))
    const edge = 507 - Math.max(0, y - 643) * 0.66
    const arm = blend(x, edge + 14, edge - 101) * blend(y, 911, 863)
    paint(Shoulder, arm * blend(y, 429, 560))
    paint(Elbow, arm * blend(x + 0.15 * (y - 635), 411, 254))
    paint(Sleeve, arm * blend(x, 232, 123) * blend(y, 579, 728))
    paint(Wrist, blend(x, 309, 215) * blend(y, 641, 547))
    paint(Index, blend(x, 255, 189) * blend(y, 482, 440))
    paint(Knuckle, blend(x, 209, 161) * blend(y, 436, 392))
    const limit = 440 + 56 * blend(x, 649, 803)
    const head = blend(x, 263, 320) * blend(y, limit + 20, limit - 49)
    paint(Head, head)
    paint(Hair, head * blend(x, 710, 852))
    paint(Ends, head * blend(x, 851, 967))
  }
}
const depth = [0, 0, 40, 20, -12, -50, 28, 108, 135, 149, 0, 34, 83, 117, -35]
// Use the same weights and camera for details inked over flexible clothing.
export function pin(actor: Acting, x: number, y: number): Point {
  const weights = new Float32Array(boneCount)
  bind(actor.kind, x, y, weights)
  let u = 0,
    v = 0,
    z = 0
  for (let j = 0; j < boneCount; j++) z += weights[j] * depth[j]
  for (let j = 0; j < boneCount; j++) {
    if (!weights[j]) continue
    const [a, b] = actor.at(j, x, y, z)
    u += weights[j] * a
    v += weights[j] * b
  }
  return [u, v]
}
function geometry(kind: Performance) {
  const separate = kind === 'origami'
  const cols = 128 + (separate ? 1 : 0),
    rows = 192,
    n = (cols + 1) * (rows + 1)
  const positions = new Float32Array(n * 3)
  const bones = new Uint8Array(n * 4),
    weights = new Float32Array(n * 4)
  const skin = new Float32Array(boneCount)
  const faces = new Uint16Array(cols * rows * 6)
  let cursor = 0
  for (let j = 0; j <= rows; j++)
    for (let i = 0; i <= cols; i++) {
      const v = i + j * (cols + 1)
      const y = j * 8
      const edge = innerEdge(y)
      const outer = i > 90
      // Column 90 ends the inner panel, column 91 starts the outer one.
      const x = !separate ? i * 8 : outer ? edge + ((1024 - edge) * (i - 91)) / 38 : (edge * i) / 90
      bind(kind, x, y, skin, outer)
      // Retain the strongest four influences, normalize the joint blend.
      const a = 4 * v
      for (let b = 0; b < boneCount; b++) {
        if (!skin[b]) continue
        let k = a
        while (k < a + 4 && skin[b] < weights[k]) k++
        if (k === a + 4) continue
        for (let p = a + 3; p > k; p--) {
          bones[p] = bones[p - 1]
          weights[p] = weights[p - 1]
        }
        bones[k] = b
        weights[k] = skin[b]
      }
      let total = 0,
        z = 0
      for (let p = a; p < a + 4; p++) total += weights[p]
      for (let p = a; p < a + 4; p++) {
        weights[p] /= total
        z += depth[bones[p]] * weights[p]
      }
      positions[3 * v] = x
      positions[3 * v + 1] = y
      positions[3 * v + 2] = z
      if (i < cols && j < rows && (!separate || i !== 90)) {
        const next = v + cols + 1
        faces[cursor++] = v
        faces[cursor++] = next
        faces[cursor++] = v + 1
        faces[cursor++] = v + 1
        faces[cursor++] = next
        faces[cursor++] = next + 1
      }
    }
  const mesh = new BufferGeometry()
  mesh.setAttribute('position', new BufferAttribute(positions, 3))
  mesh.setAttribute('joints', new BufferAttribute(bones, 4))
  mesh.setAttribute('influence', new BufferAttribute(weights, 4))
  mesh.setIndex(new BufferAttribute(faces.subarray(0, cursor), 1))
  return mesh
}

// One offscreen stage services the shop, dressing room and lobby. The visible
// canvas also carries the actor's ink, face and effects, so switching costumes
// doesn't need another WebGL context.
let stage: WebGLRenderer | null | undefined
const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 2000)
function studio() {
  if (stage !== undefined) return stage
  const canvas = document.createElement('canvas')
  const context = canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true })
  if (!context) return (stage = null)
  stage = new WebGLRenderer({ canvas, context, alpha: true })
  return stage
}
// Leave room around the original silhouette for the hand and braid.
export const framing = 0.94
const vertexShader = `
attribute vec4 joints;
attribute vec4 influence;
uniform mat4 rig[${boneCount}];
varying vec2 coord;
void main() {
  coord=position.xy/vec2(1024.,1536.);
  vec4 point=vec4(0.);
  for(int j=0;j<4;j++) point+=influence[j]*(rig[int(joints[j])]*vec4(position,1.));
  point.xy=vec2(512.,1536.)+(point.xy-vec2(512.,1536.))*${framing};
  gl_Position=vec4(point.x/512.-1.,1.-point.y/768.,-point.z/1200.,1.);
}`
const fragmentShader = `
uniform sampler2D art;
varying vec2 coord;
void main() {
  vec4 pigment=texture2D(art,coord);
  #ifdef ORIGAMI
    float fringe=smoothstep(.30,.32,coord.y)*(1.-smoothstep(.455,.48,coord.y));
    pigment*=mix(1.,smoothstep(0.,.075,coord.x),max(fringe,smoothstep(.94,1.,coord.y)));
  #endif
  if(pigment.a<.02) discard;
  gl_FragColor=pigment;
}`
export function puppet(actor: Acting, image: HTMLImageElement) {
  const renderer = studio()
  let cpu: ReturnType<typeof software> | undefined
  const texture = new Texture(image)
  texture.flipY = false
  texture.premultiplyAlpha = true
  texture.needsUpdate = true
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader,
    side: DoubleSide,
    transparent: true,
    premultipliedAlpha: true,
    forceSinglePass: true,
    defines: actor.kind === 'origami' ? { ORIGAMI: 1 } : {},
    uniforms: { rig: { value: actor.bones }, art: { value: texture } },
  })
  const mesh = new Mesh(geometry(actor.kind), material)
  mesh.frustumCulled = false
  const stage = new Scene()
  stage.add(mesh)
  return {
    get minInterval() {
      return cpu ? 32 : 15
    },
    render(g: Brush) {
      if (!renderer || renderer.getContext().isContextLost()) {
        cpu ??= software(actor, image, mesh.geometry, framing)
        return cpu(g)
      }
      cpu = undefined
      const w = g.canvas.width
      if (renderer.domElement.width !== w) renderer.setSize(w, g.canvas.height, false)
      renderer.render(stage, camera)
      g.drawImage(renderer.domElement, 0, 0, 1024, 1536)
    },
    dispose() {
      mesh.geometry.dispose()
      texture.dispose()
      material.dispose()
    },
  }
}
