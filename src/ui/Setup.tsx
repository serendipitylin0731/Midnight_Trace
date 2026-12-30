import type { Computer } from './computer'
import { teamOptions, runnerCounts, hunterCounts, matchup, resizeTeams } from '../teamSizes'
import './setup.css'
import './launch.css'
import {
  ArrowLeft,
  Bot,
  UserRound,
  RotateCcw,
  ArrowRight,
  MapPin,
  Radio,
  Dices,
  UsersRound,
  Waypoints,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { fitHumans, pool, type Roster } from '../game/availability'
import { FactionMark } from './Look'
import { teamName, teamColor } from './shared'
import { newSeed, save, seats, settingsFor, type Session, type Preparation } from './session'
import { boards, entry, cityBoard, modes, scaleOf } from '../maps/catalog'
import type { BoardMap, Settings } from '../game/types'
import { DropTable, DropToggle } from './DropTable'
import { NetworkChart } from './NetworkChart'
import { trackPath } from './layout'
import { asset } from './assets'
import { cityScene } from './hub/cities'
import { PreviewCommission } from './Commissions'
import type { Contract } from './contracts'

export function MiniMap({ map }: { map: BoardMap }) {
  return (
    <svg className="mini-map" viewBox="0 0 1000 740" aria-hidden="true">
      {map.lines.map((l) => (
        <path
          key={l.id}
          d={trackPath(
            l.stops.map((n) => ({ x: map.stations[n][0], y: map.stations[n][1] })),
            l.loop,
          )}
          fill="none"
          strokeWidth="14"
          stroke={l.color}
        />
      ))}
    </svg>
  )
}

export function Setup({
  computer,
  owned,
  session,
  initialCity,
  initialSide,
  go,
  close,
  request,
  tickets,
}: {
  computer: Computer
  owned: Roster
  session: Session
  initialCity?: string
  initialSide?: 'hunter' | 'runner'
  go: (game: Preparation) => void
  close: () => void
  request?: Contract
  tickets: string[]
}) {
  const [drops, showDrops] = useState(false)
  const back = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    back.current?.focus({ preventScroll: true })
    const escape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.repeat) return
      e.preventDefault()
      e.stopPropagation()
      const toggle = back.current
        ?.closest('.launch-page')
        ?.querySelector<HTMLButtonElement>('.drop-toggle[aria-pressed=true]')
      if (toggle) {
        toggle.click()
        toggle.focus({ preventScroll: true })
      } else back.current?.click()
    }
    window.addEventListener('keydown', escape, true)
    return () => window.removeEventListener('keydown', escape, true)
  }, [])
  const initial = request ? cityBoard(request.city) : initialCity ? cityBoard(initialCity) : session.s.map
  const [seed, setSeed] = useState('')
  const ok = seed === '' || (/^\d{1,10}$/.test(seed) && Number(seed) < 4294967296)
  const map = initial
  const mode = map.mode!
  const key = entry(map).id
  const [draft, setDraft] = useState<Record<string, Settings>>(() =>
    Object.fromEntries(boards.map((e) => [e.id, settingsFor(e.board)])),
  )
  const settings = draft[key],
    list = seats(settings)
  const ratio = matchup(map, settings)
  const suggestion = ratio.suggested
  const combinations = teamOptions(map)
  const [humans, setHumans] = useState(() => {
    const preferred = request?.side ?? initialSide
    if (preferred) return [preferred + '1']
    return ['runner1']
  })
  const [touched, setTouched] = useState<string[]>([])
  const valid = fitHumans(settings, humans, owned)
  const shared = fitHumans(
    settings,
    list.map((p) => p.id),
    owned,
  )
  const allLocal = valid.length > 1 && valid.length === shared.length
  function adjust(next: Settings) {
    if (allLocal)
      setHumans(
        fitHumans(
          next,
          seats(next).map((p) => p.id),
          owned,
        ),
      )
    else if (valid.length && !seats(next).some((p) => humans.includes(p.id)))
      setHumans([valid[0].startsWith('runner') ? 'runner1' : 'hunter1'])
  }
  function change(patch: Partial<Pick<Settings, 'runners' | 'hunters'>>) {
    const next = resizeTeams(map, settings, patch)
    adjust(next)
    setDraft({ ...draft, [key]: next })
    if (!touched.includes(key)) setTouched([...touched, key])
  }
  function create() {
    if (!ok) return
    for (const id of touched)
      save('settings:' + id, { runners: draft[id].runners, hunters: draft[id].hunters })
    go({ map, settings, humans: valid, seed: seed === '' ? newSeed() : Number(seed) })
  }

  return (
    <main className="launch-page" aria-label="新对局">
      <img className="launch-sky" src={asset(cityScene(key).file)} alt="" />
      <header>
        <button ref={back} className="metal-btn launch-return" onClick={close}>
          <ArrowLeft size={18} />
          返回
        </button>
        <h1>新对局</h1>
        <small>MATCH SETUP</small>
        <span className="crew-summary">
          <UsersRound size={17} />
          {valid.length ? valid.length + ' 名玩家' : '观战'}　/　{list.length - valid.length} 名电脑
        </span>
      </header>
      <div className="match-config">
        <section className="network-pane">
          <h2>
            <MapPin size={20} />
            {map.title}
            <span>
              {scaleOf(map)} · {modes[mode].name}
            </span>
          </h2>
          {drops ? <DropTable map={map} /> : <NetworkChart map={map} miniature />}
          <div className="launch-figures">
            <span>
              <Waypoints />
              {Object.keys(map.stations).length} 站
            </span>
            <span>
              <Dices />
              {settings.runnerDie} / {settings.hunterDie} 点
            </span>
            <span>
              <Radio />
              {settings.rounds} 轮
            </span>
            <DropToggle open={drops} toggle={() => showDrops(!drops)} />
          </div>
          {!drops && <p>{modes[mode].desc}</p>}
        </section>
        <section className="setup crew-config">
          <div className="row setup-heading">
            <h3>
              {map.title} · {modes[mode].name}
            </h3>
            <div className="segments">
              {(['runner', 'hunter', 'local', 'watch'] as const).map((mode, i) => (
                <button
                  key={mode}
                  className={
                    (i < 2 && valid.length === 1 && valid[0].startsWith(mode)) ||
                    (i === 2 && allLocal) ||
                    (i === 3 && valid.length === 0)
                      ? 'on'
                      : ''
                  }
                  onClick={() => setHumans(i === 3 ? [] : i === 2 ? shared : [mode + '1'])}
                >
                  {mode === 'runner' || mode === 'hunter' ? (
                    <FactionMark side={mode} />
                  ) : mode === 'local' ? (
                    <UsersRound />
                  ) : (
                    <Bot />
                  )}
                  {['夜渡盟', '巡轨署', '同屏轮流', '全 AI'][i]}
                </button>
              ))}
            </div>
          </div>
          {list.length > valid.length && (
            <div className="seat-engine">
              <Bot size={17} />
              <span>
                {computer.remote
                  ? 'DeepSeek · 使用 API 额度'
                  : computer.available === null
                    ? '正在检查连接'
                    : '本地算法 · 离线决策'}
              </span>
              {computer.available && (
                <button className="link-btn" onClick={() => computer.change(!computer.remote)}>
                  {computer.remote ? '切换本地' : '切换 DeepSeek'}
                </button>
              )}
            </div>
          )}
          <div className="team-counts">
            <div className="count-tools">
              <div role="group" aria-label="夜渡盟人数">
                <span>夜渡盟</span>
                {runnerCounts.map((n) => (
                  <button
                    key={n}
                    aria-label={n + ' 名夜渡盟特员'}
                    aria-pressed={settings.runners === n}
                    disabled={!combinations.some((c) => c.runners === n)}
                    onClick={() => change({ runners: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <div role="group" aria-label="巡轨署人数">
                <span>巡轨署</span>
                {hunterCounts.map((n) => (
                  <button
                    key={n}
                    aria-label={n + ' 名巡轨署特员'}
                    aria-pressed={settings.hunters === n}
                    disabled={!ratio.choices.includes(n)}
                    onClick={() => change({ hunters: n })}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
            <div className="count-advice" aria-live="polite">
              <strong>
                夜渡 {settings.runners} · 巡轨 {settings.hunters}
              </strong>
              <span>
                撤离 {ratio.win} 人获胜{ratio.draw ? '，' + ratio.draw + ' 人平局' : ''}
              </span>
              <span>{settings.gates} 个出口</span>
              <span>
                {combinations.length === 1
                  ? '本图固定人数'
                  : '建议配 ' +
                    (ratio.min === ratio.max ? ratio.min : ratio.min + '–' + ratio.max) +
                    ' 名巡轨署特员'}
              </span>
            </div>
            {ratio.challenge && (
              <div className="count-warning" role="status">
                <span>挑战组合 · 巡轨署有更多人手封路，扫描次数仍由全队共享。</span>
                <button className="link-btn" onClick={() => change({ hunters: suggestion })}>
                  调整至 {suggestion} 人
                </button>
              </div>
            )}
          </div>
          {combinations.length > 1 && (
            <div className="crew-restore">
              <span>
                推荐夜渡 {map.settings.runners} · 巡轨 {map.settings.hunters}　/　共 {combinations.length}{' '}
                种人数搭配
              </span>
              <button
                className="link-btn"
                onClick={() => change({ runners: map.settings.runners, hunters: map.settings.hunters })}
              >
                <RotateCcw size={13} />
                推荐人数
              </button>
            </div>
          )}
          <div className="public-seats">
            {(['runner', 'hunter'] as const).map((side) => (
              <section key={side} data-force={side}>
                <h4 style={{ color: teamColor[side] }}>
                  <FactionMark side={side} /> {teamName[side]} · {side === 'runner' ? '中心撤离' : '外围拦截'}{' '}
                  <span> · 已有 {pool(side, owned).length} 人</span>
                </h4>
                {list
                  .filter((p) => p.side === side)
                  .map((p) => {
                    const manual = valid.includes(p.id)
                    return (
                      <button
                        key={p.id}
                        aria-pressed={manual}
                        disabled={
                          !manual &&
                          valid.filter((id) => id.startsWith(side)).length >= pool(side, owned).length
                        }
                        onClick={() => setHumans(manual ? valid.filter((n) => n !== p.id) : [...valid, p.id])}
                      >
                        <span>
                          {teamName[side]} {p.index + 1}
                        </span>
                        <b>
                          {manual ? <UserRound size={15} /> : <Bot size={16} />}
                          {manual ? '玩家' : '电脑'}
                        </b>
                      </button>
                    )
                  })}
              </section>
            ))}
          </div>

          <p className="note">点击席位切换玩家与电脑。每名玩家需拥有一名不同的本阵营特员。</p>
          <PreviewCommission map={map} humans={valid} tickets={tickets} request={request} />
          <details className="seed-setting">
            <summary>指定开局种子</summary>
            <input
              placeholder="默认随机"
              inputMode="numeric"
              value={seed}
              aria-label="开局种子"
              onChange={(e) => setSeed(e.target.value)}
            />
            <span>{ok ? '相同种子复现公共站点和出生候选名单' : '请输入 0 到 4294967295 的整数'}</span>
          </details>
        </section>
      </div>
      <footer>
        <span>
          <UsersRound size={18} />
          {!valid.length
            ? '观战不发放结算奖励'
            : valid.length < list.length
              ? '玩家先选站，电脑随后部署'
              : '席位确认后，双方分别部署'}
        </span>
        <button className="signal-btn" onClick={create} disabled={!ok}>
          {valid.length ? '进入盲选' : '开始观战'}
          <ArrowRight size={20} />
        </button>
      </footer>
    </main>
  )
}
