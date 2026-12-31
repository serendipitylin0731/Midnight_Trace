import type { ComponentProps, RefObject } from 'react'
import { ChevronDown, Settings, ChevronRight, Map as MapIcon, House, Flag } from 'lucide-react'
import { modes } from '../maps/catalog'
import { roles, teamName } from '../game/roles'
import { score } from '../game/score'
import { asset } from './assets'
import { useTravelling } from './transit'
import { Board } from './Board'
import type { PaneSize } from './camera'
import { Panel } from './Panel'
import { Face, pad } from './shared'
import { FactionMark } from './Look'
import { Announcement, DieThrow } from './Feedback'
import type { Clip } from './motion'
import type { Alert } from './alerts'
import './railDeck.css'
import './teamScore.css'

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
  const { escaped, caught, total, active: remaining, majority } = score(s)
  const report = `队伍进度 · ${teamName.runner}撤离 ${escaped}/${total} · ${teamName.hunter}抓获 ${caught} 人 · 仍在场 ${remaining} 人`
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
          <button
            className="team-score"
            onClick={() => show('roster')}
            aria-label={report + ' · 查看队伍状态'}
            aria-haspopup="dialog"
            title={report + (stage ? '' : ` · ${teamName.runner}撤离 ${majority} 人即可获胜`)}
          >
            <span className="runner">
              <FactionMark side="runner" />
              <span>{teamName.runner}</span>
              撤离
              <b>
                {escaped}
                <small>/{total}</small>
              </b>
            </span>
            <span className="hunter">
              <FactionMark side="hunter" />
              <span>{teamName.hunter}</span>
              抓获
              <b>
                {caught}
                <small>/{total}</small>
              </b>
            </span>
          </button>
        </div>
        {/* During a lesson the usable controls live above the coaching mask. */}
        {!framing && (
          <nav>
            {!!humans.length && !s.winner && (
              <button
                className="icon-btn resign-btn"
                aria-label="投降"
                title="投降"
                aria-haspopup="dialog"
                disabled={rolling}
                onClick={() => show('resign')}
              >
                <SurrenderFlag />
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

function SurrenderFlag() {
  return (
    <svg className="surrender-flag" viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M7.5 5v23" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" />
      <path d="M5.6 25h3.8v3.4a1.9 1.9 0 0 1-3.8 0Z" fill="#d8b773" />
      <circle cx="7.5" cy="3.1" r="2.1" fill="#ffdb8c" />
      <path
        d="M9.3 7.1c4.8-3.6 8.1-2.9 12.3-.9 2.5 1.2 4.9 1 7.3-.3l-2 6.5 1.6 5.3c-3.9 2.4-6.4 1.4-10.1 0-3.2-1.2-5.4-1.2-9.1 1.4Z"
        fill="currentColor"
        stroke="currentColor"
        strokeLinejoin="round"
      />
      <path
        d="M18.3 5.5c3.2.6 3.7 3.9 2.5 7.8-.6 2.1-.6 4.2 1.1 5.5l-3.8-1.6c-2.7-1.5.7-8 .2-11.7Z"
        fill="#546d8e"
        opacity=".62"
      />
      <path
        d="M9.6 15.8c3.5-2.3 6.3-2.6 8.2-1.7l-.2 2.6c-2.3-1-4.8-.6-8 1.5Zm12 .6c1.8.8 4.1.5 5.8-.7l.5 1.7c-1.8 1.3-4.5 1.6-6.4.5Z"
        fill="#6885a9"
        opacity=".45"
      />
      <path d="M11.1 8.1v3.2m0 1.5v.7" stroke="#7188a5" strokeWidth="1.1" strokeLinecap="round" />
    </svg>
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
