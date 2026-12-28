import {
  ArrowUpRight,
  BookOpen,
  ChevronRight,
  CircleHelp,
  History,
  Settings2,
  TrainFront,
} from 'lucide-react'
import { boards, modeIds } from '../maps/catalog'
import { asset } from './assets'
import './lobby.css'

export function Lobby({ show, suspended }: { show: (s: string) => void; suspended: boolean }) {
  return (
    <section className={'terminal' + (suspended ? ' rest' : '')}>
      <img
        className="terminal-art"
        src={asset('terminal.webp')}
        alt="上海夜景中，逃跑者与追踪者在进站的列车旁展开追逐"
        fetchPriority="high"
      />
      <div className="terminal-shade" />
      <div className="terminal-top">
        <div>
          <img src={asset('mark.svg')} alt="" />
          <b>
            METRO<span>CHASE</span>
          </b>
        </div>
        <button onClick={() => show('sound')} aria-label="声音设置" title="声音设置">
          <Settings2 size={21} />
        </button>
      </div>
      <div className="terminal-copy">
        <div className="terminal-number">
          <span /> 非对称策略棋局
        </div>
        <h1>
          地铁<span>追逃</span>
        </h1>
        <div className="title-rail">
          <i />
          <i />
          <i />
        </div>
        <p>在换乘站抹去行踪，或在出口截住对手。</p>
        <div className="play-commands">
          <button className="launch-game" onClick={() => show('setup')}>
            <TrainFront size={22} />
            新对局
            <ChevronRight size={23} />
          </button>
          <button onClick={() => show('archive')}>
            <History size={19} />
            本机存档
          </button>
        </div>
        <div className="lobby-tiles">
          <button onClick={() => show('guide')}>
            <CircleHelp size={17} />
            玩法指南 <ArrowUpRight size={14} />
          </button>
          <button onClick={() => show('passport')}>
            <BookOpen size={17} />
            城市护照 <ArrowUpRight size={14} />
          </button>
        </div>
      </div>
      <div className="terminal-status">
        <span>
          <i />
          {boards.length / modeIds.length} 城 · {boards.length} 张棋盘
        </span>
        <span>单人对战 / 同屏轮流</span>
      </div>
    </section>
  )
}
