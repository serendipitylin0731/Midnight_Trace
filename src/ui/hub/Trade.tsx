import { useState, type CSSProperties } from 'react'
import { ArrowRight, ChevronRight, Clock3, Layers3, Minus, Plus } from 'lucide-react'
import { organizations, rankColor, ranks, roles, teamName } from '../../game/roles'
import { CostumeArt, Insignia, lookStyle } from '../Look'
import { appearance } from '../appearance'
import { Dialog, Face } from '../shared'
import { sound } from '../sfx'
import type { HubState } from './Kit'
import { VoucherIcon } from './Resources'
import { heroIds, tradeRoster, voucherPrice, voucherYield } from './heroes'
import { calendar } from './calendar'
import './trade.css'

const catalog = [...heroIds].sort((a, b) => ranks.indexOf(roles[b].rank) - ranks.indexOf(roles[a].rank))
type Order = {
  type: 'convertCopies' | 'redeemHero'
  id: string
  previous: number
  balance: number
  day: number
}

function Review({ order, hub, close }: { order: Order; hub: HubState; close: () => void }) {
  const { id, previous, balance, type } = order
  const { units, vouchers } = hub.profile.heroes
  const { name, rank, side, org } = roles[id]
  const [quantity, setQuantity] = useState(1)
  const convert = type === 'convertCopies'
  const duplicate = !convert && previous >= 0
  const cost = voucherPrice[rank]
  const after = convert ? balance + voucherYield[rank] * quantity : balance - cost
  const expired = !convert && hub.profile.day.key !== order.day
  const redeemed = !convert && hub.profile.day.trades?.includes(id)
  const stale = expired || redeemed || (units[id]?.copies ?? -1) !== previous || vouchers !== balance
  const disabled = stale || after < 0 || !Number.isSafeInteger(after)
  function confirm() {
    if (disabled) return
    const { award } = hub.apply(
      convert
        ? { type: 'convertCopies', id, quantity, previous, balance }
        : { type: 'redeemHero', id, day: order.day, balance, previous },
    )
    close()
    if (award) sound('card', hub.soundOn)
    else hub.note('库存或本期名单已变化，请重新选择')
  }
  return (
    <Dialog title={convert ? '同名卡换券' : duplicate ? '兑换同名卡' : '兑换特员'} close={close}>
      <div className="trade-review scroll-inner">
        <div className="trade-subject">
          <Face id={id} variant="" />
          <div>
            <strong>
              <i style={{ color: rankColor[rank] }}>{rank}</i>　{name}
            </strong>
            <small>
              {teamName[side]}　/　{organizations[org].name}
            </small>
          </div>
          <b>{previous >= 0 ? '持有同名卡 ×' + previous : '未拥有'}</b>
        </div>
        {convert ? (
          <>
            <div className="trade-step">
              <span>换券数量</span>
              <button
                aria-label="减少一张"
                disabled={quantity <= 1}
                onClick={() => setQuantity(quantity - 1)}
              >
                <Minus size={16} />
              </button>
              <strong>{quantity}</strong>
              <button
                aria-label="增加一张"
                disabled={quantity >= previous}
                onClick={() => setQuantity(quantity + 1)}
              >
                <Plus size={16} />
              </button>
              <button
                aria-label="全部换券"
                disabled={quantity === previous}
                onClick={() => setQuantity(previous)}
              >
                全部
              </button>
            </div>
            <p>
              消耗 {quantity} 张{name}同名卡，剩余 {previous - quantity} 张。同名卡还可用于激活搭档特性。
            </p>
          </>
        ) : duplicate ? (
          <p>
            已拥有{name}，本次将获得 1 张{name}同名卡，持有量增至 {previous + 1} 张。每位特员每日限兑一次。
          </p>
        ) : (
          <p>兑换后{name}将以 Lv.1 加入特员列表，可直接出战。每位特员每日限兑一次。</p>
        )}
        <div className="trade-tally" aria-live="polite">
          {stale ? (
            expired ? (
              '当期名单已更新，请重新选择'
            ) : redeemed ? (
              '今日已兑'
            ) : (
              '库存已变化，请重新选择'
            )
          ) : !Number.isSafeInteger(after) ? (
            '兑换券数量超出上限'
          ) : (
            <>
              <span>
                <VoucherIcon />
                特员兑换券
              </span>
              <b>{convert ? '+' + voucherYield[rank] * quantity : '−' + cost}</b>
              {after < 0 ? (
                <strong>还差 {-after} 张</strong>
              ) : (
                <span>
                  {balance} <ArrowRight size={16} /> {after}
                </span>
              )}
            </>
          )}
        </div>
      </div>
      <div className="dialog-foot trade-actions">
        <button className="metal-btn" onClick={close}>
          取消
        </button>
        <button className="signal-btn" data-trade-confirm={type} disabled={disabled} onClick={confirm}>
          {convert ? '确认换券' : '确认兑换'}
        </button>
      </div>
    </Dialog>
  )
}

export function Trade({ hub, target }: { hub: HubState; target?: string }) {
  const { units, vouchers } = hub.profile.heroes
  const day = hub.profile.day.key
  const { month, date } = calendar(day)
  const [rank, setRank] = useState('all')
  const [side, setSide] = useState('all')
  const [order, review] = useState<Order>()
  const ordered =
    target && catalog.includes(target) ? [target, ...catalog.filter((id) => id !== target)] : catalog
  const copies = ordered.filter((id) => units[id]?.copies)
  const today = tradeRoster(day)
  const visible = ordered.filter(
    (id) =>
      today.includes(id) &&
      (rank === 'all' || roles[id].rank === rank) &&
      (side === 'all' || roles[id].side === side),
  )
  function choose(type: Order['type'], id: string) {
    review({ type, id, previous: units[id]?.copies ?? -1, balance: vouchers, day })
  }
  return (
    <div className="trade-floor" data-shelf="trade">
      <section className="trade-counter" aria-label="同名卡换券">
        <div className="trade-title">
          <Layers3 size={18} />
          <h2>同名卡换券</h2>
          <b>{copies.reduce((sum, id) => sum + units[id]!.copies, 0)} 张</b>
        </div>
        {copies.length ? (
          <div className="trade-stack">
            {copies.map((id) => {
              const role = roles[id]
              return (
                <button
                  key={id}
                  data-convert={id}
                  data-priority={id === target || undefined}
                  onClick={() => choose('convertCopies', id)}
                >
                  <Face id={id} variant="" />
                  <span>
                    <strong>
                      <i style={{ color: rankColor[role.rank] }}>{role.rank}</i> {role.name}
                    </strong>
                    <small>持有 {units[id]!.copies} 张</small>
                  </span>
                  <b>
                    <VoucherIcon />+{voucherYield[role.rank]}
                  </b>
                  <ChevronRight size={15} />
                </button>
              )
            })}
          </div>
        ) : (
          <div className="trade-empty">
            <Layers3 />
            <strong>暂无同名卡</strong>
            <small>重复获得特员可得同名卡</small>
            <button className="metal-btn" onClick={() => hub.go('draw')}>
              前往招募 <ArrowRight size={14} />
            </button>
          </div>
        )}
        <div className="trade-rates">
          <small>每张同名卡可换</small>
          <div>
            {ranks.map((r) => (
              <span key={r}>
                <i style={{ color: rankColor[r] }}>{r}</i> +{voucherYield[r]}
              </span>
            ))}
          </div>
        </div>
      </section>
      <section className="trade-shelf" aria-label="特员兑换">
        <div className="trade-title">
          <h2>本期特员</h2>
          <b>
            {month}.{String(date).padStart(2, '0')}
          </b>
          <small className="trade-reset">
            <Clock3 size={14} />
            北京时间零点更新
            <span>每位特员限兑一次</span>
          </small>
          <select
            data-trade-filter="side"
            aria-label="筛选阵营"
            value={side}
            onChange={(e) => setSide(e.target.value)}
          >
            <option value="all">全部阵营</option>
            <option value="runner">{teamName.runner}</option>
            <option value="hunter">{teamName.hunter}</option>
          </select>
          <select
            data-trade-filter="rank"
            aria-label="筛选稀有度"
            value={rank}
            onChange={(e) => setRank(e.target.value)}
          >
            <option value="all">全部稀有度</option>
            {ranks.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
        {visible.length ? (
          <div className="trade-grid" key={[rank, side, day].join('-')} data-single-row={visible.length <= 5}>
            {visible.map((id) => {
              const role = roles[id]
              const price = voucherPrice[role.rank]
              const look = appearance(id)
              const owned = !!units[id]
              const redeemed = hub.profile.day.trades?.includes(id) ?? false
              const reward = owned ? '同名卡' : '特员'
              return (
                <button
                  key={id}
                  data-redeem={id}
                  data-owned={owned}
                  disabled={redeemed}
                  data-priority={id === target || undefined}
                  data-affordable={!redeemed && vouchers >= price}
                  style={
                    {
                      ...lookStyle(look),
                      '--rank': rankColor[role.rank],
                      '--focus': -look.focus + '%',
                      '--crop': -look.top * 0.42 + '%',
                      // Retain the pose while centering the eyes on long and short crops.
                      '--art-height': 36 + look.width * 60 + '%',
                    } as CSSProperties
                  }
                  aria-label={[
                    role.name,
                    role.rank,
                    teamName[role.side],
                    redeemed ? '今日已兑' : '兑换' + reward + ' · ' + price + ' 张特员兑换券',
                  ].join(' · ')}
                  onClick={() => choose('redeemHero', id)}
                >
                  <span className="trade-art">
                    <CostumeArt look={look} thumbnail />
                  </span>
                  <i>{role.rank}</i>
                  <Insignia role={id} />
                  {owned && !redeemed && <span className="trade-owned">已拥有</span>}
                  <span className="trade-name">
                    <strong>{role.name}</strong>
                    <small>{organizations[role.org].name}</small>
                  </span>
                  <span className="trade-cost">
                    {redeemed ? (
                      '今日已兑'
                    ) : (
                      <>
                        <VoucherIcon />
                        {price}
                        <span>{owned ? '同名卡' : '兑换'}</span>
                      </>
                    )}
                  </span>
                </button>
              )
            })}
          </div>
        ) : (
          <div className="trade-empty">
            <strong>没有符合条件的特员</strong>
            <button
              className="metal-btn"
              onClick={() => {
                setRank('all')
                setSide('all')
              }}
            >
              查看全部
            </button>
          </div>
        )}
      </section>
      {order && <Review hub={hub} order={order} close={() => review(undefined)} />}
    </div>
  )
}
