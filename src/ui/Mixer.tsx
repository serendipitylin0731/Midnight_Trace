import type { Computer } from './computer'
import {
  ArrowLeftRight,
  AudioLines,
  Bot,
  Bell,
  Globe2,
  Headphones,
  LogOut,
  Minus,
  MousePointer2,
  Pause,
  Play,
  Power,
  TrainFront,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { read, save } from './session'
import { Dialog } from './shared'
import { asset } from './assets'
import { Fullscreen } from './Desktop'
import { useDaylight } from './hub/Daylight'
import { chooseStationZone, useServerTime } from './hub/localClock'
import { deviceZone, zoneGroups, zoneName } from './hub/timeZones'
import { times } from './hub/cityRoutes'
import { switchCityMotion, useCityMotion } from './hub/CityMotion'
import { CareerTransfer, type Career } from './CareerTransfer'
import './mixer.css'

type TrackState = 'idle' | 'loading' | 'playing' | 'blocked' | 'error'
function storedVolume() {
  const n = read<number>('musicVolume', 32)
  return Number.isInteger(n) && n >= 0 && n <= 100 ? n : 32
}

// Streaming keeps memory usage modest on mobile. No request, blob conversion,
// decoder or play attempt until a player opts in and interacts with the game.
export function useTheme(away: boolean) {
  const [music, setMusic] = useState(() => read<boolean>('music', false) === true)
  const [volume, adjust] = useState(storedVolume)
  const [status, report] = useState<TrackState>('idle')
  const player = useRef<HTMLAudioElement | null>(null)
  const level = useRef(volume)
  const sequence = useRef(0)
  useEffect(() => {
    if (!music || away) {
      player.current?.pause()
      report('idle')
      return
    }
    const token = ++sequence.current
    function start() {
      if (document.hidden) return
      const song = player.current ?? new Audio()
      if (!player.current) {
        player.current = song
        song.loop = true
        song.src = asset('night-line.mp3')
      }
      song.volume = level.current / 100
      report('loading')
      void song
        .play()
        .then(() => {
          if (sequence.current === token) report('playing')
        })
        .catch((e) => {
          if (sequence.current !== token) return
          if (e?.name === 'NotAllowedError') {
            report('blocked')
            listen()
          } else report('error')
        })
    }
    function leave() {
      document.removeEventListener('pointerdown', gesture)
      document.removeEventListener('keydown', gesture)
    }
    function gesture() {
      leave()
      if (sequence.current === token) start()
    }
    function listen() {
      document.addEventListener('pointerdown', gesture)
      document.addEventListener('keydown', gesture)
    }
    if (player.current || navigator.userActivation?.hasBeenActive) start()
    else {
      report('blocked')
      listen()
    }
    return () => {
      sequence.current++
      leave()
      player.current?.pause()
    }
  }, [music, away])
  useEffect(
    () => () => {
      player.current?.removeAttribute('src')
      player.current?.load()
    },
    [],
  )
  function toggle() {
    setMusic(!music)
    save('music', !music)
  }
  function setVolume(v: number) {
    level.current = v
    if (player.current) player.current.volume = v / 100
    adjust(v)
    save('musicVolume', v)
  }
  return { music, status, toggle, volume, setVolume }
}

function ZoneSelect({ choice, zone }: { choice: string; zone: string }) {
  const groups = useMemo(() => Array.from(zoneGroups()), [])
  const outsideList = choice !== deviceZone && !groups.some(([, ids]) => ids.includes(choice))
  return (
    <label className="station-zone">
      <Globe2 size={17} />
      <b>天幕时区</b>
      <select
        id="station-timezone"
        aria-label="天幕时区"
        aria-describedby="station-zone-rule"
        value={choice}
        onChange={(event) => chooseStationZone(event.target.value)}
      >
        <option value={deviceZone}>
          {choice === deviceZone ? '跟随设备 · ' + zoneName(zone) : '跟随设备'}
        </option>
        {outsideList && <option value={choice}>{zoneName(choice)}</option>}
        {groups.map(([group, ids]) => (
          <optgroup key={group} label={group}>
            {ids.map((id) => (
              <option key={id} value={id}>
                {zoneName(id)}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  )
}

export function Mixer({
  computer,
  close,
  effects,
  theme,
  toggleEffects,
  exit,
  career,
}: {
  career?: Career
  close: () => void
  computer: Computer
  effects: boolean
  theme: ReturnType<typeof useTheme>
  toggleEffects: () => void
  exit?: { hint: string; leave: () => void }
}) {
  const { music, status, toggle, volume, setVolume } = theme
  const motion = useCityMotion()
  const { period, choice, zone, time, offset } = useDaylight()
  const synced = useServerTime()
  const desktop = window.nightline
  const [cursor, setGameCursor] = useState(() => !document.documentElement.hasAttribute('data-native-cursor'))
  const [transfer, setTransfer] = useState(false)
  if (transfer && career) return <CareerTransfer career={career} back={() => setTransfer(false)} />
  const playing = status === 'playing'
  const label = {
    idle: '已暂停',
    playing: '循环播放中',
    loading: '正在加载',
    blocked: '点击页面开始播放',
    error: '当前设备无法播放',
  }[status]
  return (
    <Dialog
      title="游戏设置"
      close={close}
      actions={
        exit && (
          <span className="match-paused">
            <Pause size={12} fill="currentColor" />
            已暂停
          </span>
        )
      }
    >
      <section className="scroll-inner mixer">
        <div className={'record-sleeve' + (playing ? ' spinning' : '')}>
          <div className="record-art" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <b>
              <AudioLines size={19} />
            </b>
          </div>
          <div>
            <small>
              <Headphones size={12} /> 原创配乐　01 / 01
            </small>
            <h3>夜行列车</h3>
            <span role="status">{label}　·　01:30</span>
          </div>
          <button className="song-toggle" aria-label={music ? '暂停配乐' : '播放配乐'} onClick={toggle}>
            {music ? <Pause size={21} fill="currentColor" /> : <Play size={21} fill="currentColor" />}
          </button>
        </div>
        <div className="music-volume">
          {volume > 0 ? <Volume2 size={16} /> : <VolumeX size={16} />}
          <label htmlFor="bgm">配乐音量</label>
          <input
            id="bgm"
            aria-label="配乐音量"
            type="range"
            min="0"
            max="100"
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
          />
          <output htmlFor="bgm">{volume}%</output>
        </div>
        <div className="fx-setting">
          <Bell size={17} />
          <div>
            <b>对局音效</b>
            <small>掷骰、出牌、移动与结算</small>
          </div>
          <button
            className="fx-toggle"
            role="switch"
            aria-label="对局音效"
            aria-checked={effects}
            onClick={toggleEffects}
          >
            <i />
          </button>
        </div>
        <div className="fx-setting">
          <TrainFront size={17} />
          <div>
            <b>动态城市</b>
            <small>大厅交通、灯光与天气动效</small>
          </div>
          <button
            className="fx-toggle city-toggle"
            role="switch"
            aria-label="动态城市"
            aria-checked={motion}
            onClick={() => switchCityMotion(!motion)}
          >
            <i />
          </button>
        </div>
        <div className="fx-setting">
          <Bot size={17} />
          <div>
            <b>DeepSeek 决策</b>
            <small>
              {computer.remote
                ? '电脑选站与行动将消耗 API 额度'
                : computer.available
                  ? '使用本地策略算法'
                  : '本地策略算法 · 未连接模型服务'}
            </small>
          </div>
          <button
            className="fx-toggle"
            role="switch"
            aria-label="DeepSeek 决策"
            aria-checked={computer.remote}
            disabled={!computer.available}
            onClick={() => computer.change(!computer.remote)}
          >
            <i />
          </button>
        </div>
        <div className="fx-setting cursor-setting">
          <MousePointer2 size={17} />
          <div>
            <b>专属光标</b>
            <small>选站时切换为准星，拖动时显示方向</small>
          </div>
          <button
            className="fx-toggle"
            role="switch"
            aria-label="专属光标"
            aria-checked={cursor}
            onClick={() => {
              document.documentElement.toggleAttribute('data-native-cursor', cursor)
              save('native-cursor', cursor)
              setGameCursor(!cursor)
            }}
          >
            <i />
          </button>
        </div>
        <section className="daylight-setting">
          <ZoneSelect choice={choice} zone={zone} />
          <div className="station-time">
            <small>
              <time dateTime={time}>{time}</time> · {times[period]} · {offset} ·{' '}
              {synced ? (desktop ? '应用校时' : '服务器校时') : '设备换算'}
            </small>
            <small id="station-zone-rule">签到、任务与商城仍按北京时间刷新。</small>
          </div>
          <Fullscreen />
        </section>
        <div className="window-controls">
          {career && (
            <button className="secondary" onClick={() => setTransfer(true)}>
              <ArrowLeftRight size={15} /> 迁移生涯
            </button>
          )}
          {desktop ? (
            <>
              <button className="secondary" onClick={() => void desktop.minimize()}>
                <Minus size={15} /> 最小化
              </button>
              {!exit && (
                <button className="secondary" onClick={() => void desktop.quit()}>
                  <Power size={15} /> 退出游戏
                </button>
              )}
            </>
          ) : (
            <small>离开页面时自动暂停配乐。</small>
          )}
        </div>
        {desktop && <small>F11 / Alt + Enter 切换全屏</small>}
      </section>
      {exit && (
        <div className="dialog-foot match-controls">
          <button className="secondary exit-match" aria-describedby="exit-hint" onClick={exit.leave}>
            <LogOut size={17} /> 退出对局
          </button>
          <small id="exit-hint">{exit.hint}</small>
          <button className="primary" onClick={close}>
            <Play size={15} fill="currentColor" /> 继续游戏
          </button>
        </div>
      )}
    </Dialog>
  )
}
