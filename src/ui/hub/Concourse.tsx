import { useState } from 'react'
import { CityMotion } from './CityMotion'
import {
  CalendarDays,
  Backpack,
  SlidersHorizontal,
  Check,
  ChevronsRight,
  ClipboardCheck,
  Eye,
  MapPinned,
  RefreshCw,
  Settings,
  TrainFront,
} from 'lucide-react'
import { cityBoard, modes } from '../../maps/catalog'
import { organizations, roles } from '../../game/roles'
import { settingsFor } from '../session'
import { asset } from '../assets'
import { Fullscreen } from '../Desktop'
import { MiniMap } from '../Setup'
import { Dialog, Face, pad, teamName } from '../shared'
import { sound } from '../sfx'
import { CostumeArt, Insignia, lookStyle, useLook } from '../Look'
import { byId, costumesFor } from './collection'
import { Coin, Identity, type HubState } from './Kit'
import { unclaimed, type Profile } from './progress'
import { cityScene } from './cities'
import { heroIds, ownedCount, readyUpgrade } from './heroes'
import { PassIcon } from './Resources'
import { frontier, passed, stages, lessons, chapterSize } from './campaign'
import { profiles, badgeCode } from './profiles'

export type Controls = {
  board: string
  chooseCity: (id: string) => void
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
export function Scene({
  profile,
  front,
  board,
  paused,
}: {
  profile: Profile
  front: boolean
  board: string
  paused: boolean
}) {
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
      {front && <CityMotion key={board} board={board} paused={paused} custom={scene.id !== 'concourse'} />}
      <div className="hub-vignette" />
      {front && (
        <>
          <CostumeArt className="hub-cutout" look={look} />
          {scene.id !== 'concourse' && (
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
          )}
          <div className="hub-fade" />
        </>
      )}
    </div>
  )
}

function Departure({ board, show }: Controls & Pick<HubState, 'show'>) {
  const map = cityBoard(board)
  const settings = settingsFor(map)
  return (
    <div className="embark">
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
              {settings.runners} vs {settings.hunters}　/　{settings.rounds} 轮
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
  const { profile, show } = hub
  const balances: [string, number, React.ReactNode][] = [
    ['招募券', profile.heroes.tickets, <PassIcon />],
    ['行程币', profile.heroes.coins, <Coin />],
  ]
  return (
    <div className="pocket-tools">
      {balances.map(([name, count, icon]) => (
        <button
          key={name}
          className="pocket-balance"
          onClick={() => hub.go('bag')}
          title={name + ' × ' + count + ' · 查看背包'}
          aria-label={name + ' ' + count}
        >
          {icon}
          <b>{count >= 10000 ? Math.floor(count / 1000) / 10 + '万' : count}</b>
        </button>
      ))}
      <Fullscreen variant="hall" />
      <button className="bare-control" onClick={hide} aria-label="隐藏大厅界面" title="纯净欣赏">
        <Eye />
      </button>
      <button className="bare-control" onClick={() => show('sound')} aria-label="声音设置" title="声音与画面">
        <Settings />
      </button>
    </div>
  )
}

function Duty({ hub: { profile, go } }: { hub: HubState }) {
  const pending = unclaimed(profile).length
  return (
    <div className="field-tools">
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
      <button data-page="bag" onClick={() => go('bag')}>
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
  const count = chapter ? chapterSize : lessons.length
  const cleared = chapter
    ? stages.filter((s) => s.chapter === chapter.chapter && p.story.flags[s.id]).length
    : p.story.lesson
  const training = heroIds.filter((id) => readyUpgrade(p.heroes, id)).length
  return (
    <div className="station-gates">
      <button className="hall-story" data-page="story" onClick={() => go('story')}>
        <img
          className="story-paint"
          alt=""
          src={asset(chapter?.side === 'hunter' ? 'recruit-hunter.webp' : 'recruit-runner.webp')}
        />
        <span className="journey-legend">
          {chapter ? (complete ? '全章通关' : '第 ' + pad(chapter.chapter) + ' 章') : '新手引导'}
        </span>
        <span className="chapter-track" aria-label={'本章已通关 ' + cleared + ' / ' + count}>
          {Array.from({ length: count }, (_, i) => (
            <i key={i} className={i < cleared ? 'arrived' : i === cleared ? 'now' : ''} />
          ))}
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
        <small>{!p.heroes.firstTrainUsed ? '新手十连半价' : '招募与皮肤'}</small>
      </button>
      <Duty hub={hub} />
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
  const signed = p.signIns.includes(p.day.key)
  const id = p.items.showcase,
    who = roles[id]
  const look = useLook(id, p.items.lobbyLook)
  return (
    <>
      <div className="hall-profile">
        <button className="hall-id" data-page="career" onClick={() => go('career')} aria-label="查看个人生涯">
          <Identity profile={p} />
          <small>生涯</small>
        </button>
        <button
          className={'calendar-key checkin' + (signed ? '' : ' available')}
          data-page="calendar"
          onClick={() => go('calendar')}
          aria-label={signed ? '每月签到 · 今日已签到' : '每月签到 · 今日可领'}
        >
          <span>
            <CalendarDays />
            {signed ? <Check /> : <i className="reward-dot" />}
          </span>
          {signed ? '已签到' : '签到'}
        </button>
      </div>
      <Wallet hub={hub} hide={hide} />
      <button
        className="standby-touch"
        aria-label={'更换大厅展示特员 · ' + who.name}
        onClick={() => pick(true)}
      />
      <div className="actor-tag" data-role={id} style={lookStyle(look)}>
        <div className="actor-code">
          <span className="dispatch-id">{badgeCode(id)}</span>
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
      <div className="timetable">
        <Destinations hub={hub} />
        <Departure {...controls} show={show} />
      </div>
      {picking && <Standby hub={hub} close={() => pick(false)} />}
    </>
  )
}
