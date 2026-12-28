import { useCallback, useEffect, useRef, useState } from 'react'
import {
  ArrowUpRight,
  Box,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsRight,
  CircleHelp,
  ClipboardList,
  Eye,
  EyeOff,
  Gift,
  History,
  House,
  Layers3,
  MapPin,
  Play,
  Settings,
  Shirt,
  TrainFront,
  Users,
  Route,
} from 'lucide-react'
import { boards, cityBoard, modes } from '../maps/catalog'
import { roles, organizations } from '../game/roles'
import { settingsFor, type Session } from './session'
import { asset } from './assets'
import { MiniMap } from './Setup'
import { sound } from './sfx'
import { byId, collection, toStar } from './hub/collection'
import { Coin, Identity, tint, type Tab, type HubState } from './hub/Kit'
import { quests, ready, unclaimed, type Profile } from './hub/progress'
import type { Apply } from './hub/useProfile'
import { Gallery } from './hub/Gallery'
import { Missions } from './hub/Missions'
import { Career } from './hub/Career'
import { PoolPage } from './hub/Recruit'
import { StoryPage } from './hub/Story'
import { Barracks } from './hub/Barracks'
import { cityScene } from './hub/cities'
import { heroIds, readyUpgrade } from './hub/heroes'
import { PassIcon } from './hub/Resources'
import { tutorialParts, type Stage } from './hub/campaign'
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

type Controls = {
  board: string
  chooseCity: (id: string) => void
  active?: { city: string; round: number; ended: boolean }
  resume: () => void
}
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
const pages = [
  ['hall', '大厅', House],
  ['story', '主线', Route],
  ['heroes', '英雄', Users],
  ['tasks', '任务', ClipboardList],
  ['career', '生涯', Award],
  ['draw', '抽卡', Layers3],
  ['closet', '收藏', BriefcaseBusiness],
] as const
const shortcuts = [
  ['passport', '城市护照', BookOpen],
  ['archive', '本机存档', History],
  ['guide', '玩法指南', CircleHelp],
] as const
function Scene({ profile, front, board }: { profile: Profile; front: boolean; board: string }) {
  const city = cityScene(board)
  const scene = byId[profile.items.equipped.scene]
  const hero = byId[profile.items.equipped.star]
  return (
    <div className={'concourse ' + scene.id + (front ? '' : ' quiet')} aria-hidden="true">
      <img
        className="terminal-art city-art"
        src={asset(city.file)}
        key={city.file}
        data-city={board}
        alt=""
        fetchPriority="high"
        draggable="false"
      />
      {scene.id !== 'concourse' && front && (
        <img
          className="terminal-art theme-front"
          src={asset(scene.file!)}
          key={scene.id}
          alt=""
          draggable="false"
        />
      )}
      <div className="hub-vignette" />
      {front && (
        <>
          <div className="hub-cutout" key={hero.id} style={tint(hero)}>
            <img src={asset(hero.file!)} alt="" fetchPriority="high" draggable="false" />
          </div>
          <div className="hub-motes">
            {Array.from({ length: 24 }, (_, i) => (
              <i
                key={i}
                style={{
                  left: ((i * 37) % 100) + '%',
                  top: ((i * 67) % 100) + '%',
                  animationDelay: -i * 0.63 + 's',
                  animationDuration: 4 + (i % 5) * 1.2 + 's',
                }}
              />
            ))}
          </div>
          <div className="hub-fade" />
        </>
      )}
    </div>
  )
}

function Departure({ board, chooseCity, active, resume, show }: Controls & Pick<HubState, 'show'>) {
  const map = cityBoard(board)
  const settings = settingsFor(map)
  const shift = (n: number) =>
    chooseCity(boards[(boards.findIndex((b) => b.id === board) + n + boards.length) % boards.length].id)
  return (
    <div className="embark">
      {active && (
        <button className="continue-trip" onClick={resume}>
          {active.ended ? <Award size={18} /> : <Play size={15} fill="currentColor" />}
          <b>{active.ended ? '查看结算' : '继续对局'}</b>
          <span>
            {active.city} · 第 {active.round} 轮
          </span>
          <ChevronRight size={16} />
        </button>
      )}
      <div className="embark-city">
        <button aria-label="上一张地图" onClick={() => shift(-1)}>
          <ChevronLeft />
        </button>
        <button
          className="station-preview"
          aria-label={'选择地图 · ' + map.title}
          onClick={() => show('setup')}
        >
          <span>
            <b>
              {map.title}
              <span className="station-format">
                <i />
                {modes[map.mode!].name}
              </span>
            </b>
            <small>
              {settings.runners} 逃 · {settings.hunters} 追　/　{settings.rounds} 轮
            </small>
          </span>
          <MiniMap map={map} />
        </button>
        <button aria-label="下一张地图" onClick={() => shift(1)}>
          <ChevronRight />
        </button>
      </div>
      <button className="launch-game" onClick={() => show('setup')}>
        <span className="go-lines" />
        <span>
          <TrainFront strokeWidth={2.55} />
          {active && !active.ended ? '新对局' : '开始对局'}
        </span>
        <ChevronsRight strokeWidth={3.5} />
      </button>
    </div>
  )
}
function Home({ hub, controls, hide }: { hub: HubState; controls: Controls; hide: () => void }) {
  const { profile, go, show, apply, note } = hub
  const { items } = profile
  const display = byId[items.equipped.star]
  const avail = collection.filter((t) => t.kind === 'star' && items.owned.includes(t.id))
  const who = roles[display.role!],
    whoIndex = avail.findIndex((t) => t === display)
  const org = organizations[who.org]
  const banner = byId[items.wish]
  const today = quests(profile, 'day')
  const check = today[0]
  const [name, alias] = display.name.split(' · ')
  const switchRole = () => apply({ type: 'wear', id: avail[(whoIndex + 1) % avail.length].id })
  const collect = () => {
    if (!ready(check)) {
      go('tasks')
      return
    }
    const { before, next } = apply({ type: 'claim', group: 'day', period: profile.day.key, id: check.id })
    if (next.day.key === profile.day.key && next.items.passes > before.items.passes) {
      sound('card', hub.soundOn)
      note('签到成功　招募券 +1　手册 +2　寻访券 +1　经验 +20')
    } else go('tasks')
  }
  return (
    <>
      <button className="hall-id" onClick={() => go('career')} aria-label="查看个人生涯">
        <Identity profile={profile} />
      </button>
      <div className="hall-quick">
        <button className="hall-story" onClick={() => go('story')}>
          <span>
            <Route strokeWidth={1.8} />
          </span>
          {profile.story.lesson < tutorialParts ? '新手引导' : '主线关卡'}
        </button>
        {shortcuts.map(([id, text, Icon]) => (
          <button key={id} onClick={() => show(id)}>
            <span>
              <Icon strokeWidth={1.8} />
            </span>
            {text}
          </button>
        ))}
      </div>
      <div className="hall-aside">
        <button
          className={'hall-promo promo-' + banner.kind}
          style={tint(banner)}
          onClick={() => go('draw', 'cosmetic')}
          aria-label="心愿寻访 · 前往抽卡"
        >
          <img src={asset(banner.file!)} alt="" />
          <span className="promo-stripes" />
          <span className="promo-body">
            <small>
              <b>SSR</b> 心愿寻访
            </small>
            <strong>{banner.name.split(' · ').at(-1)}</strong>
            <span>
              {items.total === items.pity
                ? '首 ' + toStar(items) + ' 抽内必得'
                : '再 ' + toStar(items) + ' 抽内必得'}{' '}
              <ChevronRight size={13} />
            </span>
          </span>
          <ArrowUpRight size={15} />
        </button>
        <button className="checkin" onClick={collect}>
          <span>
            <Gift size={23} strokeWidth={2} />
          </span>
          <span>
            <b>{ready(check) ? '每日签到' : '今日任务'}</b>
            <small>
              {ready(check)
                ? '双券 · 手册'
                : '已完成 ' + today.filter((q) => q.value >= q.goal).length + ' / ' + today.length}
            </small>
          </span>
          {ready(check) ? <em>领取</em> : <ChevronRight size={17} />}
        </button>
      </div>
      <div className="actor-tag" style={tint(display)}>
        <div className="actor-code">
          <i />
          {org.name}　/　{who.side === 'runner' ? '逃跑者' : '追踪者'}
          <button
            className="gallery-access"
            aria-label="查看 3D 棋子"
            onClick={() => hub.preview(display.role!)}
          >
            <Box size={14} /> 3D
          </button>
        </div>
        <div className="actor-label">
          <h1>{name}</h1>
          <b>{alias}</b>
          <button onClick={switchRole} aria-label="切换大厅角色" title="切换大厅角色">
            <Shirt size={18} />
            <ChevronRight size={13} />
          </button>
        </div>
        <p>{display.text}</p>
      </div>
      <div className="place-tag">
        <button onClick={hide} aria-label="隐藏大厅界面" title="纯净欣赏">
          <Eye size={17} />
        </button>
        <button onClick={() => go('closet', items.equipped.scene)}>
          <MapPin size={15} />
          {cityBoard(controls.board).title}
          <ChevronRight size={13} />
        </button>
      </div>
      <Departure {...controls} show={show} />
    </>
  )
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
  const [model, preview] = useState<string>()
  const [toast, tell] = useState('')
  const timer = useRef(0)
  const note = useCallback((msg: string) => {
    tell(msg)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => tell(''), 2500)
  }, [])
  useEffect(() => () => clearTimeout(timer.current), [])
  const go: HubState['go'] = (next, selected) => {
    preview(undefined)
    setTab(next)
    focus(selected)
    hide(false)
    sound('select', enabled)
  }
  const hub = { profile, apply, go, show, note, preview, soundOn: enabled }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('.veil') || suspended) return
      if (clean) hide(false)
      else setTab('hall')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clean, suspended])
  const pending = unclaimed(profile).length
  const training = heroIds.filter((id) => readyUpgrade(profile.heroes, id)).length
  return (
    <section className={'terminal page-' + tab + (suspended ? ' rest' : '') + (clean ? ' art-mode' : '')}>
      <Scene board={controls.board} profile={profile} front={tab === 'hall'} />
      {clean ? (
        <button className="reveal-hud" onClick={() => hide(false)} aria-label="显示大厅界面">
          <EyeOff size={19} />
        </button>
      ) : (
        <>
          <div className="hub-top">
            <button className="hub-brand" onClick={() => go('hall')} aria-label="地铁追逃 · 首页">
              <img src={asset('mark.svg')} alt="" />
              <span>
                地铁追逃<small>METRO CHASE</small>
              </span>
            </button>
            <div className="hub-tabs" role="navigation" aria-label="大厅导航">
              {pages.map(([id, text, Icon]) => (
                <button
                  key={id}
                  data-page={id}
                  aria-current={tab === id ? 'page' : undefined}
                  onClick={() => go(id)}
                >
                  <Icon size={18} />
                  <span>{text}</span>
                  {id === 'heroes' && training > 0 && (
                    <i className="reward-dot green" title={training + ' 名英雄可升级'} />
                  )}
                  {id === 'tasks' && pending > 0 && (
                    <i className="reward-dot" title={pending + ' 个奖励待领'} />
                  )}
                </button>
              ))}
            </div>
            <div className="hub-tools">
              <button
                className="bank bank-recruit"
                onClick={() => go('draw')}
                title="招募券可在英雄池中招募"
                aria-label={'招募券 ' + profile.heroes.tickets + ' · 前往招募'}
              >
                <PassIcon />
                {profile.heroes.tickets}
              </button>
              <button
                className="bank"
                onClick={() => go('tasks')}
                title="完成任务获得寻访券"
                aria-label={'寻访券 ' + profile.items.passes + ' · 前往任务'}
              >
                <Coin />
                {profile.items.passes}
              </button>
              <button
                className="bank"
                onClick={() => go('closet')}
                title="星屑可在收藏中兑换外观"
                aria-label={'星屑 ' + profile.items.pieces + ' · 前往兑换'}
              >
                <Coin piece />
                {profile.items.pieces}
              </button>
              <button
                className="hub-tool"
                onClick={() => show('sound')}
                title="声音设置"
                aria-label="声音设置"
              >
                <Settings size={22} />
              </button>
            </div>
          </div>
          <div key={tab} className="hub-page">
            {tab === 'hall' ? (
              <Home hub={hub} controls={controls} hide={() => hide(true)} />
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
        </>
      )}
      {model && <Gallery heroes={profile.heroes} start={model} close={() => preview(undefined)} go={go} />}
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
