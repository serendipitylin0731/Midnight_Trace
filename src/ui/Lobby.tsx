import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Check, EyeOff, UserRound, UserRoundMinus } from 'lucide-react'
import type { Session } from './session'
import { sound } from './sfx'
import { Home, Scene, type Controls } from './hub/Concourse'
import type { Tab, HubState } from './hub/Kit'
import type { Profile } from './hub/progress'
import type { Apply } from './hub/useProfile'
import { Attendance } from './hub/Attendance'
import { Backpack } from './hub/Backpack'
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
  show: (s: string) => void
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
  const [clean, hide] = useState(false)
  const [scenery, cityOnly] = useState(false)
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
    show,
    note,
    soundOn: enabled,
  }
  useLayoutEffect(() => {
    const root = surface.current
    if (!root || (tab === 'hall' && !entrance.current)) return
    const target = tab === 'hall' ? '[data-page="' + entrance.current + '"]' : '[data-back]'
    root.querySelector<HTMLButtonElement>(target)?.focus({ preventScroll: true })
  }, [tab])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.veil') || suspended) return
      if (clean) hide(false)
      else if (tab === 'skins') go('heroes', at?.split('@')[0])
      else if (tab === 'closet' && entrance.current === 'career') go('career')
      else if (tab !== 'hall') go('hall')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clean, suspended, tab, enabled, at])
  return (
    <section
      hidden={hidden}
      className={
        'terminal page-' +
        tab +
        (suspended ? ' rest' : '') +
        (clean ? ' art-mode' : '') +
        (clean && scenery ? ' scenery-only' : '')
      }
    >
      <Scene paused={suspended || hidden} board={controls.board} profile={profile} front={tab === 'hall'} />
      {clean ? (
        <>
          <button className="reveal-hud" onClick={() => hide(false)} aria-label="显示大厅界面">
            <EyeOff size={19} />
          </button>
          <button
            className="city-alone"
            onClick={() => cityOnly(!scenery)}
            aria-pressed={scenery}
            title={scenery ? '显示特员' : '仅看城市'}
            aria-label={scenery ? '显示特员' : '仅看城市'}
          >
            {scenery ? <UserRound size={20} /> : <UserRoundMinus size={20} />}
          </button>
        </>
      ) : (
        <div key={tab} className="hub-page" ref={surface}>
          {tab === 'hall' ? (
            <Home
              standby={at === 'standby'}
              hub={hub}
              controls={controls}
              hide={() => {
                cityOnly(false)
                hide(true)
              }}
            />
          ) : tab === 'story' ? (
            <StoryPage key={at} {...hub} start={at} tutorial={tutorial} play={play} />
          ) : tab === 'heroes' ? (
            <Barracks key={at} {...hub} start={at} />
          ) : tab === 'calendar' ? (
            <Attendance key={profile.day.key} {...hub} board={controls.board} />
          ) : tab === 'bag' ? (
            <Backpack {...hub} />
          ) : tab === 'skins' ? (
            <Skins {...hub} start={at} />
          ) : tab === 'tasks' ? (
            <Missions {...hub} />
          ) : tab === 'career' ? (
            <Career {...hub} replays={replays} />
          ) : tab === 'draw' ? (
            <PoolPage key={at} {...hub} start={at} />
          ) : (
            <Closet key={at} {...hub} start={at} fromCareer={entrance.current === 'career'} />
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
