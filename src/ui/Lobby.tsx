import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, EyeOff, Play, UserRound, UserRoundMinus } from 'lucide-react'
import { performances, releases } from './skinSeries'
import type { Session } from './session'
import { sound } from './sfx'
import { loadPage } from './transit'
import { Standby, type PreviewLook } from './hub/Standby'
import { Home, Scene, type Controls } from './hub/Concourse'
import type { Tab, HubState } from './hub/Kit'
import type { Profile } from './hub/progress'
import type { Apply } from './hub/useProfile'
import { Attendance } from './hub/Attendance'
import { Backpack } from './hub/Backpack'
import { Shop } from './hub/Shop'
import { Missions } from './hub/Missions'
import { Career } from './hub/Career'
import { PoolPage } from './hub/Recruit'
import { StoryPage } from './hub/Story'
import { Barracks } from './hub/Barracks'
import type { Stage } from './hub/campaign'
import { Closet, Skins } from './hub/Closet'
import './lobby.css'
import './hub/pages.css'
import './hub/draw.css'
import './hub/mobile.css'
import './hub/barracks.css'
import './hub/expansion.css'
import './hub/recruit.css'
import './hub/story.css'
import './hub/dossier.css'

import './hub/concourse.css'
import './hub/roster.css'
import './hub/inventory.css'
import './hub/platform.css'
import './hub/station.css'
import './hub/nightfall.css'
import './hub/gates.css'
import './hub/shop.css'
interface LobbyProps extends Controls {
  hidden: boolean
  landing: 'hall' | 'tasks' | 'story'
  play: (stage: Stage, role: string, skill: string) => void
  tutorial: (part: number) => void
  replays: Session[]
  suspended: boolean
  profile: Profile
  saved: boolean
  apply: Apply
  show: (s: string, origin: Tab) => void
  enabled: boolean
}
export function Lobby({
  hidden,
  landing,
  show,
  replays,
  suspended,
  saved,
  enabled,
  profile,
  apply,
  play,
  tutorial,
  ...controls
}: LobbyProps) {
  const [tab, setTab] = useState<Tab>(landing)
  const [at, focus] = useState<string>()
  const [preview, setPreview] = useState<PreviewLook>()
  const returnTo = useRef<HTMLElement | null>(null)
  const [clean, hide] = useState(false)
  const [scenery, cityOnly] = useState(false)
  const [cue, perform] = useState(0)
  const scene = clean && !scenery && releases[profile.items.lobbyLook]?.performance
  const surface = useRef<HTMLDivElement>(null)
  const entrance = useRef<Tab | undefined>(undefined)
  const [toast, tell] = useState('')
  const timer = useRef(0)
  const note = useCallback((msg: string) => {
    tell(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => tell(''), 2500)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const closePreview = () => {
    loadPage(tab, () => setPreview(undefined))
    sound('select', enabled)
  }
  const go: HubState['go'] = (next, selected) => {
    const target =
      next === 'hall' && selected === 'standby' ? 'standby' : next === 'heroes' && selected ? 'dossier' : next
    loadPage(target, () => switchTab(next, selected))
  }
  const switchTab: HubState['go'] = (next, selected) => {
    if (next === 'hall' && selected === 'standby') {
      returnTo.current = document.activeElement as HTMLElement
      setPreview({ id: profile.items.showcase, variant: profile.items.lobbyLook })
      tell('')
      sound('select', enabled)
      return
    }
    setPreview(undefined)
    returnTo.current = null
    if (tab === 'hall' && next !== 'hall') entrance.current = next
    clearTimeout(timer.current)
    tell('')
    setTab(next)
    focus(selected)
    hide(false)
    sound('select', enabled)
  }
  const hub: HubState = {
    profile,
    apply,
    go,
    show: (name) => show(name, tab),
    note,
    soundOn: enabled,
  }
  useLayoutEffect(() => {
    const root = surface.current
    if (preview) {
      root?.parentElement?.querySelector<HTMLButtonElement>('.standby-back')?.focus({ preventScroll: true })
      return
    }
    if (returnTo.current?.isConnected) {
      returnTo.current.focus({ preventScroll: true })
      returnTo.current = null
      return
    }
    if (!root || (tab === 'hall' && !entrance.current)) return
    const target = tab === 'hall' ? '[data-page="' + entrance.current + '"]' : '[data-back]'
    root.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
  }, [tab, !!preview])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.veil') || suspended) return
      if (preview) closePreview()
      else if (clean) hide(false)
      else if (tab === 'shop' && entrance.current === 'bag') go('bag')
      else if (tab === 'skins') go('heroes', at?.split('@')[0])
      else if (tab === 'closet' && entrance.current === 'career') go('career')
      else if (tab !== 'hall') go('hall')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clean, suspended, tab, enabled, at, !!preview])
  return (
    <section
      hidden={hidden}
      className={
        'terminal page-' +
        (preview ? 'hall standby-preview' : tab) +
        (suspended ? ' rest' : '') +
        (clean ? ' art-mode' : '') +
        (clean && scenery ? ' scenery-only' : '')
      }
    >
      <Scene
        paused={suspended || hidden}
        actorHidden={clean && scenery}
        cue={scene ? cue : 0}
        board={controls.board}
        profile={profile}
        front={tab === 'hall' || !!preview}
        preview={preview}
      />
      {preview && (
        <div className="hub-page">
          <Standby hub={hub} preview={preview} setPreview={setPreview} close={closePreview} />
        </div>
      )}
      {clean ? (
        <>
          <button className="reveal-hud" onClick={() => hide(false)} aria-label="显示大厅界面">
            <EyeOff size={19} />
          </button>
          <button
            className="city-alone"
            onClick={() => {
              perform(0)
              cityOnly(!scenery)
            }}
            aria-pressed={scenery}
            title={scenery ? '显示特员' : '仅看城市'}
            aria-label={scenery ? '显示特员' : '仅看城市'}
          >
            {scenery ? <UserRound size={20} /> : <UserRoundMinus size={20} />}
          </button>
          {scene && (
            <button
              className="performance-replay"
              onClick={() => perform((previous) => previous + 1)}
              title={performances[scene]}
              aria-label={performances[scene]}
            >
              <Play size={18} fill="currentColor" />
            </button>
          )}
        </>
      ) : (
        <div key={tab} className="hub-page" ref={surface} style={preview ? { display: 'none' } : undefined}>
          {tab === 'hall' ? (
            <Home
              hub={hub}
              controls={controls}
              hide={() => {
                perform(0)
                cityOnly(false)
                hide(true)
              }}
            />
          ) : tab === 'story' ? (
            <StoryPage key={at} {...hub} start={at} tutorial={tutorial} play={play} />
          ) : tab === 'heroes' ? (
            <Barracks key={at} {...hub} board={controls.board} start={at} />
          ) : tab === 'calendar' ? (
            <Attendance key={profile.day.key} {...hub} board={controls.board} />
          ) : tab === 'shop' ? (
            <Shop
              board={controls.board}
              paused={suspended || hidden}
              hub={hub}
              start={at}
              back={entrance.current === 'bag' ? 'bag' : 'hall'}
            />
          ) : tab === 'bag' ? (
            <Backpack {...hub} start={at} />
          ) : tab === 'skins' ? (
            <Skins {...hub} start={at} />
          ) : tab === 'tasks' ? (
            <Missions {...hub} start={at} />
          ) : tab === 'career' ? (
            <Career board={controls.board} {...hub} replays={replays} />
          ) : tab === 'draw' ? (
            <PoolPage key={at} {...hub} start={at} />
          ) : (
            <Closet
              board={controls.board}
              key={at}
              {...hub}
              start={at}
              fromCareer={entrance.current === 'career'}
            />
          )}
        </div>
      )}
      {!saved && (
        <div role="alert" className="hub-save-alert">
          本机存储不可用，关闭页面可能丢失进度
        </div>
      )}
      {toast && (
        <div key={toast} role="status" className="hub-toast">
          <Check size={18} />
          {toast}
        </div>
      )}
    </section>
  )
}
