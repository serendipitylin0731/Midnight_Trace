import { MatchClock } from './ui/matchTime'
import { turnDelay } from './pace'
import { acknowledge } from './ui/actionFacts'
import { recordTrip } from './ui/review'
import { Announcement, DieThrow } from './ui/Feedback'
import { highlight, type Alert } from './ui/alerts'
import { useDialogOpen } from './ui/dialogs'
import { tripForView, type Clip } from './ui/motion'
import { Showcase } from './ui/Showcase'
import { Result, PassportBook } from './ui/Outcome'
import { useProfile } from './ui/hub/useProfile'
import { Costumes } from './ui/Look'
import { byId } from './ui/hub/collection'
import { unclaimed } from './ui/hub/progress'
import { contracts } from './ui/contracts'
import { Scan, Receipt, CounterIntel } from './ui/Scan'
import { Blind, spectate } from './ui/Blind'
import { Lobby } from './ui/Lobby'
import { Archive } from './ui/Archive'
import type { ScanOrder, ScanReport } from './game/intel'
import { Dispatch } from './ui/Dispatch'
import { StageTracker } from './ui/hub/Story'
import { Tutorial } from './ui/hub/Tutorial'
import { unlocked, validStage, type Stage } from './ui/hub/campaign'
import { boards, cityBoard, modes } from './maps/catalog'
import { Encounter } from './ui/Encounter'
import { decide } from './game/engine'
import { CharacterTraits } from './ui/Loadout'
import { asset } from './ui/assets'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ChevronDown,
  CircleHelp,
  Volume2,
  VolumeX,
  Plus,
  ChevronRight,
  Map as MapIcon,
  BookOpen,
  ArrowRight,
  LockKeyhole,
  House,
  Flag,
} from 'lucide-react'
import { probe, legalMoves, move, roll, useCard, castSkill, visiblePlayers } from './game/engine'
import { clearRouteCache, createAgents, takeTurn } from './game/ai'
import { network } from './game/rail'
import { clearLayout } from './ui/layout'
import { clearSearchIndex } from './ui/lineIndex'
import { roles } from './game/roles'
import type { GameState, CardId, Move } from './game/types'
import { lineName } from './maps/catalog'
import { Board } from './ui/Board'
import { Destinations } from './ui/Destinations'
import { Panel } from './ui/Panel'
import { Guide } from './ui/Guide'
import { Setup } from './ui/Setup'
import { Dialog, Face, UnitName, LogList, pad, teamName } from './ui/shared'
import {
  type Session,
  type Preparation,
  newSeed,
  save,
  read,
  restore,
  personalLogs,
  packSession,
  resumeSession,
  boardVisible,
  markBoard,
} from './ui/session'
import { hasStarted, park, readRecent, saveRecent, type Recent } from './ui/recent'
import { sound } from './ui/sfx'
import { useTheme, Mixer } from './ui/Mixer'
import './style.css'
import './ui/hub/chrome.css'
import { openLandscape } from './ui/phone'
import './ui/phone.css'

function App() {
  const career = useProfile()
  return (
    <Costumes.Provider value={career.profile.items.skins}>
      <GameView career={career} />
    </Costumes.Provider>
  )
}
function GameView({ career }: { career: ReturnType<typeof useProfile> }) {
  const [session, setSession] = useState(restore)
  const [home, setHome] = useState(() => Boolean(session.waiting) || !boardVisible())
  const [nextCity, chooseCity] = useState(() => {
    const saved = read('lobby-map', '')
    return boards.some((b) => b.id === saved) ? saved : session.board
  })
  useEffect(() => {
    save('lobby-map', nextCity)
  }, [nextCity])
  const [lesson, setLesson] = useState<number>()
  const challenge = validStage(session)
  const [landing, land] = useState<'hall' | 'tasks' | 'story'>('hall')
  const [brief, setBrief] = useState<Preparation | null>(null)
  const [receipt, setReceipt] = useState<ScanReport | null>(null)
  const [recent, setRecent] = useState(readRecent)
  const [recentSaved, setRecentSaved] = useState(true)
  const [currentSaved, setCurrentSaved] = useState(true)
  const { s, humans, viewer, pass } = session
  const [modal, show] = useState(home ? '' : s.phase === 'end' ? 'end' : s.pending ? 'event' : '')
  const { profile, saved: profileSaved, apply } = career
  const record = profile.record
  const [enabled, setEnabled] = useState(() => read<boolean>('audio', true) !== false)
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState(() => {
    const rate = read<number>('speed', 1)
    return [1, 2, 4].includes(rate) ? rate : 1
  })
  const [revision, bump] = useState(0)
  const [clip, playClip] = useState<Clip | null>(null)
  const [away, hide] = useState(document.hidden)
  const theme = useTheme(away)
  const overlay = useDialogOpen()
  useEffect(() => {
    const changed = () => hide(document.hidden)
    document.addEventListener('visibilitychange', changed)
    return () => document.removeEventListener('visibilitychange', changed)
  }, [])
  const [rolling, setRolling] = useState(false)
  const [chosen, select] = useState<Move | null>(null)
  // Keep one private waypoint per seat when the device changes hands.
  const [goals, setGoals] = useState<Record<string, string>>({})
  const goal = goals[viewer] ?? ''
  const setGoal = (name: string) =>
    setGoals((saved) => (saved[viewer] === name ? saved : { ...saved, [viewer]: name }))
  const [notice, tell] = useState<Alert | null>(null)
  const [spotlight, spot] = useState(false)
  const player = s.players.find((p) => p.id === viewer)!
  const active = s.players[s.turn]
  const watch = humans.length === 0,
    human = !s.winner && humans.includes(active.id)
  const clock = useMemo(() => new MatchClock(session.elapsedMs), [revision])
  const blocked = !!(home || brief || receipt)
  const timing =
    !blocked &&
    (hasStarted(session) || rolling || !human) &&
    !s.winner &&
    !away &&
    !pass &&
    !paused &&
    !['setup', 'guide', 'atlas', 'passport', 'sound', 'stage'].includes(modal) &&
    !modal.startsWith('contract:')
  useLayoutEffect(() => {
    clock.set(timing, performance.now())
    return () => clock.set(false, performance.now())
  }, [clock, timing])
  const moves = useMemo(() => (human ? legalMoves(s) : []), [human, s])
  const agents = useMemo(() => createAgents(s), [session.seed, s.map, s.settings])
  const entries = personalLogs(s, viewer)
  const info = s.players.find((p) => modal === 'player:' + p.id)
  const visible = visiblePlayers(s, player.side)
  const timer = useRef<number>(0)
  const close = () => show('')
  const returnHome = () => leaveBoard('hall')
  function leaveBoard(destination: 'hall' | 'tasks' | 'story') {
    if (rolling) return
    close()
    clearTimeout(timer.current)
    playClip(null)
    setReceipt(null)
    tell(null)
    spot(false)
    const suspended = { ...clock.capture(session, performance.now()), pass: humans.length > 1 && !s.winner }
    setSession(suspended)
    setCurrentSaved(save('current', packSession(suspended)))
    chooseCity(session.board)
    markBoard(false)
    land(destination)
    setHome(true)
    apply({ type: 'refresh' })
  }
  function returnToGame() {
    if (session.waiting) return
    markBoard(true)
    setHome(false)
    show(s.winner ? 'end' : s.pending ? 'event' : '')
  }
  function storeRecent(entries: Recent[]) {
    if (entries === recent) return
    setRecent(entries)
    setRecentSaved(saveRecent(entries))
  }
  function continueRecent(entry: Recent) {
    if (!recent.includes(entry) || entry.match.s.winner) return
    const next = resumeSession(entry.match)
    if (next) start(next, entry)
  }
  function beginStage(t: Stage) {
    if (!unlocked(profile.story, t)) return
    const map = cityBoard(t.city)
    land('story')
    prepare({ stage: t.id, map, settings: map.settings, humans: [t.side + '1'], seed: newSeed() })
  }
  function prepare(t: Preparation) {
    if (!t.humans.length) {
      start(spectate(t, profile.heroes.units))
      return
    }
    setBrief(t)
    close()
    setRolling(false)
  }
  function start(next: Session, taking?: Recent) {
    markBoard(true)
    setHome(false)
    chooseCity(next.board)
    setBrief(null)
    setReceipt(null)
    storeRecent(park(recent, clock.capture(session, performance.now()), taking))
    // Board objects live in the catalogue for the entire page lifetime.
    // A suspended match needs its state, not the searches of every AI turn.
    clearRouteCache(s.map)
    if (s.map !== next.s.map) {
      network(s.map).distances.clear()
      clearLayout(s.map)
      clearSearchIndex(s.map)
    }
    bump((r) => r + 1)
    playClip(null)
    setGoals({})
    setSession(next)
    select(null)
    show(next.s.pending ? 'event' : '')
    setPaused(false)
    setRolling(false)
    tell(null)
    spot(false)
    sound('go', enabled)
  }
  function again(repeat = false) {
    const { runnerRoles, hunterRoles, abilities } = s.map.settings
    prepare({
      stage: challenge?.id,
      map: s.map,
      settings: { ...s.settings, runnerRoles, hunterRoles, abilities },
      humans,
      seed: repeat ? session.seed : newSeed(),
    })
  }
  function transition(next: GameState, step?: Move) {
    const actor = next.players[next.turn]
    const id = humans.includes(actor.id) && !next.winner ? actor.id : viewer
    const handover = id !== viewer && humans.length > 1
    const action =
      handover || !step ? null : tripForView(s, next, step, player.side, human ? 1 : speed, viewer)
    playClip(action)
    const event = highlight(s, next, player)
    spot(false)
    if (goal && goal === next.players.find((p) => p.id === viewer)?.station) setGoal('')
    if (handover) tell(null)
    else if (event) tell(event)
    const history = recordTrip(session.history, s, next, step)
    const finished = {
      ...clock.capture(session, performance.now()),
      s: next,
      viewer: id,
      pass: handover,
      history,
    }
    setSession(finished)
    select(null)
    sound(next.winner ? 'end' : event ? 'card' : 'go', enabled)
    if (next.winner) {
      if (!watch) apply({ type: 'settle', match: finished })
      show(action && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'finishing' : 'end')
    } else if (next.pending) show('event')
  }
  function activate(next: GameState) {
    if (!human || pass || next === s) return
    setSession({ ...session, s: next })
    spot(false)
    tell(acknowledge(s, next, viewer))
    sound('card', enabled)
    select(null)
  }
  function throwDie() {
    if (!human || s.phase !== 'roll' || rolling) return
    setRolling(true)
    tell(null)
    spot(true)
    sound('roll', enabled)
  }
  function scan(order: ScanOrder) {
    if (!human || pass || player.side !== 'hunter' || active !== player) return
    const next = probe(s, order)
    if (next === s) return
    close()
    setReceipt(next.intel.reports.at(-1)!)
    transition(next)
    sound('scan', enabled)
  }
  function confirm(m: Move) {
    if (!human || pass || blocked) return
    transition(move(s, m), m)
  }
  useEffect(() => {
    if (session.waiting || home) return
    const persist = () => save('current', packSession(clock.capture(session, performance.now())))
    setCurrentSaved(persist())
    if (!timing) return
    window.addEventListener('pagehide', persist)
    return () => window.removeEventListener('pagehide', persist)
  }, [session, clock, timing, home])
  useEffect(() => {
    if (modal !== 'finishing') return
    const delay = window.setTimeout(() => show('end'), (clip?.duration ?? 0) + 320)
    return () => clearTimeout(delay)
  }, [modal, clip])
  useEffect(() => {
    if (!clip) return
    const clear = window.setTimeout(() => playClip(null), clip.duration + 680)
    return () => clearTimeout(clear)
  }, [clip])
  useEffect(() => {
    if (!rolling) return
    const id = window.setTimeout(() => {
      setSession((g) => ({ ...g, s: roll(g.s) }))
      setRolling(false)
    }, 360)
    return () => clearTimeout(id)
  }, [rolling])
  useEffect(() => {
    if (!spotlight || rolling) return
    const id = window.setTimeout(() => spot(false), 780)
    return () => clearTimeout(id)
  }, [spotlight, rolling])
  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => tell(null), 2450)
    return () => clearTimeout(id)
  }, [notice])
  useEffect(() => {
    if (blocked || human || s.winner || paused || modal || pass || overlay || away) return
    const bot = agents[active.id]
    timer.current = window.setTimeout(
      () => {
        if (document.hidden || document.querySelector('.veil')) return
        const action = takeTurn(s, bot)
        transition(action.next, action.step)
      },
      turnDelay(watch, speed),
    )
    return () => clearTimeout(timer.current)
  }, [s, blocked, pass, modal, human, paused, agents, enabled, watch, speed, away, overlay])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (blocked || pass || e.repeat) return
      if (e.key === 'Escape') {
        if (modal) close()
        else if (document.querySelector('.veil'))
          document.querySelector<HTMLButtonElement>('.dialog-head .icon-btn')?.click()
        else select(null)
        return
      }
      if (
        modal ||
        document.querySelector('.veil') ||
        !human ||
        (e.target instanceof Element && e.target.closest('button,input,select,textarea'))
      )
        return
      if (e.code === 'Space' && s.phase === 'roll') {
        e.preventDefault()
        throwDie()
      }
      if (e.code === 'Enter' && chosen) {
        e.preventDefault()
        confirm(chosen)
      }
    }
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  })
  if (lesson !== undefined)
    return (
      <div className="game">
        <Tutorial
          skin={profile.items.equipped.die}
          first={lesson}
          apply={apply}
          enabled={enabled}
          close={() => {
            setLesson(undefined)
            land('story')
          }}
        />
      </div>
    )
  if (brief)
    return (
      <Blind
        ticket={brief}
        units={profile.heroes.units}
        start={start}
        cancel={() => {
          setBrief(null)
          if (brief.stage) {
            if (!home) leaveBoard('story')
            else land('story')
          } else show('setup')
        }}
      />
    )
  if (receipt) return <Receipt report={receipt} s={s} close={() => setReceipt(null)} />
  if (!home && pass)
    return (
      <div className="handover">
        <LockKeyhole size={24} />
        <h3>第 {s.round} 回合 · 请交给下一位玩家</h3>
        <Face id={player.role} />
        <h1>
          <UnitName player={player} />
        </h1>
        <p>{player.name}　·　准备好后，独自查看自己的手牌和地图。</p>
        <button className="primary" onClick={() => setSession({ ...session, pass: false })}>
          进入我的回合 <ArrowRight size={17} />
        </button>
        <button className="link-btn" onClick={returnHome}>
          返回大厅
        </button>
      </div>
    )
  return (
    <div className="game">
      {home ? (
        <Lobby
          landing={landing}
          play={beginStage}
          tutorial={setLesson}
          show={show}
          suspended={overlay || away}
          enabled={enabled}
          profile={profile}
          saved={profileSaved && recentSaved && currentSaved}
          apply={apply}
          board={nextCity}
          chooseCity={chooseCity}
          active={session.waiting ? undefined : { city: s.map.title, round: s.round, ended: !!s.winner }}
          replays={[session, ...recent.map((e) => e.match)].filter(
            (g) => g.s.winner && g.history?.steps.length,
          )}
          resume={returnToGame}
        />
      ) : (
        <>
          <header>
            <button
              type="button"
              className="brand home-brand"
              disabled={rolling}
              onClick={returnHome}
              aria-label="返回大厅"
              title="保存进度并返回大厅"
            >
              <img src={asset('mark.svg')} alt="" />
              <span className="back-symbol">
                <House size={17} />
                大厅
              </span>
              <div>
                地铁追逃<small>‹ 返回大厅</small>
              </div>
            </button>
            <span className="divider" />
            {challenge ? (
              <button
                className="city story-hud"
                onClick={() => show('stage')}
                title="查看主线目标"
                aria-label="主线目标"
              >
                <Flag size={17} />
                主线 {challenge.id}
                <span>· {s.map.title}</span>
                <ChevronDown size={14} />
              </button>
            ) : (
              <button className="city" onClick={() => show('setup')} title="切换地图">
                <MapIcon size={17} />
                {s.map.title}
                <span>· {modes[s.map.mode ?? 'full'].name}</span>
                <ChevronDown size={14} />
              </button>
            )}
            <div className="timeline">
              <button className="round" onClick={() => show('roster')}>
                回合 <strong>{pad(s.round)}</strong>
                <span>/ {pad(s.settings.rounds)}</span>
                <ChevronDown size={13} />
              </button>
              <div className={'order' + (s.players.length > 5 ? ' many' : '')}>
                {s.players.map((p, i) => (
                  <div className="row" key={p.id}>
                    {i > 0 && <ChevronRight size={14} />}
                    <button
                      aria-label={roles[p.role].name + ' 角色信息'}
                      title={
                        p.name + ' · ' + roles[p.role].name + (humans.includes(p.id) ? '（玩家）' : '（AI）')
                      }
                      className={
                        'portrait ' +
                        p.side +
                        (active.id === p.id ? ' current' : '') +
                        (p.captured ? ' out' : p.escaped ? ' safe' : '')
                      }
                      onClick={() => show('player:' + p.id)}
                    >
                      <Face id={p.role} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
            <nav>
              <button
                className="icon-btn sound-btn"
                aria-label="声音设置"
                title="配乐与音效"
                onClick={() => show('sound')}
              >
                {enabled || (theme.music && theme.volume > 0) ? <Volume2 size={20} /> : <VolumeX size={20} />}
              </button>
              <button
                className="icon-btn book-btn"
                title="城市护照"
                aria-label="城市护照"
                onClick={() => show('passport')}
              >
                <BookOpen size={19} />
              </button>
              <button className="guide-btn" aria-label="玩法指南" onClick={() => show('guide')}>
                <CircleHelp size={18} />
                <span>玩法指南</span>
              </button>
              <button className="new-btn" onClick={() => show('setup')}>
                <Plus size={17} />
                新对局
              </button>
            </nav>
          </header>
          <div className="workspace">
            <Board
              goal={goal}
              setGoal={setGoal}
              key={revision + viewer}
              clip={clip}
              suspended={overlay || away}
              state={s}
              side={player.side}
              focus={player}
              human={human}
              moves={moves}
              chosen={chosen}
              select={select}
              confirm={confirm}
              openRules={() => show('atlas')}
              dispatch={() => show('dispatch')}
              intel={() => show('intel')}
            >
              {spotlight && human && !overlay && !chosen && !s.usedCard && (
                <DieThrow
                  skin={byId[profile.items.equipped.die]}
                  die={rolling ? 0 : s.die}
                  max={player.side === 'runner' ? s.settings.runnerDie : s.settings.hunterDie}
                />
              )}
              {notice && !s.winner && !overlay && <Announcement info={notice} key={notice.text} />}
            </Board>
            <Panel
              dieSkin={byId[profile.items.equipped.die]}
              key={revision + viewer + s.turn}
              speed={speed}
              faster={() => {
                const n = speed === 4 ? 1 : speed * 2
                setSpeed(n)
                save('speed', n)
              }}
              s={s}
              player={player}
              human={human}
              entries={entries}
              moves={moves}
              chosen={chosen}
              select={select}
              confirm={confirm}
              throwDie={throwDie}
              rolling={rolling}
              show={show}
              card={(id) => activate(useCard(s, id))}
              cast={() => activate(castSkill(s))}
              scan={() => show('intel')}
              watch={watch}
              paused={paused}
              toggle={() => setPaused(!paused)}
            />
          </div>
        </>
      )}
      {modal === 'intel' && player.side === 'hunter' && (
        <Scan
          send={scan}
          s={s}
          p={player}
          close={close}
          choose={(n) => {
            setGoal(n)
            select(null)
            close()
          }}
        />
      )}
      {modal === 'intel' && player.side === 'runner' && (
        <CounterIntel
          s={s}
          p={player}
          close={close}
          choose={(n) => {
            setGoal(n)
            select(null)
            close()
          }}
        />
      )}
      {modal === 'dispatch' && (
        <Dispatch
          s={s}
          close={close}
          routes={() => show('destinations')}
          choose={(n) => {
            setGoal(n)
            select(null)
            close()
          }}
        />
      )}
      {modal === 'destinations' && (
        <Destinations
          state={s}
          p={player}
          history={session.history}
          tickets={watch ? undefined : record.tickets}
          close={close}
          choose={(n) => {
            setGoal(n)
            select(null)
            close()
          }}
        />
      )}
      {(modal === 'setup' || modal.startsWith('setup:') || modal.startsWith('contract:')) && (
        <Setup
          session={session}
          initialCity={home ? nextCity : undefined}
          selectCity={home ? chooseCity : undefined}
          initialSide={modal === 'setup:hunter' ? 'hunter' : modal === 'setup:runner' ? 'runner' : undefined}
          history={{
            recent,
            saved: recentSaved && currentSaved,
            remove: (entry) => storeRecent(recent.filter((t) => t !== entry)),
            resume: continueRecent,
          }}
          go={prepare}
          close={close}
          tickets={record.tickets}
          request={contracts.find((c) => modal === 'contract:' + c.id)}
        />
      )}
      {modal === 'archive' && (
        <Archive
          backLabel="返回大厅"
          recent={recent}
          saved={recentSaved && currentSaved}
          remove={(entry) => storeRecent(recent.filter((t) => t !== entry))}
          resume={continueRecent}
          close={close}
        />
      )}
      {(modal === 'guide' || modal === 'atlas') && (
        <Guide atlas={modal === 'atlas'} state={s} preview={home ? nextCity : undefined} close={close} />
      )}
      {modal === 'sound' && (
        <Mixer
          close={close}
          effects={enabled}
          theme={theme}
          toggleEffects={() => {
            setEnabled(!enabled)
            save('audio', !enabled)
            sound('select', !enabled)
          }}
        />
      )}
      {modal === 'log' && (
        <Dialog title="对局动态" close={close}>
          <div className="scroll-inner">
            <LogList entries={entries} state={s} />
          </div>
        </Dialog>
      )}
      {modal === 'roster' && (
        <Dialog title="行动顺序" close={close}>
          <div className="scroll-inner roster">
            {s.players.map((p) => (
              <button key={p.id} onClick={() => show('player:' + p.id)}>
                <Face id={p.role} />
                <UnitName player={p} />
                <span>
                  {p.name} · {humans.includes(p.id) ? '玩家' : 'AI'}
                </span>
                {p.captured ? '被捕' : p.escaped ? '已撤离' : p === active ? '行动中' : ''}
                <ChevronRight size={16} />
              </button>
            ))}
          </div>
        </Dialog>
      )}
      {human && modal === 'event' && s.pending && (
        <Encounter
          s={s}
          close={close}
          onChoose={(i) => {
            close()
            transition(decide(s, i))
          }}
        />
      )}
      {info && (
        <Dialog title={info.name + ' · ' + (humans.includes(info.id) ? '本地玩家' : '独立 AI')} close={close}>
          <div className="scroll-inner profile-scroll">
            <div className="profile">
              <Face id={info.role} />
              <div>
                <h2>
                  <UnitName player={info} />
                </h2>
                <p>
                  {info.escaped
                    ? '已撤离 · ' + info.station
                    : info.captured
                      ? '已被抓获'
                      : visible.some((p) => p.id === info.id)
                        ? info.station + (info.line ? ' · ' + lineName(info.line, s.map) : ' · 尚未选线')
                        : s.sightings[info.id]
                          ? '第 ' + s.sightings[info.id].round + ' 回合曾在' + s.sightings[info.id].station
                          : '位置未知'}
                </p>
              </div>
              <Showcase role={info.role} />
            </div>
            <div className="profile-text">
              <CharacterTraits p={info} map={s.map} />
              {watch && (
                <button
                  className="primary"
                  onClick={() => {
                    setGoal('')
                    playClip(null)
                    tell(null)
                    setSession({ ...session, viewer: info.id })
                    close()
                  }}
                >
                  切换观战视角
                </button>
              )}
            </div>
          </div>
        </Dialog>
      )}
      {modal === 'passport' && (
        <PassportBook
          record={record}
          play={(id) => show('contract:' + id)}
          close={() => show(s.winner && !home ? 'end' : '')}
        />
      )}
      {modal === 'stage' && challenge && <StageTracker session={session} close={close} />}
      {modal === 'end' && s.winner && (
        <Result
          home={returnHome}
          tasks={() => leaveBoard('tasks')}
          backToStory={() => leaveBoard('story')}
          reward={profile.matches.find((m) => m.id === session.runId)}
          ready={unclaimed(profile).length}
          recent={recent}
          session={session}
          passport={record}
          close={close}
          setup={() => show('setup')}
          again={again}
          openBook={() => show('passport')}
        />
      )}
    </div>
  )
}
const root = document.getElementById('root')!
if (!openLandscape(root)) createRoot(root).render(<App />)
