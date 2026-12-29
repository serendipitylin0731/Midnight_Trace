import type { CSSProperties } from 'react'
import type { PreviewLook } from './Standby'
import { CityMotion } from './CityMotion'
import {
  CalendarDays,
  SlidersHorizontal,
  Check,
  ChevronsRight,
  Eye,
  MapPinned,
  RefreshCw,
  Settings,
  TrainFront,
} from 'lucide-react'
import { boards, cityBoard, modes } from '../../maps/catalog'
import { organizations, roles } from '../../game/roles'
import { settingsFor } from '../session'
import { asset } from '../assets'
import { Fullscreen } from '../Desktop'
import { MiniMap } from '../Setup'
import { Face, pad, teamName } from '../shared'
import { CostumeArt, Insignia, lookStyle, useLook } from '../Look'
import { byId } from './collection'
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
  return (
    <img
      key={file}
      className="terminal-art city-art"
      src={asset(file)}
      alt=""
      draggable={false}
      data-city={board}
      fetchPriority="high"
    />
  )
}
export function Scene({
  profile,
  front,
  board,
  paused,
  preview,
}: {
  preview?: PreviewLook
  profile: Profile
  front: boolean
  board: string
  paused: boolean
}) {
  const scene = byId[profile.items.equipped.scene]
  const look = useLook(preview?.id ?? profile.items.showcase, preview?.variant ?? profile.items.lobbyLook)
  return (
    <div
      className={'concourse ' + scene.id + (front ? '' : ' quiet')}
      style={{ '--eye-offset': (look.focus - 50) / 135 } as CSSProperties}
      aria-hidden="true"
    >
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
      {front && (
        <CityMotion
          key={board + scene.id}
          board={board}
          paused={paused}
          title={cityBoard(board).title}
          index={1 + boards.findIndex((b) => b.id === board)}
          theme={scene.id}
        />
      )}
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
      <button className="launch-game" aria-label="实战 · 新对局" onClick={() => show('setup')}>
        <i className="departure-rails" />
        <span className="run-emblem">
          <TrainFront strokeWidth={2.5} />
        </span>
        <b>实战</b>
        <ChevronsRight className="dash" strokeWidth={3.6} />
      </button>
    </div>
  )
}

function Wallet({ hub, hide }: { hub: HubState; hide: () => void }) {
  const { profile, show } = hub
  const balances: [string, number, React.ReactNode][] = [
    ['行程币', profile.heroes.tickets, <PassIcon />],
    ['轨晶', profile.heroes.coins, <Coin />],
  ]
  return (
    <div className="pocket-tools">
      {balances.map(([name, count, icon]) => (
        <button
          key={name}
          className="pocket-balance"
          onClick={() => hub.go('shop', name === '轨晶' ? 'materials' : 'star')}
          title={name + ' × ' + count + ' · 查看商城'}
          aria-label={name + ' ' + count}
        >
          {icon}
          <small>{name}</small>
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
        <strong>任务</strong>
        <svg viewBox="0 0 72 64" aria-hidden>
          <g transform="rotate(11 38 35)">
            <path d="M13 9h42v52H13z" fill="#214b79" stroke="#96e5ff" strokeWidth="2" />
            <path d="M18 14h32v42H18z" fill="#e3f7ff" />
            <path d="M20 17h28v35H20z" fill="#d2e9ff" />
            <path d="M23 27h21m-21 7h15m-15 7h10" fill="none" stroke="#37689b" strokeWidth="3.4" />
            <path d="M23 6h7a5 5 0 0 1 10 0h7v13H23z" fill="#45bbff" stroke="#13335b" strokeWidth="2" />
            <path d="M28 12h14" stroke="white" strokeWidth="3" />
          </g>
          <path d="M36 43 49 56 69 33" stroke="#163a68" strokeWidth="12" fill="none" />
          <path d="M36 43 49 56 69 33" stroke="#ffda73" strokeWidth="7" fill="none" />
        </svg>
        {pending > 0 && <i className="reward-dot" />}
      </button>
      <button data-page="bag" onClick={() => go('bag')}>
        <strong>背包</strong>
        <svg viewBox="0 0 72 64" aria-hidden>
          <g transform="rotate(9 35 35)">
            <path
              d="M27 14V6h15v8M16 25 7 42l1 13 9 2m38-32 9 17-1 13-9 2"
              stroke="#a4edff"
              strokeWidth="5"
              fill="#193961"
            />
            <path
              d="M14 54V20L24 10h22l10 10v34l-5 6H19Z"
              fill="#265c88"
              stroke="#c4fbff"
              strokeWidth="2.5"
            />
            <path d="M14 20h42l-4 13H19Z" fill="#89daf3" />
            <path d="M21 27v11m28-11v11" stroke="#f6db76" strokeWidth="6" />
            <path d="M21 43h29v11H21Z" fill="#0f2744" stroke="#72c9d9" strokeWidth="2" />
            <path d="M30 46h10m-10 4h7" stroke="#d5fbff" strokeWidth="2" />
          </g>
        </svg>
      </button>
      <button data-page="shop" onClick={() => go('shop')}>
        <strong>商城</strong>
        <svg viewBox="0 0 72 64" aria-hidden>
          <g transform="rotate(9 36 32)" stroke="#173252" strokeWidth="2.5" strokeLinejoin="round">
            <path fill="#f9e9ae" d="M11 25h50v34H11z" />
            <path fill="#276486" d="M17 35h18v16H17zm24 0h13v24H41z" />
            <path stroke="#a2edff" d="m19 44 7-7m-3 11 10-10" />
            <path fill="#ffd578" d="M7 23 15 8h42l8 15v4q-7 8-14 0-7 8-15 0-7 8-15 0-7 8-14 0Z" />
            <path fill="#f57144" d="M25 8h11v19q-7 8-15 0v-4zm21 0h11l8 15v4q-7 8-14 0v-4z" />
            <path d="M8 23h56M7 59h58" />
          </g>
        </svg>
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
function RecruitmentCoins() {
  return (
    <span className="gate-tickets" aria-hidden>
      <PassIcon />
      <PassIcon />
      <PassIcon />
    </span>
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
        <RecruitmentCoins />
        <strong>特员招募</strong>
        <small>{!p.heroes.firstTrainUsed ? '新手十连半价' : '招募与皮肤'}</small>
      </button>
      <Duty hub={hub} />
    </div>
  )
}

export function ActorTag({
  id,
  variant,
  go,
  preview = false,
}: PreviewLook & Pick<HubState, 'go'> & { preview?: boolean }) {
  const who = roles[id]
  const look = useLook(id, variant)
  return (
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
        {!preview && (
          <button onClick={() => go('hall', 'standby')} title="切换展示特员" aria-label="切换展示特员">
            <RefreshCw />
          </button>
        )}
      </div>
      <p>“{profiles[id][1]}”</p>
    </div>
  )
}
export function Home({ hub, controls, hide }: { hub: HubState; controls: Controls; hide: () => void }) {
  const { profile: p, go, show } = hub
  const signed = p.signIns.includes(p.day.key)
  const id = p.items.showcase,
    who = roles[id]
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
        onClick={() => go('hall', 'standby')}
      />
      <ActorTag id={id} variant={p.items.lobbyLook} go={go} />
      <div className="timetable">
        <Destinations hub={hub} />
        <Departure {...controls} show={show} />
      </div>
    </>
  )
}
