import type { ComponentProps, RefObject } from 'react'
import {
  ChevronDown,
  FlagTriangleRight,
  Settings,
  ChevronRight,
  Map as MapIcon,
  House,
  Flag,
} from 'lucide-react'
import { modes } from '../maps/catalog'
import { roles } from '../game/roles'
import { asset } from './assets'
import { Fullscreen } from './Desktop'
import { useTravelling } from './transit'
import { Board } from './Board'
import type { PaneSize } from './camera'
import { Panel } from './Panel'
import { Face, pad } from './shared'
import { Announcement, DieThrow } from './Feedback'
import type { Clip } from './motion'
import type { Alert } from './alerts'
import './railDeck.css'

type TableProps = Omit<ComponentProps<typeof Panel>, 'scan' | 'watch'> & {
  humans: string[]
  revision: number
  stage?: string
  returnHome: () => void
  goal: string
  setGoal: (name: string) => void
  clip: Clip | null
  suspended: boolean
  spotlight: boolean
  notice?: Alert | null
  framing?: string[]
  pane?: RefObject<PaneSize | undefined>
}

// Live play and chapter zero have separate controllers, but share the board,
// information filters, hardware controls and action bar down to each button.
export function MatchTable({
  humans,
  revision,
  stage,
  returnHome,
  goal,
  setGoal,
  clip,
  suspended,
  spotlight,
  notice,
  framing,
  pane,
  ...panel
}: TableProps) {
  const loading = useTravelling()
  const { s, player, human, moves, chosen, select, confirm, rolling, show } = panel
  const viewer = player.id,
    active = s.players[s.turn]
  return (
    <>
      <header className="turn-deck">
        {!humans.length || s.winner ? (
          <button className="brand home-brand" onClick={returnHome} aria-label="返回大厅">
            <img src={asset('mark.svg')} alt="" />
            <span className="back-symbol">
              <House size={17} />
              大厅
            </span>
            <div>
              零时暗线<small>‹ 返回大厅</small>
            </div>
          </button>
        ) : (
          <span className="match-insignia">
            <img src={asset('mark.svg')} alt="零时暗线" />
          </span>
        )}
        <span className="divider" />
        {stage ? (
          <button
            className="city story-hud"
            onClick={() => show('stage')}
            title="查看主线目标"
            aria-label="主线目标"
          >
            <Flag size={17} />
            主线 {stage}
            <span>· {s.map.title}</span>
            <ChevronDown size={14} />
          </button>
        ) : (
          <button className="city" onClick={() => show('atlas')} disabled={rolling} title="查看地图图例">
            <MapIcon size={17} />
            {s.map.title}
            <span>· {modes[s.map.mode ?? 'full'].name}</span>
            <ChevronDown size={14} />
          </button>
        )}
        <div className="timeline">
          <button className="round" onClick={() => show('roster')} title="查看回合顺序与队伍状态">
            <i className="round-track" aria-hidden>
              <i style={{ width: Math.min(100, (100 * s.round) / s.settings.rounds) + '%' }} />
            </i>
            回合 <strong>{pad(s.round)}</strong>
            <span>/ {pad(s.settings.rounds)}</span>
            <ChevronDown size={13} />
          </button>
          <div className={'order' + (s.players.length > 5 ? ' many' : '')}>
            {s.players.map((p, i) => (
              <div className="row" key={p.id} data-acted={i < s.turn && !s.winner}>
                {i > 0 && <ChevronRight size={14} />}
                <button
                  aria-label={roles[p.role].name + ' 特员信息'}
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
                  {humans.includes(p.id) && !p.captured && !p.escaped && (
                    <i className="pilot-tag" aria-hidden />
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
        {/* During a lesson the usable controls live above the coaching mask. */}
        {!framing && (
          <nav>
            <Fullscreen variant="match" />
            {!!humans.length && !s.winner && (
              <button
                className="icon-btn resign-btn"
                aria-label="投降"
                title="投降"
                disabled={rolling}
                onClick={() => show('resign')}
              >
                <FlagTriangleRight size={18} />
              </button>
            )}
            <MatchSettingsButton open={() => show('sound')} />
          </nav>
        )}
      </header>
      <div className="workspace rail-deck">
        <Board
          goal={goal}
          setGoal={setGoal}
          key={framing ? revision : revision + viewer}
          clip={clip}
          suspended={suspended || loading}
          framing={framing}
          pane={pane}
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
          {spotlight && human && !suspended && !chosen && !s.usedCard && (
            <DieThrow
              skin={panel.dieSkin}
              die={rolling ? 0 : s.die}
              max={player.side === 'runner' ? s.settings.runnerDie : s.settings.hunterDie}
            />
          )}
          {notice && !s.winner && !suspended && <Announcement info={notice} key={notice.text} />}
        </Board>
        <Panel
          key={revision + viewer + s.turn}
          {...panel}
          watch={humans.length === 0}
          scan={() => show('intel')}
        />
      </div>
    </>
  )
}

export function MatchSettingsButton({ open }: { open: () => void }) {
  return (
    <button
      className="icon-btn match-settings"
      aria-label="游戏设置"
      title="游戏设置"
      aria-haspopup="dialog"
      onClick={open}
    >
      <Settings size={20} />
    </button>
  )
}
