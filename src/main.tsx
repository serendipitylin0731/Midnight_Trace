import { fitHumans } from './game/availability'
import { MatchClock } from './ui/matchTime'
import { turnDelay } from './pace'
import { acknowledge } from './ui/actionFacts'
import { recordTrip } from './ui/review'
import { MatchSettingsButton, MatchTable } from './ui/MatchTable'
import { PawnPainter, SharedPainter } from './ui/paintPawns'
import { highlight, type Alert } from './ui/alerts'
import { useDialogOpen } from './ui/dialogs'
import { tripForView, type Clip } from './ui/motion'
import { Showcase } from './ui/Showcase'
import { Result, PassportBook } from './ui/Outcome'
import { useProfile } from './ui/hub/useProfile'
import { Attendance } from './ui/hub/Attendance'
import { LobbyAward, RewardDialog } from './ui/hub/RewardDialog'
import type { Award } from './ui/hub/rewards'
import { Costumes } from './ui/Look'
import { byId } from './ui/hub/collection'
import { unclaimed } from './ui/hub/progress'
import { contracts } from './ui/contracts'
import { Scan, Receipt, CounterIntel } from './ui/Scan'
import { Blind } from './ui/Blind'
import { useComputer, remoteJob, failureText } from './ui/computer'
import { Lobby } from './ui/Lobby'
import type { ScanOrder, ScanReport } from './game/intel'
import { Dispatch } from './ui/Dispatch'
import { startStage } from './ui/hub/endgame'
import { FieldLesson, practices } from './ui/hub/FieldLesson'
import { StageTracker } from './ui/hub/Story'
import { Tutorial } from './ui/hub/Tutorial'
import { validStage, tutorialParts, type Stage } from './ui/hub/campaign'
import { boards } from './maps/catalog'
import { Encounter } from './ui/Encounter'
import { decide } from './game/engine'
import { CharacterTraits } from './ui/Loadout'
import { CurrentEffects } from './ui/TurnDetails'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { ChevronRight, ArrowRight, LockKeyhole } from 'lucide-react'
import { probe, legalMoves, move, roll, useCard, discardCard, castSkill, visiblePlayers } from './game/engine'
import { clearRouteCache, createAgents, takeTurn } from './game/ai'
import type { Intent, Memories } from './game/strategy/memory'
import { network } from './game/rail'
import { clearLayout } from './ui/layout'
import { clearSearchIndex } from './ui/lineIndex'
import type { GameState, CardId, Move } from './game/types'
import { lineName } from './maps/catalog'
import { Destinations } from './ui/Destinations'
import { MapLegend } from './ui/MapLegend'
import { Setup } from './ui/Setup'
import { MapDrawer } from './ui/Atlas'
import { Dialog, Face, UnitName, LogList, teamName, teamColor } from './ui/shared'
import { type Session, type Preparation, newSeed, save, read, lobbySession, personalLogs } from './ui/session'
import { hasStarted, rememberResult, type Recent } from './ui/recent'
import { sound } from './ui/sfx'
import { useTheme, Mixer } from './ui/Mixer'
import './style.css'
import './ui/hub/chrome.css'
import { SizeCover, useSmallDesktop } from './ui/Desktop'
import { loadPage, useTravelling } from './ui/transit'
import './ui/phone.css'
import './ui/controls.css'
import './ui/briefing.css'
import './ui/cursors.css'

document.documentElement.toggleAttribute('data-native-cursor', read<boolean>('native-cursor', false) === true)

function App() {
  const career = useProfile()
  const small = useSmallDesktop()
  return (
    <Costumes.Provider value={career.profile.items.skins}>
      <GameView career={career} constrained={small} />
      {small && <SizeCover />}
    </Costumes.Provider>
  )
}
function GameView({ career, constrained }: { career: ReturnType<typeof useProfile>; constrained: boolean }) {
  const loading = useTravelling()
  const [session, setSession] = useState(lobbySession)
  const [home, setHome] = useState(true)
  const [nextCity, chooseCity] = useState(() => {
    const saved = read('lobby-map', '')
    return boards.some((b) => b.id === saved) ? saved : session.board
  })
  useEffect(() => {
    save('lobby-map', nextCity)
  }, [nextCity])
  // Only a confirmed choice is persisted or used to start a match.
  const [mapDraft, previewMap] = useState<string>()
  const [mapScreen, setMapScreen] = useState<HTMLCanvasElement | null>(null)
  const [lesson, setLesson] = useState<number>()
  const [earned, markEarned] = useState<{ id?: string; award: Award }>()
  const challenge = validStage(session)
  const [practice, train] = useState(false)
  const [landing, land] = useState<'hall' | 'tasks' | 'story'>('hall')
  const [brief, setBrief] = useState<Preparation | null>(null)
  const boardSeed = brief?.seed ?? (home ? null : session.seed)
  const painter = useMemo(() => (boardSeed === null ? null : new PawnPainter()), [boardSeed])
  useEffect(() => () => painter?.close(), [painter])
  useEffect(() => {
    if (brief)
      painter?.prepare({
        role: 'swift',
        side: 'runner',
        color: teamColor.runner,
        angle: 0,
        time: 0,
        moving: false,
      })
  }, [brief, painter])
  const [receipt, setReceipt] = useState<ScanReport | null>(null)
  const [recent, setRecent] = useState<Recent[]>([])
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
  const [hidden, hide] = useState(document.hidden)
  const away = hidden || constrained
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
  const [trouble, setTrouble] = useState('')
  const timing =
    !loading &&
    !trouble &&
    !blocked &&
    (hasStarted(session) || rolling || !human) &&
    !s.winner &&
    !away &&
    !pass &&
    !paused &&
    !['setup', 'resign', 'maps', 'atlas', 'passport', 'sound', 'stage'].includes(modal) &&
    !modal.startsWith('contract:')
  useLayoutEffect(() => {
    clock.set(timing, performance.now())
    return () => clock.set(false, performance.now())
  }, [clock, timing])
  const moves = useMemo(() => (human ? legalMoves(s) : []), [human, s])
  const computer = useComputer()
  const live = computer.remote && !blocked && !human && !s.winner
  // Private, per-match notebooks. Even replaying the same seed starts fresh.
  const seats = useMemo(() => {
    const memories: Memories = {}
    const agents = createAgents(s, memories)
    return { agents, memories }
  }, [revision, s.map, s.settings])
  const job = useMemo(() => (live ? remoteJob(s, seats.memories[active.id]) : null), [live, s, seats])
  useEffect(() => {
    setTrouble('')
    return job?.cancel
  }, [job])
  const agents = seats.agents
  const entries = personalLogs(s, viewer)
  const info = s.players.find((p) => modal === 'player:' + p.id)
  const visible = visiblePlayers(s, player.side)
  const timer = useRef<number>(0)
  const close = () => show('')
  const closeMap = () => {
    previewMap(undefined)
    close()
  }
  const openSettings = () => show('sound')
  const returnHome = () => loadPage('hall', () => returnToLobby('hall'))
  function returnToLobby(destination: 'hall' | 'tasks' | 'story') {
    close()
    clearTimeout(timer.current)
    setRolling(false)
    setPaused(false)
    select(null)
    playClip(null)
    setReceipt(null)
    tell(null)
    spot(false)
    if (!home && !session.stage) chooseCity(session.board)
    setLesson(undefined)
    land(destination)
    setHome(true)
    apply({ type: 'refresh' })
  }
  function beginStage(t: Stage, role: string, skill: string, seed = newSeed()) {
    loadPage('stage', () => {
      const { before, next } = apply({ type: 'enterStage', id: t.id, role })
      if (next.staminaFullAt === before.staminaFullAt) return
      land('story')
      start(startStage(t, role, next.heroes.units, seed, skill))
    })
  }
  function prepare(t: Preparation) {
    loadPage(t.humans.length ? 'brief' : 'match', () => {
      setBrief({ ...t, humans: fitHumans(t.settings, t.humans, profile.heroes.units) })
      close()
      setRolling(false)
    })
  }
  function start(next: Session) {
    setHome(false)
    if (!next.stage) chooseCity(next.board)
    setBrief(null)
    setReceipt(null)
    setRecent(rememberResult(recent, session))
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
    train(!!next.stage && !!practices[next.stage] && !profile.story.flags[next.stage])
    select(null)
    show(next.s.pending ? 'event' : '')
    setPaused(false)
    setRolling(false)
    tell(null)
    spot(false)
    sound('go', enabled)
  }
  function again(repeat = false) {
    if (challenge) {
      const actor = s.players.find((p) => p.id === session.humans[0])!
      beginStage(challenge, actor.role, actor.ability, repeat ? session.seed : newSeed())
      return
    }
    const { runnerRoles, hunterRoles, abilities } = s.map.settings
    prepare({
      map: s.map,
      settings: { ...s.settings, runnerRoles, hunterRoles, abilities },
      humans,
      seed: repeat ? session.seed : newSeed(),
    })
  }
  function transition(next: GameState, step?: Move, intent?: Intent) {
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
    const history = recordTrip(session.history, s, next, step, intent)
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
      const award = watch ? undefined : apply({ type: 'settle', match: finished }).award
      markEarned(award ? { id: finished.runId, award } : undefined)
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
    if (next.phase === 'move') {
      // Keep the current camera. A selected route used the pre-scan budget.
      select(null)
      spot(false)
      tell(null)
      setSession({ ...session, s: next, history: recordTrip(session.history, s, next) })
    } else transition(next)
    sound('scan', enabled)
  }
  function confirm(m: Move) {
    if (!human || pass || blocked) return
    transition(move(s, m), m)
  }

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
  const inSettings = modal === 'sound'
  useEffect(() => {
    if (!rolling || inSettings) return
    const id = window.setTimeout(() => {
      setSession((g) => ({ ...g, s: roll(g.s) }))
      setRolling(false)
    }, 360)
    return () => clearTimeout(id)
  }, [rolling, inSettings])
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
    if (
      loading ||
      blocked ||
      human ||
      s.winner ||
      paused ||
      modal ||
      pass ||
      overlay ||
      away ||
      trouble ||
      computer.available === null
    )
      return
    let current = true
    const playing = () => current && !document.hidden && !document.querySelector('.veil')
    timer.current = window.setTimeout(
      async () => {
        if (!playing()) return
        if (!job) {
          const action = takeTurn(s, agents[active.id])
          transition(action.next, action.step, action.intent)
          return
        }
        let action
        try {
          action = await job.run(playing)
        } catch (error) {
          if (current) setTrouble(failureText(error))
          return
        }
        if (action && playing()) transition(action.next, action.step, action.intent)
      },
      turnDelay(watch, speed),
    )
    return () => {
      current = false
      clearTimeout(timer.current)
    }
  }, [
    s,
    loading,
    blocked,
    pass,
    modal,
    human,
    paused,
    agents,
    enabled,
    watch,
    speed,
    away,
    overlay,
    trouble,
    job,
    computer.available,
  ])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (away || blocked || e.repeat) return
      if (e.key === 'Escape') {
        if (modal) close()
        else if (document.querySelector('.veil'))
          document.querySelector<HTMLButtonElement>('.dialog-head .icon-btn')?.click()
        else if (
          e.defaultPrevented ||
          chosen ||
          document.querySelector('.board .station-pop, .board .layer-panel')
        )
          select(null)
        else if (!s.winner) openSettings()
        return
      }
      if (
        pass ||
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
  const setupPage =
    modal === 'setup' || modal.startsWith('setup:') || modal.startsWith('contract:') ? (
      <Setup
        computer={computer}
        owned={profile.heroes.units}
        session={session}
        initialCity={home ? nextCity : undefined}
        initialSide={modal === 'setup:hunter' ? 'hunter' : modal === 'setup:runner' ? 'runner' : undefined}
        go={prepare}
        close={() => show(!home && s.winner ? 'end' : '')}
        tickets={record.tickets}
        request={contracts.find((c) => modal === 'contract:' + c.id)}
      />
    ) : null
  if (setupPage && !home) return setupPage
  const settings = inSettings && (
    <Mixer
      career={home && lesson === undefined ? career : undefined}
      computer={computer}
      close={close}
      effects={enabled}
      theme={theme}
      toggleEffects={() => {
        setEnabled(!enabled)
        save('audio', !enabled)
        sound('select', !enabled)
      }}
      exit={
        lesson !== undefined || (!home && !s.winner)
          ? {
              leave: returnHome,
              hint:
                lesson !== undefined
                  ? '返回大厅，本节需重新练习。'
                  : watch
                    ? '结束观战，返回大厅。'
                    : challenge
                      ? '返回大厅，无奖励，已消耗的体力不返还。'
                      : '返回大厅，本局不结算、不发奖励。',
            }
          : undefined
      }
    />
  )
  if (lesson !== undefined)
    return (
      <>
        <Tutorial
          openSettings={openSettings}
          inSettings={inSettings}
          cleared={profile.story.lesson}
          units={profile.heroes.units}
          skin={profile.items.equipped.die}
          first={lesson}
          saved={profileSaved}
          apply={apply}
          enabled={enabled}
          close={() =>
            loadPage('story', () => {
              setLesson(undefined)
              land('story')
            })
          }
        />
        {settings}
      </>
    )
  if (brief)
    return (
      <Blind
        computer={computer}
        ticket={brief}
        units={profile.heroes.units}
        start={start}
        cancel={() => {
          if (brief.stage) {
            loadPage('story', () => {
              setBrief(null)
              if (!home) returnToLobby('story')
              else land('story')
            })
          } else {
            setBrief(null)
            show('setup')
          }
        }}
      />
    )
  const scanReport = receipt && <Receipt report={receipt} s={s} close={() => setReceipt(null)} />
  if (scanReport && s.phase !== 'move') return scanReport
  if (!home && pass)
    return (
      <>
        <div className="handover">
          <MatchSettingsButton open={openSettings} />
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
        </div>
        {settings}
      </>
    )
  return (
    <div className="game">
      {home ? (
        <Lobby
          hidden={!!setupPage}
          landing={landing}
          play={beginStage}
          tutorial={(part) => loadPage('training', () => setLesson(part))}
          show={show}
          suspended={overlay || away || (!!modal && !mapScreen)}
          enabled={enabled}
          profile={profile}
          saved={profileSaved}
          apply={apply}
          board={mapDraft ?? nextCity}
          mapScreen={mapScreen}
          replays={[session, ...recent.map((e) => e.match)].filter(
            (g) => g.s.winner && g.history?.steps.length,
          )}
        />
      ) : (
        <SharedPainter.Provider value={painter}>
          <MatchTable
            computer={computer}
            trouble={trouble}
            retry={() => setTrouble('')}
            dieSkin={byId[profile.items.equipped.die]}
            revision={revision}
            humans={humans}
            stage={challenge?.id}
            returnHome={returnHome}
            goal={goal}
            setGoal={setGoal}
            clip={clip}
            suspended={overlay || away || !!receipt}
            spotlight={spotlight}
            notice={notice}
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
            discard={(id) => {
              if (!human || pass || rolling || active.id !== viewer) return
              const next = discardCard(s, id)
              if (next === s) return
              setSession({ ...session, s: next })
              tell({
                kind: 'card',
                card: id,
                text: '已丢弃 · 手牌 ' + next.players[next.turn].hand.length + '/3',
              })
              sound('select', enabled)
            }}
            cast={() => activate(castSkill(s))}
            paused={paused}
            toggle={() => setPaused(!paused)}
          />
        </SharedPainter.Provider>
      )}
      {scanReport}
      {setupPage}
      {practice &&
        !home &&
        !modal &&
        !rolling &&
        human &&
        !clip &&
        s.phase === 'roll' &&
        challenge &&
        practices[challenge.id] &&
        s.round === s.settings.rounds - challenge.rounds + 1 && (
          <FieldLesson key={session.runId} session={session} show={show} close={() => train(false)} />
        )}
      {(modal === 'intel' || modal === 'listen') && player.side === 'hunter' && (
        <Scan
          initialKind={modal === 'listen' ? 'line' : 'focus'}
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
      {modal === 'maps' && (
        <MapDrawer
          record={record}
          current={nextCity}
          id={mapDraft ?? nextCity}
          select={previewMap}
          screen={setMapScreen}
          close={closeMap}
          confirm={(id) => {
            chooseCity(id)
            closeMap()
          }}
        />
      )}
      {modal === 'atlas' && <MapLegend state={s} close={close} />}
      {modal === 'resign' && !s.winner && !watch && (
        <Dialog title="确认投降" close={close}>
          <div className="scroll-inner">
            <p>
              结束本局，{teamName[player.side]}认输。本局无法获得奖励或推进主线。
              {challenge && '已消耗的体力不会返还。'}
            </p>
          </div>
          <div className="dialog-foot">
            <button className="secondary" onClick={close}>
              继续行动
            </button>
            <button
              className="primary"
              onClick={() => {
                clearTimeout(timer.current)
                setRolling(false)
                playClip(null)
                select(null)
                tell(null)
                markEarned(undefined)
                const finished: Session = {
                  ...clock.capture(session, performance.now()),
                  surrendered: player.side,
                  pass: false,
                  s: {
                    ...s,
                    phase: 'end',
                    pending: null,
                    winner: player.side === 'runner' ? 'hunter' : 'runner',
                    reason: teamName[player.side] + '投降',
                  },
                }
                setSession(finished)
                show('end')
              }}
            >
              确认投降
            </button>
          </div>
        </Dialog>
      )}
      {settings}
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
        <Dialog
          title={
            info.name +
            ' · ' +
            (humans.includes(info.id) ? '本地玩家' : computer.remote ? 'DeepSeek' : '本地算法')
          }
          close={close}
        >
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
                          ? s.sightings[info.id].origin
                            ? '从' + s.sightings[info.id].station + '出发 · 当前位置未知'
                            : '第 ' + s.sightings[info.id].round + ' 回合曾在' + s.sightings[info.id].station
                          : '位置未知'}
                </p>
              </div>
              <Showcase role={info.role} />
            </div>
            <div className="profile-text">
              {info.id === player.id && <CurrentEffects s={s} p={info} />}
              <CharacterTraits p={info} map={s.map} showBond={info.side === player.side || !!s.winner} />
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
      {home &&
        modal === 'calendar' &&
        (career.pending ? (
          <RewardDialog award={career.pending} close={career.dismiss} saved={profileSaved} />
        ) : (
          <Attendance profile={profile} apply={apply} board={nextCity} soundOn={enabled} close={close} />
        ))}
      {home && !modal && career.pending && (
        <LobbyAward award={career.pending} close={career.dismiss} saved={profileSaved} />
      )}
      {modal === 'end' &&
        s.winner &&
        (earned && earned.id === session.runId ? (
          <RewardDialog
            award={earned.award}
            close={() => markEarned(undefined)}
            saved={profileSaved}
            confirm="查看结算"
          />
        ) : (
          <Result
            staminaFullAt={profile.staminaFullAt}
            home={returnHome}
            tasks={() => returnToLobby('tasks')}
            backToStory={() => loadPage('story', () => returnToLobby('story'))}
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
        ))}
    </div>
  )
}
export function mount(root: HTMLElement) {
  createRoot(root).render(<App />)
}
