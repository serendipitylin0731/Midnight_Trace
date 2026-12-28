import type { ReactNode } from 'react'
import { FastForward, Clock3, CircleHelp } from 'lucide-react'
import type { Side } from '../../game/types'
import { HubTitle, type HubState } from './Kit'

const pools = [
  ['runner', '逃跑者'],
  ['hunter', '追踪者'],
  ['cosmetic', '心愿寻访'],
] as const
export type Pool = Side | 'cosmetic'
export interface PoolChoice {
  choosePool: (p: Pool) => void
}
export function PoolHeading({
  pool,
  choosePool,
  go,
  rules,
  history,
}: PoolChoice & { pool: Pool; go: HubState['go']; rules: () => void; history: () => void }) {
  return (
    <HubTitle title={pool === 'cosmetic' ? '心愿寻访' : '特员招募'} caption="" go={go}>
      <div className="pool-switch" aria-label="切换卡池" role="group">
        {pools.map(([id, name]) => (
          <button key={id} data-pool={id} aria-pressed={pool === id} onClick={() => choosePool(id)}>
            {name}
          </button>
        ))}
      </div>
      <div className="pool-help">
        <button className="metal-btn" onClick={rules} aria-label="概率">
          <CircleHelp size={16} />
          <span>概率</span>
        </button>
        <button className="metal-btn" onClick={history} aria-label="记录">
          <Clock3 size={16} />
          <span>记录</span>
        </button>
      </div>
    </HubTitle>
  )
}

export function Arrival({
  legendary,
  skip,
  children,
}: {
  legendary: boolean
  skip: () => void
  children: ReactNode
}) {
  return (
    <div className={'pull-opening' + (legendary ? ' gold' : '')}>
      <div className="tunnel">
        {Array.from({ length: 9 }, (_, i) => (
          <i key={i} style={{ animationDelay: -(i * 0.14) + 's' }} />
        ))}
      </div>
      <div className="pull-door door-l">
        <i />
      </div>
      <div className="pull-door door-r">
        <i />
      </div>
      <div className="pull-flare">{children}</div>
      <button className="metal-btn skip-drop" onClick={skip}>
        跳过 <FastForward size={15} />
      </button>
    </div>
  )
}
