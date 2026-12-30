import { useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Maximize, Minimize, MonitorUp } from 'lucide-react'
import { phoneViewport } from './phone'
import { asset } from './assets'
import './desktop.css'

const minimum = '(min-width: 800px) and (min-height: 450px) and (min-aspect-ratio: 6/5)'
const desktopSize = typeof window === 'undefined' ? null : window.matchMedia(minimum)
function subscribe(update: () => void) {
  desktopSize?.addEventListener('change', update)
  return () => desktopSize?.removeEventListener('change', update)
}
const tooSmall = () => !phoneViewport && desktopSize?.matches === false
export function useSmallDesktop() {
  return useSyncExternalStore(subscribe, tooSmall)
}
function watchFullscreen(react: () => void) {
  document.addEventListener('fullscreenchange', react)
  return () => document.removeEventListener('fullscreenchange', react)
}
export function Fullscreen({ variant }: { variant: 'settings' | 'match' | 'cover' }) {
  const desktop = window.nightline
  const [native, setNative] = useState(false)
  useLayoutEffect(() => desktop?.watchFullscreen(setNative), [desktop])
  const web = useSyncExternalStore(watchFullscreen, () => !!document.fullscreenElement)
  const active = desktop ? native : web
  const [failure, tell] = useState(false)
  const notice = useRef(0)
  useLayoutEffect(() => () => clearTimeout(notice.current), [])
  if (phoneViewport || (!desktop && !document.fullscreenEnabled && !active)) return null
  const label = active ? '退出全屏' : '进入全屏'
  async function toggle() {
    tell(false)
    try {
      if (desktop) await desktop.toggle()
      else if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' })
    } catch {
      tell(true)
      clearTimeout(notice.current)
      notice.current = window.setTimeout(() => tell(false), 3600)
    }
  }
  return (
    <>
      <button
        type="button"
        className={'fullscreen-action ' + (variant === 'match' ? 'icon-btn' : 'signal-btn')}
        onClick={toggle}
        aria-label={label}
        title={desktop ? label + ' · F11 / Alt + Enter' : label}
      >
        {active ? <Minimize size={19} /> : <Maximize size={19} />}
        {variant !== 'match' && label}
      </button>
      {failure &&
        createPortal(
          <div className="fullscreen-message" role="status">
            {desktop ? '切换全屏未成功，请按 F11 重试。' : '浏览器未允许切换全屏，请用浏览器的全屏命令。'}
          </div>,
          document.body,
        )}
    </>
  )
}

// Keep the mounted match, camera, drafts and overlay stack intact. A resize
// never starts a new session and never advances the turn clock or bots.
export function SizeCover() {
  const cover = useRef<HTMLElement>(null)
  useLayoutEffect(() => {
    const root = document.getElementById('root')!
    const last = document.activeElement as HTMLElement | null
    root.inert = true
    ;(cover.current?.querySelector('button') ?? cover.current)?.focus({ preventScroll: true })
    const isolate = (e: KeyboardEvent) => {
      if (!e.ctrlKey && !e.metaKey && !e.altKey) e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', isolate, true)
    return () => {
      root.inert = false
      window.removeEventListener('keydown', isolate, true)
      if (last?.isConnected) last.focus({ preventScroll: true })
    }
  }, [])
  return createPortal(
    <section
      className="viewport-cover"
      ref={cover}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="请放大游戏窗口"
    >
      <img className="cover-city" src={asset('concourse.webp')} alt="" />
      <div>
        <img src={asset('mark.svg')} width={68} height={68} alt="零时暗线" />
        <h1>请放大游戏窗口</h1>
        <p>将窗口拉宽或切换全屏，即可继续。</p>
        <small>
          <MonitorUp size={15} />
          横向窗口 · 至少 800 × 450
        </small>
        <Fullscreen variant="cover" />
      </div>
    </section>,
    document.body,
  )
}
