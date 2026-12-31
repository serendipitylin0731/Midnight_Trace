import type { CSSProperties } from 'react'
import type { PreviewLook } from './Standby'
import { CityMotion } from './CityMotion'
import { useDaylight } from './Daylight'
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
import { MiniMap } from '../Setup'
import { Gate } from './Gate'
import { pad, teamName } from '../shared'
import { CostumeArt, Insignia, lookStyle, useLook } from '../Look'
import { byId } from './collection'
import { Coin, Identity, type HubState } from './Kit'
import { unclaimed, type Profile } from './progress'
import { cityScene } from './cities'
import { heroIds, ownedCount, readyUpgrade } from './heroes'
import { TicketIcon } from './Resources'
import { currencies, type Currency } from './store'
import { HallStamina } from './Stamina'
import { frontier, passed, stages, lessons, chapterSize } from './campaign'
import { profiles, badgeCode } from './profiles'

export type Controls = {
  board: string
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
  mapScreen,
  paused,
  actorHidden,
  cue,
  preview,
}: {
  preview?: PreviewLook
  profile: Profile
  front: boolean
  board: string
  mapScreen: HTMLCanvasElement | null
  paused: boolean
  actorHidden: boolean
  cue: number
}) {
  const scene = byId[profile.items.equipped.scene]
  const { period } = useDaylight()
  const look = useLook(preview?.id ?? profile.items.showcase, preview?.variant ?? profile.items.lobbyLook)
  return (
    <div
      className={'concourse' + (front ? '' : ' quiet')}
      style={{ '--eye-offset': (look.focus - 50) / 135 } as CSSProperties}
      aria-hidden="true"
    >
      {!front && <CityArt board={board} />}
      {/* Keep the painted station while browsing. Only the visible hall animates. */}
      <CityMotion
        monitor={mapScreen}
        board={board}
        paused={paused || !front}
        title={cityBoard(board).title}
        index={1 + boards.findIndex((b) => b.id === board)}
        theme={scene.id}
        period={period}
      />
      <div className="hub-vignette" />
      {front && (
        <>
          <CostumeArt
            className="hub-cutout"
            look={look}
            paused={paused || actorHidden || !!mapScreen}
            play={cue}
          />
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

function Wallet({ hub }: { hub: HubState }) {
  const { profile } = hub
  const balances: [Currency, React.ReactNode][] = [
    ['tickets', <TicketIcon />],
    ['coins', <Coin />],
  ]
  return (
    <div className="pocket-tools">
      {balances.map(([key, icon]) => {
        const name = currencies[key]
        const count = profile.heroes[key]
        return (
          <button
            key={key}
            className="pocket-balance"
            onClick={() => hub.go('shop', key === 'coins' ? 'materials' : 'star')}
            title={name + ' × ' + count + ' · 查看商城'}
            aria-label={name + ' ' + count}
          >
            {icon}
            <small>{name}</small>
            <b>{count >= 10000 ? Math.floor(count / 1000) / 10 + '万' : count}</b>
          </button>
        )
      })}
    </div>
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
  const pending = unclaimed(p).length
  const training = heroIds.filter((id) => readyUpgrade(p.heroes, id)).length
  return (
    <div className="station-gates">
      <Gate page="draw" go={go} detail={!p.heroes.firstTrainUsed ? '新手十连半价' : '招募与皮肤'} />
      <Gate page="shop" go={go} detail="外观与补给" />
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
        <strong>
          主线行动
          <HallStamina fullAt={p.staminaFullAt} />
        </strong>
        <span className="next-stop">
          <span>{chapter ? chapter.id : '0-' + (p.story.lesson + 1)}</span>
          {chapter ? chapter.title : lesson[0]}
        </span>
        <ChevronsRight />
      </button>
      <div className="field-tools">
        <Gate
          page="heroes"
          go={go}
          detail={training ? training + ' 人可升级' : ownedCount(p.heroes) + ' / ' + heroIds.length}
          notice={training ? 'training' : undefined}
        />
        <Gate page="bag" go={go} detail="材料与合成" />
        <Gate
          page="tasks"
          go={go}
          detail={pending ? pending + ' 个奖励待领' : '任务进度'}
          notice={pending ? 'reward' : undefined}
        />
      </div>
    </div>
  )
}

export function ActorTag({
  id,
  variant,
  go,
  hide,
}: PreviewLook & Pick<HubState, 'go'> & { hide?: () => void }) {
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
        {hide && (
          <>
            <button
              className="actor-switch"
              onClick={() => go('hall', 'standby')}
              title="切换展示特员"
              aria-label="切换展示特员"
            >
              <RefreshCw aria-hidden="true" />
            </button>
            <button className="hall-view" onClick={hide} aria-label="隐藏大厅界面" title="纯净欣赏">
              <Eye aria-hidden="true" />
            </button>
          </>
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
          aria-haspopup="dialog"
          onClick={() => show('calendar')}
          aria-label={signed ? '每月签到 · 今日已签到' : '每月签到 · 今日可领'}
        >
          <span>
            <CalendarDays />
            {signed ? <Check /> : <i className="reward-dot" />}
          </span>
          {signed ? '已签到' : '签到'}
        </button>
      </div>
      <div className="hall-tools">
        <Wallet hub={hub} />
        <button
          className="hall-settings bare-control"
          onClick={() => show('sound')}
          aria-label="声音设置"
          title="设置 · 声音与画面"
        >
          <Settings />
        </button>
      </div>
      <button
        className="standby-touch"
        aria-label={'更换大厅展示特员 · ' + who.name}
        onClick={() => go('hall', 'standby')}
      />
      <ActorTag id={id} variant={p.items.lobbyLook} go={go} hide={hide} />
      <div className="timetable">
        <Destinations hub={hub} />
        <Departure {...controls} show={show} />
      </div>
    </>
  )
}
