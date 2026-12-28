import { useState } from 'react'
import {
  ArrowUpRight,
  Award,
  Backpack,
  SlidersHorizontal,
  Check,
  ChevronRight,
  ChevronsRight,
  ClipboardCheck,
  Eye,
  Gift,
  MapPinned,
  Play,
  RefreshCw,
  Settings,
  Shirt,
  TrainFront,
} from 'lucide-react'
import { cityBoard, modes } from '../../maps/catalog'
import { organizations, roles } from '../../game/roles'
import { settingsFor } from '../session'
import { asset } from '../assets'
import { MiniMap } from '../Setup'
import { Dialog, Face, pad, teamName } from '../shared'
import { sound } from '../sfx'
import { CostumeArt, Insignia, lookStyle, useLook } from '../Look'
import { banners, bonusRate, guarantee } from './banners'
import { appearance } from '../appearance'
import { byId, costumesFor } from './collection'
import { Coin, Identity, tint, type HubState, type Tab } from './Kit'
import { quests, ready, unclaimed, type Profile } from './progress'
import { cityScene } from './cities'
import { heroIds, ownedCount, readyUpgrade } from './heroes'
import { PassIcon } from './Resources'
import { frontier, passed, stages, lessons } from './campaign'
import { profiles } from './profiles'

export type Controls = {
  board: string
  chooseCity: (id: string) => void
  active?: { city: string; round: number; ended: boolean }
  resume: () => void
}

function CityArt({ board }: { board: string }) {
  const file = cityScene(board).file
  const [previous, remember] = useState(file)
  return (
    <>
      {previous !== file && (
        <img key={previous} className="terminal-art" src={asset(previous)} alt="" draggable={false} />
      )}
      <img
        key={file}
        className="terminal-art city-art"
        src={asset(file)}
        alt=""
        draggable={false}
        data-city={board}
        fetchPriority="high"
        onLoad={() => remember(file)}
      />
    </>
  )
}
export function Scene({ profile, front, board }: { profile: Profile; front: boolean; board: string }) {
  const scene = byId[profile.items.equipped.scene]
  const look = useLook(profile.items.showcase, profile.items.lobbyLook)
  return (
    <div className={'concourse ' + scene.id + (front ? '' : ' quiet')} aria-hidden="true">
      <CityArt board={board} />
      {scene.id !== 'concourse' && front && (
        <img
          className="terminal-art theme-front"
          src={asset(scene.file!)}
          key={scene.id}
          alt=""
          draggable={false}
        />
      )}
      <div className="hub-vignette" />
      {front && (
        <>
          <CostumeArt className="hub-cutout" look={look} />
          <div className="hub-motes">
            {Array.from({ length: 21 }, (_, i) => (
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
        <button
          className="station-preview"
          aria-label={'选择地图 · ' + map.title}
          onClick={() => show('maps')}
        >
          <span>
            <b>
              <MapPinned size={19} />
              {map.title}
              <span className="station-format">{modes[map.mode!].name}</span>
            </b>
            <small>
              {settings.runners} 逃 · {settings.hunters} 追　/　{settings.rounds} 轮
            </small>
          </span>
          <MiniMap map={map} />
        </button>
        <button className="map-setting" aria-label="地图设置" onClick={() => show('maps')}>
          <SlidersHorizontal />
        </button>
      </div>
      <button className="launch-game" onClick={() => show('setup')}>
        <i className="departure-rails" />
        <span className="run-emblem">
          <TrainFront strokeWidth={2.5} />
        </span>
        <b>新对局</b>
        <ChevronsRight className="dash" strokeWidth={3.6} />
      </button>
    </div>
  )
}

function Wallet({ hub, hide }: { hub: HubState; hide: () => void }) {
  const { profile, go, show } = hub
  const balances: [string, number, React.ReactNode, Tab][] = [
    ['招募券', profile.heroes.tickets, <PassIcon />, 'draw'],
    ['行程币', profile.heroes.coins, <Coin />, 'bag'],
  ]
  return (
    <div className="pocket-tools">
      {balances.map(([name, count, icon, destination], i) => (
        <button
          key={name}
          className="pocket-balance"
          title={name + ' × ' + count}
          aria-label={name + ' ' + count + ' · ' + (i === 0 ? '特员招募' : '背包')}
          onClick={() => go(destination)}
        >
          {icon}
          <b>{count >= 10000 ? Math.floor(count / 1000) / 10 + '万' : count}</b>
        </button>
      ))}
      <button className="bare-control" onClick={hide} aria-label="隐藏大厅界面" title="纯净欣赏">
        <Eye />
      </button>
      <button className="bare-control" onClick={() => show('sound')} aria-label="声音设置" title="声音设置">
        <Settings />
      </button>
    </div>
  )
}

function Duty({ hub }: { hub: HubState }) {
  const { profile, go, show, apply } = hub
  const check = quests(profile, 'day')[0]
  const pending = unclaimed(profile).length
  const collect = () => {
    if (!ready(check)) {
      go('tasks')
      return
    }
    const { award } = apply({ type: 'claim', group: 'day', period: profile.day.key, id: check.id })
    if (award) sound('card', hub.soundOn)
    else go('tasks')
  }
  return (
    <div className="hall-quick">
      <button
        data-page="tasks"
        aria-label={'任务' + (pending ? ' · ' + pending + ' 个奖励待领' : '')}
        onClick={() => go('tasks')}
      >
        <span>
          <ClipboardCheck />
          {pending > 0 && <i className="reward-dot" />}
        </span>
        任务
      </button>
      <button
        className={'checkin' + (ready(check) ? ' available' : '')}
        onClick={collect}
        aria-label={ready(check) ? '每日签到 · 领取' : '今日已签到 · 查看任务'}
      >
        <span>{ready(check) ? <Gift /> : <Check />}</span>
        {ready(check) ? '签到' : '已签到'}
      </button>
      <button data-page="closet" onClick={() => go('closet')}>
        <span>
          <Shirt />
        </span>
        收藏
      </button>
      <button data-page="bag" onClick={() => go('bag')} title="背包">
        <span>
          <Backpack />
        </span>
        背包
      </button>
    </div>
  )
}

function GateCards({ specialist }: { specialist: string }) {
  const next = specialist === 'lucky' ? 'guide' : 'lucky'
  return (
    <span className="gate-files" aria-hidden>
      <i>
        <Face id={specialist} />
      </i>
      <i>
        <Face id={next} />
      </i>
    </span>
  )
}
function RecruitmentTickets() {
  return (
    <svg className="gate-tickets" aria-hidden viewBox="0 0 144 110" fill="none">
      <defs>
        <linearGradient id="pass-coating" x1=".2" y1="0" x2=".8" y2="1">
          <stop stopColor="#ffffde" />
          <stop offset=".29" stopColor="#7ffad2" />
          <stop offset=".53" stopColor="#e0fff3" />
          <stop offset=".86" stopColor="#61e6c4" />
          <stop offset="1" stopColor="#f9fbc9" />
        </linearGradient>
        <path
          id="stub"
          d="M2 .5h102Q106 1 106 3v19a7 7 0 0 0 0 14v19q0 2-2 2H2q-2 0-2-2V36a7 7 0 0 0 0-14V3Q0 1 2 .5Z"
        />
        <pattern id="ticket-code-bars" width="10" height="10" patternUnits="userSpaceOnUse">
          <rect x="0" width="3.4" height="10" fill="#076666" />
          <rect x="6" width="1.3" height="10" fill="#076666" />
        </pattern>
      </defs>
      <g transform="translate(68 51) rotate(-51) translate(-49 -30)">
        <use href="#stub" fill="#124f57" stroke="#75ddca" strokeWidth="2" />
        <path d="M11 7h72v43H11z" fill="#278576" stroke="#39c9b6" strokeWidth="2" />
      </g>
      <g transform="translate(78 54) rotate(-30) translate(-53 -24)">
        <use href="#stub" fill="#29877d" stroke="#b3ffe7" strokeWidth="2" />
        <rect x="10" y="5" width="62" height="46" fill="#195763" />
      </g>
      <g transform="translate(82 66) rotate(-12) translate(-53 -29)">
        <use href="#stub" fill="url(#pass-coating)" stroke="#fffadc" strokeWidth="2.3" />
        <rect x="10" y="6" width="61" height="45" rx="2" fill="#004f4b" />
        <path d="M14 44 67 9v38H14Z" fill="#076e67" />
        <path d="M20 16h11l10 12-10 13H20l10-13Zm17 0h11l10 12-10 13H37l10-13Z" fill="url(#pass-coating)" />
        <path d="M76 1v55" stroke="#087469" strokeDasharray="2 2" />
        <rect x="82" y="12" width="13" height="29" fill="url(#ticket-code-bars)" />
        <path d="M82 45h13" stroke="#075c57" strokeWidth="2" />
      </g>
    </svg>
  )
}
function Destinations({ hub }: { hub: HubState }) {
  const { profile: p, go } = hub
  const chapter = frontier(p.story)
  const lesson = lessons[p.story.lesson]
  const complete = passed(p.story) === stages.length
  const training = heroIds.filter((id) => readyUpgrade(p.heroes, id)).length
  const remaining = banners.find((b) => b.bonus && !p.items.owned.includes(b.bonus))
  const featured = remaining ?? banners.find((b) => !b.bonus) ?? banners[0]
  const bonus = remaining?.bonus
  const art = byId[bonus ?? 'portrait-' + featured.sr]
  const offer = bonus ? '皮肤掉率 ' + bonusRate + '%' : guarantee - p.heroes.pity + ' 抽内获 SR'
  return (
    <div className="station-gates">
      <button className="hall-story" data-page="story" onClick={() => go('story')}>
        <img className="story-paint" alt="" src={asset('recruit-runner.webp')} />
        <span className="journey-legend">
          {chapter ? (complete ? '全章通关' : '第 ' + pad(chapter.chapter) + ' 章') : '新手引导'}
        </span>
        <strong>主线行动</strong>
        <span className="next-stop">
          <span>{chapter ? chapter.id : '0-' + (p.story.lesson + 1)}</span>
          {chapter ? chapter.title : lesson[0]}
        </span>
        <ChevronsRight />
      </button>
      <button className="gate-dossier" data-page="heroes" onClick={() => go('heroes')}>
        <GateCards specialist={p.items.showcase} />
        <strong>特员档案</strong>
        <small>{training ? training + ' 人可升级' : ownedCount(p.heroes) + ' / ' + heroIds.length}</small>
        {training > 0 && <i className="reward-dot green" />}
      </button>
      <button className="gate-recruit" data-page="draw" onClick={() => go('draw')}>
        <RecruitmentTickets />
        <strong>特员招募</strong>
        <small>
          <PassIcon /> {p.heroes.tickets}
        </small>
      </button>
      <button
        className="hall-promo"
        style={tint(art)}
        onClick={() => go('draw', featured.id)}
        aria-label={['招募池', featured.title, art.name, offer].join(' · ')}
      >
        <img src={asset(art.file ?? appearance(featured.sr).file)} alt="" />
        <span className="promo-body">
          <small>
            <b>UP</b>
            {featured.title}
          </small>
          <strong>{art.name.split(' · ').at(-1)}</strong>
        </span>
        <span className="promo-note">{offer}</span>
        <ArrowUpRight />
      </button>
    </div>
  )
}

function Standby({ hub, close }: { hub: HubState; close: () => void }) {
  const { profile: p, go } = hub
  const [role, pick] = useState(p.items.showcase)
  const [side, select] = useState(roles[role].side)
  const roster = heroIds.filter((id) => roles[id].side === side && p.heroes.units[id])
  const look = useLook(role)
  const skin = costumesFor(role).length > 0
  const current = role === p.items.showcase && p.items.lobbyLook === (p.items.skins[role] ?? '')
  function display() {
    const { next } = hub.apply({ type: 'showcase', id: role })
    if (next.items.showcase === role) {
      sound('select', hub.soundOn)
      close()
    }
  }
  return (
    <Dialog
      title="大厅展示"
      wide
      close={close}
      actions={<span className="standby-number">已拥有 {ownedCount(p.heroes)} 名特员</span>}
    >
      <section className="standby">
        <div className="standby-art" style={lookStyle(look)}>
          <CostumeArt look={look} />
          <b>
            <Insignia role={role} />
            {roles[role].name}
          </b>
          <small>{look.name}</small>
        </div>
        <div className="standby-roster">
          <div className="switch-track">
            {(['runner', 'hunter'] as const).map((s) => (
              <button
                key={s}
                aria-pressed={side === s}
                onClick={() => {
                  select(s)
                  if (s !== side)
                    pick(
                      roles[p.items.showcase].side === s
                        ? p.items.showcase
                        : heroIds.find((id) => roles[id].side === s && p.heroes.units[id])!,
                    )
                }}
              >
                {teamName[s]}
              </button>
            ))}
          </div>
          <div className="standby-grid">
            {roster.map((id) => (
              <button key={id} data-standby={id} aria-pressed={role === id} onClick={() => pick(id)}>
                <Face id={id} />
                {p.items.showcase === id && <Check size={15} />}
                <b>{roles[id].name}</b>
              </button>
            ))}
          </div>
          <div className="standby-actions">
            <button className="metal-btn" onClick={() => go('heroes', role)}>
              特员档案
            </button>
            {skin && (
              <button className="metal-btn" onClick={() => go('skins', role)}>
                皮肤
              </button>
            )}
            <button className="signal-btn" disabled={current} onClick={display}>
              {current ? '展示中' : '确认展示'}
            </button>
          </div>
        </div>
      </section>
    </Dialog>
  )
}
export function Home({
  hub,
  controls,
  hide,
  standby = false,
}: {
  hub: HubState
  controls: Controls
  hide: () => void
  standby?: boolean
}) {
  const { profile: p, go, show } = hub
  const [picking, pick] = useState(standby)
  const id = p.items.showcase,
    who = roles[id]
  const look = useLook(id, p.items.lobbyLook)
  return (
    <>
      <button className="hall-id" data-page="career" onClick={() => go('career')} aria-label="查看个人生涯">
        <Identity profile={p} />
        <small>生涯</small>
      </button>
      <Wallet hub={hub} hide={hide} />
      <Duty hub={hub} />
      <button
        className="standby-touch"
        aria-label={'更换大厅展示特员 · ' + who.name}
        onClick={() => pick(true)}
      />
      <div className="actor-tag" data-role={id} style={lookStyle(look)}>
        <div className="actor-code">
          <Insignia role={id} />
          {teamName[who.side]}
          <i />
          {organizations[who.org].name}
        </div>
        <div className="actor-label">
          <button onClick={() => go('heroes', id)} aria-label={who.name + '的特员档案'}>
            <strong>{who.name}</strong>
            <b>{look.name}</b>
          </button>
          <button onClick={() => pick(true)} title="切换展示特员" aria-label="切换展示特员">
            <RefreshCw />
          </button>
        </div>
        <p>“{profiles[id][1]}”</p>
      </div>
      <div className="station-kit">
        <span className="station-mark">
          <img src={asset('mark.svg')} alt="" />
          <span>
            零时暗线<small>MIDNIGHT TRACE</small>
          </span>
        </span>
      </div>
      <div className="timetable">
        <Destinations hub={hub} />
        <Departure {...controls} show={show} />
      </div>
      {picking && <Standby hub={hub} close={() => pick(false)} />}
    </>
  )
}
