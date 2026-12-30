import { asset } from './assets'
import { drawScene, sceneFrame } from './loadingScenes'

const key = 'midnight:loading-scenes'
let seen: unknown
try {
  seen = JSON.parse(localStorage.getItem(key) || '[]')
} catch {
  // Session-only shuffle if storage is unavailable.
}

function prepare(priority: 'high' | 'low', unavailable?: string) {
  const random = crypto.getRandomValues(new Uint32Array(1))[0] / 2 ** 32
  const { scene, history } = drawScene(seen, random, unavailable)
  const image = new Image()
  image.alt = ''
  image.draggable = false
  image.fetchPriority = priority
  // Decode offscreen, then make committing the first visible frame atomic.
  image.decoding = 'sync'
  image.src = asset('loading/' + scene[0] + '.webp')
  const ready = image.decode().then(
    () => true,
    () => false,
  )
  return { image, ready, scene, history }
}

let queued: ReturnType<typeof prepare> | undefined

export function preloadArt() {
  queued ??= prepare('low')
}

let resize: ResizeObserver | undefined

export function hideArt(panel: HTMLElement) {
  resize?.disconnect()
  resize = undefined
  panel.querySelector('.loading-art')!.replaceChildren()
  preloadArt()
}

export async function showArt(panel: HTMLElement) {
  let artwork = queued ?? prepare('high')
  queued = undefined
  const slot = panel.querySelector<HTMLElement>('.loading-art')!
  const credit = panel.querySelector<HTMLElement>('.loading-credit')!
  credit.hidden = true
  delete panel.dataset.scene
  slot.replaceChildren()
  // A failed illustration gets one alternate, never an unbounded retry.
  // The fade and minimum viewing time begin only AFTER a successful decode.
  const decode = async (ms: number) => {
    let timer = 0
    const ready = await Promise.race([
      artwork.ready,
      new Promise<boolean>((resolve) => {
        timer = window.setTimeout(() => resolve(false), ms)
      }),
    ])
    clearTimeout(timer)
    return ready
  }
  if (!(await decode(panel.dataset.route === 'boot' ? 2200 : 850))) {
    artwork = prepare('high', artwork.scene[0])
    if (!(await decode(850))) return
  }
  const { image, scene, history } = artwork
  const [id, caption, cast, bounds] = scene
  const fit = () => {
    const { clientWidth, clientHeight } = panel
    if (!clientWidth || !clientHeight) return
    const { width, height, x, y } = sceneFrame(
      bounds,
      clientWidth / clientHeight,
      image.naturalWidth / image.naturalHeight,
    )
    image.style.objectPosition = x + '% ' + y + '%'
    image.style.width = width * 100 + '%'
    image.style.height = height * 100 + '%'
    // A second view of the SAME bitmap, only on exceptionally wide or
    // narrow screens. Soften the seam rather than tiling a face twice.
    const fill = width < 1 ? 'sides' : height < 1 ? 'ends' : ''
    slot.dataset.extend = fill
    if (fill && slot.children.length < 2) {
      const bleed = image.cloneNode() as HTMLImageElement
      bleed.className = 'loading-edge'
      bleed.removeAttribute('style')
      slot.prepend(bleed)
    } else if (!fill && slot.children.length > 1) slot.firstElementChild?.remove()
  }
  panel.dataset.scene = id
  credit.querySelector('strong')!.textContent = caption
  credit.querySelector('span')!.textContent = cast
  credit.hidden = false
  slot.replaceChildren(image)
  fit()
  resize = new ResizeObserver(fit)
  resize.observe(panel)
  seen = history
  try {
    localStorage.setItem(key, JSON.stringify(seen))
  } catch {
    // The in-memory history remains valid.
  }
}
