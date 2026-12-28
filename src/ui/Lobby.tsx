import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, EyeOff } from 'lucide-react'
import type { Session } from './session'
import { sound } from './sfx'
import { Home, Scene, type Controls } from './hub/Concourse'
import type { Tab, HubState } from './hub/Kit'
import type { Profile } from './hub/progress'
import type { Apply } from './hub/useProfile'
import { Gallery } from './hub/Gallery'
import { Missions } from './hub/Missions'
import { Career } from './hub/Career'
import { PoolPage } from './hub/Recruit'
import { StoryPage } from './hub/Story'
import { Barracks } from './hub/Barracks'
import type { Stage } from './hub/campaign'
import { Closet } from './hub/Closet'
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
interface LobbyProps extends Controls {
  landing: 'hall' | 'tasks' | 'story'
  play: (stage: Stage) => void
  tutorial: (part: number) => void
  replays: Session[]
  suspended: boolean
  profile: Profile
  saved: boolean
  apply: Apply
  show: (s: string) => void
  enabled: boolean
}
export function Lobby({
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
  const [clean, hide] = useState(false)
  const [model, preview] = useState<{ role: string; skin?: string }>()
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
  const go: HubState['go'] = (next, selected) => {
    if (tab === 'hall' && next !== 'hall') entrance.current = next
    preview(undefined)
    setTab(next)
    focus(selected)
    hide(false)
    sound('select', enabled)
  }
  const hub: HubState = {
    profile,
    apply,
    go,
    show,
    note,
    preview: (role, skin) => preview({ role, skin }),
    soundOn: enabled,
  }
  useLayoutEffect(() => {
    const root = surface.current
    if (!root || (tab === 'hall' && !entrance.current)) return
    const target = tab === 'hall' ? '[data-page="' + entrance.current + '"]' : '[data-page="hall"]'
    root.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
  }, [tab])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.veil') || suspended) return
      if (clean) hide(false)
      else if (tab !== 'hall') go('hall')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clean, suspended, tab, enabled])
  return (
    <section className={'terminal page-' + tab + (suspended ? ' rest' : '') + (clean ? ' art-mode' : '')}>
      <Scene board={controls.board} profile={profile} front={tab === 'hall'} />
      {clean ? (
        <button className="reveal-hud" onClick={() => hide(false)} aria-label="显示大厅界面">
          <EyeOff size={19} />
        </button>
      ) : (
        <div key={tab} className="hub-page" ref={surface}>
          {tab === 'hall' ? (
            <Home standby={at === 'standby'} hub={hub} controls={controls} hide={() => hide(true)} />
          ) : tab === 'story' ? (
            <StoryPage key={at} {...hub} start={at} tutorial={tutorial} play={play} />
          ) : tab === 'heroes' ? (
            <Barracks key={at} {...hub} start={at} initialBoard={controls.board} />
          ) : tab === 'tasks' ? (
            <Missions {...hub} />
          ) : tab === 'career' ? (
            <Career {...hub} replays={replays} />
          ) : tab === 'draw' ? (
            <PoolPage key={at} {...hub} start={at} />
          ) : (
            <Closet key={at} {...hub} start={at} />
          )}
        </div>
      )}
      {model && (
        <Gallery
          heroes={profile.heroes}
          start={model.role}
          tryOn={model.skin}
          close={() => preview(undefined)}
          go={go}
        />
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
