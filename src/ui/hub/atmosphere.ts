import { shoreY, type Light, type CityRoute } from './cityRoutes'
import { lightSources } from './skyEffects'

// Zenith, upper sky, lower sky, horizon, cloud shadow and sunlit edges.
const colors: Record<Light, number[]> = {
  dusk: [0x182e59, 0x5c7099, 0xe8a488, 0xffce87, 0x364868, 0xffb076],
  blue: [0x040c22, 0x102746, 0x2b4866, 0x766c70, 0x0b1b34, 0x6984a5],
  jade: [0x135582, 0x459ac2, 0x98d2e3, 0xfff4d5, 0x58768a, 0xf5ffff],
  rose: [0x222e58, 0x806e92, 0xe49585, 0xffcf95, 0x473e5a, 0xffae84],
  violet: [0x070e34, 0x382975, 0x903ea2, 0xff8d7e, 0x281944, 0xfb74ac],
  mist: [0x3c779c, 0x7caac4, 0x9ccad3, 0xffefbe, 0x527892, 0xffffff],
  noon: [0x1357a1, 0x4e9bda, 0xa4d6f2, 0xf6f0dd, 0x6687ab, 0xfffefc],
  gold: [0x21395e, 0x76688a, 0xf6955f, 0xffdf95, 0x4b495e, 0xffc68f],
  morning: [0x566e96, 0x9dbbd3, 0xf6d7c0, 0xffebc8, 0x626984, 0xffe2bc],
  midnight: [0x050d22, 0x162449, 0x384665, 0x966f69, 0x131c38, 0x7587a6],
}
const sat = (n: number) => Math.max(0, Math.min(1, n))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
// Local weather shifts the sky towards a cooler or warmer palette. The
// city's own sunrise and sunset colours remain visible through this tint.
function skyTone({ weather, day, light }: CityRoute) {
  switch (weather) {
    case 'rain':
      return day
        ? [0x354f6c, 0x698aa2, 0x97b1c2, 0xb3ced7, 0x1c3658, 0xacbfd0]
        : [0x040d1c, 0x112741, 0x24455e, 0x466177, 0x040e21, 0x466085]
    case 'mist':
      return day
        ? [0x588bab, 0xa2bfd0, 0xe8e1d2, 0xffefd2, 0x8195a2, 0xe1f0f5]
        : [0x152744, 0x475577, 0x7c8ba3, 0xb8c2cb, 0x152c46, 0x8ca7ba]
    case 'snow':
      return day
        ? [0x627f9e, 0xb3c9d9, 0xd5e6ef, 0xfff6f2, 0x7392ae, 0xf5fdff]
        : [0x182744, 0x405e80, 0x7596b5, 0xb2c6dc, 0x344566, 0xb6cfec]
    case 'squall':
      return day
        ? [0x0b3045, 0x296076, 0x5895a0, 0xafd5cf, 0x062439, 0x8abfc7]
        : [0x041823, 0x0a2c35, 0x16525d, 0x448a91, 0x011b2c, 0x409797]
    case 'storm':
      return day
        ? [0x263449, 0x4d6071, 0x8a939f, 0xe1c5a9, 0x172237, 0xbfc5cf]
        : [0x050918, 0x0c1a33, 0x313956, 0x817273, 0x060b1b, 0x7982ad]
    case 'cirrus':
      return day
        ? [0x215794, 0x5e9fd4, 0xb2d9ed, 0xfff0c6, 0x47869d, 0xf6fffd]
        : [0x030f30, 0x10375a, 0x336a89, 0x7cbbcf, 0x103752, 0x91c7e2]
    case 'galaxy':
      return day
        ? [0x113e79, 0x4187d3, 0x96c7f3, 0xfffbdc, 0x50a2f1, 0xf2faff]
        : [0x02071a, 0x0b1b37, 0x243454, 0x936e70, 0x101535, 0x6559b9]
    case 'stratus':
      return day
        ? [0x225780, 0x72aac1, 0xd9e9e5, 0xfff2ce, 0x527694, 0xfffdf1]
        : [0x061426, 0x18394f, 0x577789, 0x9a9281, 0x0e253b, 0x98afbe]
    case 'aurora':
      return day
        ? [0x1c5078, 0x6397b3, 0xc0dce5, 0xf9efd9, 0x4b708a, 0xeaf7ff]
        : [0x030d20, 0x0b2437, 0x164151, 0x797f82, 0x142637, 0x86b5b9]
    case 'rays':
      return day
        ? [0x1c4e7e, 0x6996b9, 0xc6d7df, 0xfbecce, 0x314662, 0xffefd2]
        : [0x08142a, 0x172b46, 0x3d4d65, 0x8e7d6c, 0x11162d, 0x7792ac]
    default:
      return colors[light]
  }
}

type Brush = CanvasRenderingContext2D
type Random = () => number
const hermite = (x: number) => x * x * (3 - 2 * x)
const smooth = (x: number) => hermite(sat(x))
const bell = (x: number) => 1 / (1 + x * x)

// A shower catches the sun on the opposite side of the observer.
function rainbow(scene: Brush, route: CityRoute) {
  const night = route.period === 'night'
  const layer = document.createElement('canvas')
  layer.width = scene.canvas.width
  layer.height = Math.round((layer.width * shoreY) / 480)
  const c = layer.getContext('2d')!
  c.scale(layer.width / 480, layer.height / shoreY)
  const [x, y] = [191 + (route.seed % 5) * 5, 177]
  const r = route.period === 'day' ? 132 : 148
  const g = c.createRadialGradient(x, y, 0, x, y, r + 20)
  const stop = (offset: number, color: string) => g.addColorStop((r + offset) / (r + 20), color)
  stop(-65, '#fff6dd00')
  stop(-10, '#fff6dd18')
  stop(-6, '#c8b9ff38')
  stop(-3, '#9ad1ff67')
  stop(-1, '#a2ebc669')
  stop(1, '#ffef9872')
  stop(3, '#ffac8468')
  stop(6, '#ff856309')
  stop(16, '#a4c1e000')
  c.save()
  c.globalAlpha = night ? 0.36 : 1
  c.fillStyle = g
  c.fillRect(0, 0, 480, shoreY)
  // Only the part of the primary bow inside the rain curtain is visible.
  c.globalCompositeOperation = 'destination-in'
  const mask = c.createLinearGradient(x - r, y - 0.7 * r, x + 0.45 * r, y)
  mask.addColorStop(0, '#ffffffd2')
  mask.addColorStop(0.32, '#fffffffa')
  mask.addColorStop(0.76, '#ffffff68')
  mask.addColorStop(1, '#ffffff21')
  c.fillStyle = mask
  c.fillRect(0, 0, 480, shoreY)
  c.restore()
  scene.drawImage(layer, 0, 0, 480, shoreY)
}

function field(random: Random) {
  const grid = Float32Array.from({ length: 256 * 256 }, random)
  function noise(x: number, y: number) {
    const a = Math.floor(x),
      b = Math.floor(y)
    const u = hermite(x - a),
      v = hermite(y - b)
    const left = a & 255,
      right = (a + 1) & 255,
      top = (b & 255) * 256,
      below = ((b + 1) & 255) * 256
    return lerp(
      lerp(grid[top + left], grid[top + right], u),
      lerp(grid[below + left], grid[below + right], u),
      v,
    )
  }
  // Rotate between octaves to avoid a visible grid in the broken cloud edges.
  function fbm(x: number, y: number) {
    return (
      noise(x, y) * 0.46 +
      noise(1.8 * x + 1.3 * y, 1.8 * y - 1.3 * x) * 0.26 +
      noise(4.65 * x - 1.3 * y, 4.65 * y + 1.3 * x) * 0.15 +
      noise(x * 9.7, y * 10.4) * 0.085 +
      noise(19 * x + 8 * y, 19 * y - 8 * x) * 0.045
    )
  }
  return { noise, fbm }
}

// Save a small transmission map, rather than reading back the visible
// canvas each time the sun or moon moves under a different cloud.
const cloudMask = new WeakMap<CityRoute, Uint8Array>()
export function skyTransmission(route: CityRoute, x: number, y: number) {
  const mask = cloudMask.get(route)
  if (!mask) return 1
  const left = Math.floor(x),
    top = Math.floor(y)
  const sample = (u: number, v: number) => mask[v * 240 + u] ?? 0
  const row = (v: number) => lerp(sample(left, v), sample(left + 1, v), x - left)
  return 1 - lerp(row(top), row(top + 1), y - top) / 255
}

export function atmosphere(c: Brush, route: CityRoute, random: Random) {
  const { period, weather, light, seed } = route
  const [sx, sy] = route.sun ?? [90, 45]
  const night = period === 'night'
  const low = period === 'dawn' || period === 'dusk'
  const dark = weather === 'storm' || weather === 'squall'
  const overcast = dark || weather === 'rain' || weather === 'snow'
  const tone = skyTone(route)
  const mix = low ? (overcast ? 0.61 : weather === 'aurora' ? 0.39 : 0.15) : 0.87
  const palette = colors[light].map((color, i) =>
    [16, 8, 0].map((shift) => lerp((color >> shift) & 255, (tone[i] >> shift) & 255, mix)),
  )
  const sky = c.createLinearGradient(0, 0, 0, shoreY)
  for (let i = 0; i < 4; i++) sky.addColorStop(i / 3, 'rgb(' + palette[i].join(',') + ')')
  c.fillStyle = sky
  c.fillRect(0, 0, 480, shoreY + 1)
  // Keep the cloud field fixed even when starlight consumes random samples.
  const { noise, fbm } = field(random)
  lightSources(c, route, random)
  if (weather === 'rainbow') rainbow(c, route)

  // A separate translucent layer allows clouds to partially obscure the disk
  // and refracted light. It is rasterised only on a scene or period change.
  const windShift = {
    clear: 0,
    rain: 9,
    mist: 3,
    snow: 7,
    storm: 2,
    rainbow: 4,
    rays: 11,
    cirrus: 0,
    mackerel: 3,
    squall: 13,
    stratus: 6,
    galaxy: 0,
    aurora: 5,
  }[weather ?? 'clear']
  const layer = document.createElement('canvas')
  const small = c.canvas.width < 600
  const w = (layer.width = small ? 356 : 936)
  const h = (layer.height = small ? 114 : 294)
  const b = layer.getContext('2d')!
  const pixels = b.createImageData(w, h)
  const flow = seed % 2 ? 1 : -1
  const tint = night ? [185, 209, 229] : low ? [255, 208, 135] : [255, 242, 204]
  for (let j = 0; j < h; j++) {
    const z = j / h,
      y = z * shoreY
    const depth = (3.7 * z) / (1.28 - z)
    const dy = y - sy
    const lightHeight = bell(dy / 58)
    const fade = 1 - smooth((z - 0.64) / 0.37)
    for (let i = 0; i < w; i++) {
      const x = (i * 480) / w
      const u = (x - 138) * (0.012 + 0.016 * z * z) + seed * 11 + windShift
      const v = depth + 0.67 * noise(u * 0.76, depth * 0.61)
      const dx = x - sx
      const facing = bell(dx / 83) * lightHeight
      let mass = fbm(u, v)
      let cover = 0
      let lit = 0
      let shine = 0
      if (overcast) {
        // Layered stratus. A rain curtain hangs below the low shelf, with
        // wind shear in the shower but very little in steady drizzle.
        const stripe = fbm(u * 2.6 + (weather === 'squall' ? y * 0.024 * flow : 0), v * 0.32)
        const shelf = smooth((mass + 0.23 - z) * 3.2)
        cover = weather === 'snow' ? 0.68 : 0.56 + 0.34 * shelf
        lit = (dark ? 0.11 : 0.25) + 0.51 * z + 0.65 * (0.5 - mass) + 0.32 * (stripe - 0.5)
        if (weather === 'snow') lit += 0.27
        if (weather === 'storm') lit += 0.27 * facing
      } else if (weather === 'stratus') {
        // Thick, flat-bottomed cloud shelves compress towards the ridgeline.
        const shelf = v * 2.95 + 0.64 * mass + 0.08 * flow * u
        const veil = fbm(u * 0.58, shelf)
        const fringe = noise(u * 2.8, shelf * 2.9)
        cover = 0.77 * smooth((veil + 0.16 * fringe - 0.46) * 3.8)
        lit = (night ? 0.29 : low ? 0.55 : 0.78) + 0.29 * facing + 0.73 * (0.58 - veil)
      } else if (weather === 'cirrus') {
        // Wind bends the whole veil before stretching the fine fibres along
        // it. Gaps in the parent cloud break up the tips of the filaments.
        const wind = (x - 128) * flow
        const curl = y + wind * 0.19 - wind * wind * 0.00069 + 15 * (mass - 0.5) + 6 * noise(u * 2, v * 1.7)
        const band = fbm(u * 0.85, curl * 0.082)
        const wisps = fbm(u * 1.75 + seed, curl * 0.32 + band * 2.3)
        const body = smooth((band + mass * 0.35 - 0.54) * 3.85)
        cover = body * (0.14 + 0.66 * smooth((wisps - 0.28) * 2.1))
        lit = night ? 0.31 + facing * 0.49 : low ? 0.49 + band * 0.5 : 0.94
      } else if (weather === 'mackerel') {
        // Wind ripples in altocumulus: irregular, tilted banks separated
        // by clear patches. Detail contracts towards the horizon.
        const row = v * 4.3 + 1.58 * mass + u * 1.08 * flow
        const tuft = fbm(u * 7.4 + mass * 1.5, row * 1.62)
        const swell = noise(u * 2.4, row)
        const bank = smooth((mass - 0.26) * 3.6)
        const edge = tuft * 0.82 + swell * 0.18
        cover = bank * smooth((edge - 0.414) * 6.4) * 0.92
        lit = (night ? 0.43 : low ? 0.7 : 0.94) - 0.83 * (tuft - 0.5) + 0.13 * facing
      } else if (weather === 'mist') {
        cover = 0.3 + mass * 0.26
        lit = 0.4 + z * 0.49 + 0.13 * facing
      } else if (weather === 'galaxy' && night) {
        // Very low contrast against city skyglow. Dark dust breaks up the band.
        const offset = (x - 65 - y * 1.36 + 39 * (mass - 0.5)) / 32
        const dust = fbm(u * 5, v * 4)
        cover = bell(offset) * sat((0.5 * mass + 0.39 * dust - 0.2) * 2.12) * (1 - z)
        lit = 0.82
      } else {
        const rays = weather === 'rays'
        const threshold = rays ? 0.31 : weather === 'rainbow' ? 0.43 : 0.51
        if (rays) {
          mass += 0.17 * smooth((sy - y + 15) / 36)
          // A soft opening in the cloud bank projects diffuse light down
          // through the haze. There is no solid wedge or visible apex.
          const spread = dx / (Math.abs(dy) + 11)
          const slit =
            bell((spread - 0.57 * flow) / 0.21) +
            0.69 * bell((spread + 0.18 * flow) / 0.11) +
            0.41 * bell((spread - 1.09 * flow) / 0.15)
          const reach = low ? -dy : dy
          shine =
            slit *
            smooth((reach + 7) / 22) *
            (1 - smooth((reach - 38) / 83)) *
            (night ? 0.16 : low ? 0.47 : 0.69)
          mass -= shine * 0.29
        }
        const amount =
          weather === 'galaxy'
            ? 0.16
            : weather === 'aurora'
              ? 0.32
              : weather === 'clear'
                ? 0.62
                : weather === 'rainbow'
                  ? 0.62
                  : 0.83
        cover = smooth((mass - threshold) * 3.7) * amount
        lit = (night ? 0.16 : low ? 0.4 : 0.74) + (0.61 - mass) * 1.1 + 0.2 * facing
      }
      const cloudAlpha = cover * fade
      const beam = (1 - cloudAlpha * 0.78) * shine
      const opacity = cloudAlpha + beam
      if (opacity < 0.004) continue
      const p = (j * w + i) * 4
      const grain = random() * 4 - 2
      for (let k = 0; k < 3; k++) {
        const value = lerp(palette[4][k], palette[5][k], sat(lit))
        pixels.data[p + k] = lerp(value, tint[k], beam / opacity) + grain
      }
      pixels.data[p + 3] = opacity * 255
    }
  }
  if (route.hideDisk) {
    const mask = new Uint8Array(240 * 110)
    for (let y = 0; y < 110; y++) {
      const row = Math.floor((y * h) / shoreY) * w
      for (let x = 0; x < 240; x++) mask[y * 240 + x] = pixels.data[(row + Math.floor((x * w) / 480)) * 4 + 3]
    }
    cloudMask.set(route, mask)
  }
  b.putImageData(pixels, 0, 0)
  c.drawImage(layer, 0, 0, 480, shoreY)
}
