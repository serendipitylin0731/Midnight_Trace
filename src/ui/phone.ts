// A separate viewport keeps CSS queries, SVG hit tests, pointer coordinates
// and WebGL projections in one landscape coordinate system. Only the outer
// shell rotates. The game inside it stays mounted throughout a device turn.
export function openLandscape(root: HTMLElement) {
  if (window.nightline || window.self !== window.top) return false
  const touch = navigator.maxTouchPoints > 0 || matchMedia('(pointer:coarse)').matches
  if (
    !touch ||
    Math.min(screen.width, screen.height, Math.max(1, innerWidth), Math.max(1, innerHeight)) > 600
  )
    return false
  document.documentElement.classList.add('mobile-host')
  const frame = document.createElement('iframe')
  frame.title = '零时暗线 · 横屏游戏'
  frame.id = 'phone-game'
  frame.allow = 'fullscreen'
  frame.allowFullscreen = true
  // A distinct URL prevents a browser from treating this as a recursive load.
  const url = new URL(location.href)
  url.searchParams.set('metro-screen', 'landscape')
  frame.src = url.href
  root.append(frame)
  let scheduled = 0
  const fit = () => {
    scheduled = 0
    const width = root.clientWidth,
      height = root.clientHeight
    const portrait = height > width
    const w = Math.max(width, height),
      h = Math.min(width, height)
    if (!h) return
    const scale = Math.min(1, w / 816, h / 390)
    frame.style.width = Math.ceil(w / scale) + 'px'
    frame.style.height = Math.ceil(h / scale) + 'px'
    frame.style.transform = portrait
      ? 'translateX(' + width + 'px) rotate(90deg) scale(' + scale + ')'
      : 'scale(' + scale + ')'
    root.dataset.layout = portrait ? 'rotated' : 'wide'
  }
  const queue = () => {
    if (!scheduled) scheduled = requestAnimationFrame(fit)
  }
  fit()
  new ResizeObserver(queue).observe(root)
  window.addEventListener('resize', queue)
  window.addEventListener('pageshow', queue)
  return true
}
export const phoneViewport =
  typeof window !== 'undefined' &&
  window.parent !== window &&
  new URL(location.href).searchParams.get('metro-screen') === 'landscape'
if (phoneViewport) document.documentElement.classList.add('phone-play')
