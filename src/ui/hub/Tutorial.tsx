import {
  startTransition,
  useEffect,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import type { PaneSize } from '../camera'
import { PawnPainter, SharedPainter } from '../paintPawns'
import { Costumes } from '../Look'
import { teamColor } from '../shared'
import { ArrowRight, Check, RotateCcw } from 'lucide-react'
import { castSkill, decide, legalMoves, move, probe, roll, useCard } from '../../game/engine'
import { matchMove } from '../../game/planner'
import type { Roster } from '../../game/availability'
import type { ScanOrder } from '../../game/intel'
import type { CardId, GameState, Move } from '../../game/types'
import { Blind } from '../Blind'
import { Encounter } from '../Encounter'
import { MatchTable } from '../MatchTable'
import { ResultPass } from '../Outcome'
import { Receipt, Scan } from '../Scan'
import { useDialogOpen } from '../dialogs'
import { tripForView, type Clip } from '../motion'
import { phoneViewport } from '../phone'
import { personalLogs, type Session } from '../session'
import { Dialog, pad } from '../shared'
import { sound } from '../sfx'
import { byId } from './collection'
import { tutorialParts, lessons } from './campaign'
import { Coach } from './Coach'
import { afterAction } from './sequence'
import type { Award } from './rewards'
import { RewardDialog } from './RewardDialog'
import { instructions, itinerary, openingSeed, trainingBoard } from './training'
import type { Apply } from './useProfile'
import './tutorial.css'

type Academy = {
  apply: Apply
  saved: boolean
  cleared: number
  first: number
  close: () => void
  enabled: boolean
  skin: string
  units: Roster
}
export function Tutorial({ first, ...props }: Academy) {
  const [part, open] = useState(first)
  const [attempt, again] = useState(0)
  const pane = useRef<PaneSize>(undefined)
  const [painter] = useState(() => new PawnPainter())
  const costumes = useContext(Costumes)
  useEffect(() => {
    // The first lesson begins on the loadout page. Warm the shader programs
    // behind that page before the real pawn appears on the map.
    if (first === 0) {
      void painter
        .draw([
          {
            role: 'swift',
            side: 'runner',
            color: teamColor.runner,
            skin: costumes.swift,
            angle: 0,
            moving: false,
            time: 0,
          },
        ])
        .then((strip) => {
          if (strip && !(strip instanceof HTMLCanvasElement)) strip.close()
        })
    }
    return () => painter.close()
  }, [painter])
  return (
    <SharedPainter.Provider value={painter}>
      <Lesson
        key={part + '-' + attempt}
        {...props}
        part={part}
        pane={pane}
        repeat={() => startTransition(() => again((n) => n + 1))}
        next={() => (part === tutorialParts - 1 ? props.close() : startTransition(() => open(part + 1)))}
      />
    </SharedPainter.Provider>
  )
}

const frames = [
  ['人民广场', '南京东路', '豫园'],
  ['南京东路', '豫园'],
  ['老西门', '豫园', '南京东路', '人民广场'],
  ['兆丰路', '光明路', '花桥'],
]
const noop = () => {}

// A lesson is a private, short-lived controller for the real match surface.
// It cannot save a session, advance a bot or claim a normal match reward.
function Lesson({
  apply,
  cleared,
  saved,
  close,
  part,
  enabled,
  skin,
  units,
  repeat,
  pane,
  next,
}: Omit<Academy, 'first'> & {
  part: number
  pane: RefObject<PaneSize | undefined>
  repeat: () => void
  next: () => void
}) {
  const [s, set] = useState(() => trainingBoard(part, units))
  const [deploying, prepare] = useState(part === 0)
  const [index, update] = useState(0)
  const [chosen, choose] = useState<Move | null>(null)
  const [clip, play] = useState<Clip | null>(null)
  const [replay] = useState(() => part < cleared)
  const entered = useRef(false)
  const paid = useRef(false)
  const [won, reward] = useState(false)
  const [prize, setPrize] = useState<Award>()
  const [busy, wait] = useState<'rolling' | 'landed' | 'riding'>()
  const root = useRef<HTMLDivElement>(null)
  const placeholder = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (!deploying || !placeholder.current) return
    // Lay out an empty seat while the deployment screen is open. No actors,
    // game actions, assets or controls exist in this measuring box.
    const observer = new ResizeObserver(([{ contentRect }]) => {
      const w = Math.round(contentRect.width),
        h = Math.round(contentRect.height)
      if (w && h) pane.current = { w, h }
    })
    observer.observe(placeholder.current)
    return () => observer.disconnect()
  }, [deploying, pane])
  const pending = useRef<GameState | null>(null)
  const overlay = useDialogOpen()
  const deck = instructions[part].filter((step) => phoneViewport || step.action !== 'hand')
  const step = deck[index]
  const { action } = step
  const done = action === 'done'
  const final = part === tutorialParts - 1
  const seeingReport = action === 'receipt'
  const scanning = ['center', 'review', 'scan'].includes(action)
  const actor = s.players[part === 2 ? s.settings.runners + Number(!!s.intel.reports.length) : 0]
  const human = s.players[s.turn].id === actor.id && !s.winner
  const moves = useMemo(() => (human ? legalMoves(s) : []), [s, human])
  const ticket = useMemo(
    () => ({ map: s.map, settings: s.settings, humans: ['runner1'], seed: openingSeed }),
    [s.map, s.settings],
  )
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

  useLayoutEffect(() => {
    if (!busy || !pending.current) return
    const result = pending.current
    return afterAction(
      root.current!,
      () => {
        if (busy === 'rolling') {
          set(result)
          wait('landed')
        } else {
          pending.current = null
          advance(result)
        }
      },
      clip?.duration,
    )
  }, [busy, clip])
  function advance(after = s) {
    const complete = deck[index + 1].action === 'done'
    if (complete) {
      if (paid.current) return
      paid.current = true
      const { before, next, award } = apply({ type: 'lesson', part, replay })
      setPrize(award)
      reward(next.story.lesson > before.story.lesson)
      sound('end', enabled)
    }
    set(after)
    wait(undefined)
    play(null)
    update(index + 1)
  }
  function deploy(match: Session) {
    const first = match.s.players[0]
    if (entered.current || action !== 'depart' || first.station !== '人民广场' || first.role !== 'swift')
      return
    entered.current = true
    first.line = s.players[0].line
    // Keep the deployment page in place while React builds the full network.
    // Yield between components and commit the board and its guide together.
    startTransition(() => {
      prepare(false)
      advance({ ...match.s, seed: s.seed, meetings: s.meetings, exits: s.exits })
    })
  }
  function throwDie() {
    if (busy || action !== 'roll' || s.phase !== 'roll') return
    sound('roll', enabled)
    const after = roll({ ...s, seed: part === 2 ? 1 : 0 })
    if (reduced) return advance(after)
    pending.current = after
    wait('rolling')
  }
  function activate(after: GameState) {
    if (busy || after === s) return
    sound('card', enabled)
    advance(after)
  }
  function card(id: CardId) {
    if (action === 'use' && id === (part === 0 ? 'transfer' : 'decoy')) activate(useCard(s, id))
  }
  function scan(order: ScanOrder) {
    if (action !== 'scan' || order.kind !== 'focus' || order.center !== '南京东路') return
    const after = probe(s, order)
    if (after === s) return
    sound('scan', enabled)
    advance(after)
  }
  function select(m: Move | null) {
    if ((action !== 'route' && action !== 'move') || busy) return
    const expected = itinerary(s, part)
    choose(m)
    if (!m || !expected || !matchMove(m, expected)) {
      if (action === 'move') update(index - 1)
      return
    }
    if (action === 'move') return
    sound('select', enabled)
    advance()
  }
  function confirm(m: Move) {
    if (busy || action !== 'move' || !chosen || !matchMove(m, chosen)) return
    const after = move(s, m)
    if (after === s) return
    sound('go', enabled)
    choose(null)
    const trip = tripForView(s, after, m, actor.side, 1, actor.id)
    if (reduced || !trip) return advance(after)
    pending.current = after
    set(after)
    play(trip)
    wait('riding')
  }

  return (
    <div
      ref={root}
      className="academy"
      data-step={busy ?? action}
      data-part={part}
      onClick={(e) => {
        // A local click (e.g. opening the real hand) already ran its own handler.
        if (!busy && step.ui && (e.target as Element).closest('[data-coached]')) advance()
      }}
    >
      {deploying ? (
        <>
          <div className="game measure-pane" aria-hidden inert>
            <div />
            <div className="workspace rail-deck">
              <div ref={placeholder} className="board" />
            </div>
          </div>
          <Blind scenario={s} ticket={ticket} units={units} start={deploy} cancel={close} />
        </>
      ) : (
        <div className="game">
          <MatchTable
            s={s}
            player={actor}
            human={human}
            humans={[actor.id]}
            revision={part}
            stage={'0-' + (part + 1)}
            audio={enabled}
            returnHome={close}
            framing={frames[part]}
            pane={pane}
            goal=""
            setGoal={noop}
            clip={clip}
            suspended={overlay || seeingReport}
            spotlight={busy === 'rolling' || busy === 'landed'}
            rolling={busy === 'rolling'}
            moves={moves}
            chosen={chosen}
            select={select}
            confirm={confirm}
            throwDie={throwDie}
            card={card}
            cast={() => {
              if (action === 'cast') activate(castSkill(s))
            }}
            show={(tab) => {
              if (tab === 'intel' && action === 'scope') advance()
            }}
            dieSkin={byId[skin] ?? byId.taxi}
            entries={personalLogs(s, actor.id)}
            speed={1}
            faster={noop}
            paused={false}
            toggle={noop}
          />
          {seeingReport && <Receipt report={s.intel.reports.at(-1)!} s={s} close={() => advance()} />}
          {scanning && <Scan s={s} p={actor} closeUp="南京东路" close={noop} choose={noop} send={scan} />}
          {action === 'market' && <Encounter s={s} close={noop} onChoose={(i) => activate(decide(s, i))} />}
        </div>
      )}
      {prize ? (
        <RewardDialog award={prize} close={() => setPrize(undefined)} saved={saved} confirm="查看结算" />
      ) : done ? (
        <Dialog title={'第零章 · ' + lessons[part][0]} close={close} wide={final}>
          <div className="scroll-inner outcome lesson-result">
            {s.winner && <ResultPass s={s} />}
            {!s.winner && (
              <h3>
                <Check size={20} />
                {step.title}
              </h3>
            )}
            <p>{step.detail}</p>
            {won && (
              <div className="lesson-prize">
                <Check size={16} />
                本节首通奖励已到账
              </div>
            )}
            <small>
              {won ? '本节已完成' : '重练完成'} · {pad(part + 1)} / {pad(tutorialParts)}
            </small>
          </div>
          <div className="dialog-foot lesson-finish">
            {!final && (
              <button className="link-btn" onClick={close}>
                返回主线
              </button>
            )}
            <button className="secondary" onClick={repeat}>
              <RotateCcw size={15} />
              重练
            </button>
            <button className="primary finish-lesson" onClick={next}>
              {final ? (won ? '进入第一章' : '返回主线') : '下一节 · ' + lessons[part + 1][0]}{' '}
              <ArrowRight size={16} />
            </button>
          </div>
        </Dialog>
      ) : (
        <Coach
          part={part}
          summary={lessons[part]}
          step={step}
          index={index}
          total={deck.length - 1}
          busy={!!busy}
          proceed={() => advance()}
          repeat={repeat}
          close={close}
        />
      )}
    </div>
  )
}
