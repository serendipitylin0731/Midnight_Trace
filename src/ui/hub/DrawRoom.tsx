import { useEffect, useState } from 'react'
import { Box, Check, ChevronRight, Sparkles, Star, Tickets, TrainFront } from 'lucide-react'
import { Arrival, PoolHeading, type PoolChoice } from './PoolHeading'
import { Dialog } from '../shared'
import { CostumeArt, Insignia } from '../Look'
import { appearance } from '../appearance'
import './wardrobe.css'
import { sound } from '../sfx'
import { asset } from '../assets'
import { Coin, Preview, When, tint, type HubState } from './Kit'
import {
  baseRates,
  byId,
  collection,
  chances,
  duplicate,
  featured,
  exchange,
  firstPity,
  starPity,
  rarePity,
  kinds,
  toStar,
  type Draw,
  type Inventory,
} from './collection'

function Rules({ items, close }: { items: Inventory; close: () => void }) {
  const odds = chances(items)
  return (
    <Dialog title="寻访规则与概率" close={close}>
      <div className="scroll-inner pull-notes">
        <p>仅使用游戏内获得的寻访券。每抽消耗 1 张，十连按顺序抽取 10 次，继承单抽的保底进度。</p>
        <h3>本次心愿　{byId[items.wish].name}</h3>
        <div className="rate-table">
          <span>品质</span>
          <span>基础概率</span>
          <span>下一抽</span>
          <span>重复星屑</span>
          <span>兑换星屑</span>
          {(['SSR', 'SR', 'R'] as const).map((r) => (
            <div key={r}>
              <b>{r}</b>
              <span>{baseRates[r]}%</span>
              <b>{odds[r]}%</b>
              <span>+{duplicate[r]}</span>
              <span>{exchange[r]}</span>
            </div>
          ))}
        </div>
        <h3>保底与心愿</h3>
        <p>
          首次 {firstPity} 抽内必得一件 SSR，之后每次获得 SSR 会重置 {starPity} 抽保底。SSR
          必定为当前选中的心愿，换目标不影响计数。可指定 {featured.filter((t) => t.role).length} 套特员皮肤或{' '}
          {featured.filter((t) => t.kind === 'scene').length} 幅站台背景。
        </p>
        <p>
          连续 {rarePity - 1} 抽未获得 SR 或 SSR 时，下一抽保留 {baseRates.SSR}% 的 SSR 概率，剩余{' '}
          {100 - baseRates.SSR}% 为 SR。若同时触发 SSR 保底，必得 SSR。获得 SR 或 SSR 会重置这一计数。
        </p>
        <p>
          SR 内的 {collection.filter((t) => t.grade === 'SR').length} 件骰子和头像框等概率，R 内的{' '}
          {collection.filter((t) => t.grade === 'R').length}{' '}
          张头像等概率。基础外观不会抽出。重复藏品自动转为星屑，可在收藏中指定兑换。
        </p>
        <h3>如何获得寻访券</h3>
        <p>
          首次进入赠送 10 张。每场真人参与的对局结算可得 1 张，每张新委托纪念票另得 2
          张。签到和任务也能领取。皮肤仅供对应特员穿戴。招募特员请切换至逃跑者或追踪者池。
        </p>
      </div>
    </Dialog>
  )
}
function Journal({ items, close }: { items: Inventory; close: () => void }) {
  return (
    <Dialog title="寻访记录" close={close}>
      <div className="scroll-inner pull-notes">
        <p>累计寻访 {items.total} 次，保留最近 50 次。</p>
        {!items.journal.length && (
          <div className="empty-log">
            <Tickets size={32} />
            <b>还没有使用过寻访券</b>
          </div>
        )}
        {items.journal.map((r) => {
          const t = byId[r.id]
          return (
            <div key={r.number} className="journal-row" style={tint(t)}>
              <small>#{r.number}</small>
              <b>{t.grade}</b>
              <span>
                {t.name}
                <small>
                  <When at={r.at} />
                </small>
              </span>
              <em>{r.refunded ? '星屑 +' + r.refunded : '首次获得'}</em>
            </div>
          )
        })}
      </div>
    </Dialog>
  )
}

function PullResult({
  drops,
  close,
  view,
  again,
  items,
  soundOn,
}: {
  drops: Draw[]
  close: () => void
  view: (id: string) => void
  again: () => void
  items: Inventory
  soundOn: boolean
}) {
  const [phase, set] = useState<'train' | 'spotlight' | 'cards'>(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'cards' : 'train',
  )
  const highlight = drops.find((d) => byId[d.id].grade === 'SSR' && !d.refunded)
  const legendary = drops.some((d) => byId[d.id].grade === 'SSR')
  useEffect(() => {
    if (phase === 'cards') return
    const timer = window.setTimeout(
      () => {
        set(phase === 'train' && highlight ? 'spotlight' : 'cards')
        if (phase === 'train') sound(legendary ? 'end' : 'card', soundOn)
      },
      phase === 'train' ? 1100 : 2350,
    )
    return () => window.clearTimeout(timer)
  }, [phase, soundOn, legendary, highlight])
  const sum = drops.reduce((a, v) => a + v.refunded, 0)
  const star = highlight && byId[highlight.id]
  return (
    <Dialog
      title={phase === 'train' ? '寻访中' : star ? '心愿达成' : '寻访结果'}
      wide
      close={close}
      actions={star && phase === 'cards' ? <b className="lucky-label">SSR　{star.name}</b> : undefined}
    >
      {phase === 'train' ? (
        <Arrival legendary={legendary} skip={() => set('cards')}>
          <Coin />
        </Arrival>
      ) : phase === 'spotlight' && star ? (
        <button
          className={'pull-opening wish-reveal reveal-' + star.kind}
          style={tint(star)}
          onClick={() => set('cards')}
          aria-label="查看寻访结果"
        >
          <span
            className="reveal-sky"
            style={{
              backgroundImage: 'url(' + asset(star.kind === 'scene' ? star.file! : 'concourse.webp') + ')',
            }}
          />
          {star.kind === 'star' && (
            <>
              <span className="wish-orbit">
                <i />
                <i />
                <TrainFront />
              </span>
              <img src={asset(star.file!)} alt="" />
            </>
          )}
          <span className="reveal-light" />
          <span className="reveal-title">
            <b>SSR</b>
            <em>{kinds[star.kind]}　/　新获得</em>
            <strong>{star.name.split(' · ').at(-1)}</strong>
          </span>
          <span className="show-pulls">
            查看结果 <ChevronRight size={16} />
          </span>
        </button>
      ) : (
        <div className="pull-result">
          <div className={'drop-grid' + (drops.length === 1 ? ' single' : '')}>
            {drops.map((d, i) => {
              const t = byId[d.id]
              return (
                <button
                  className={'drop-card drop-' + t.grade + ' drop-' + t.kind}
                  key={d.number}
                  onClick={() => view(t.id)}
                  style={{ ...tint(t), animationDelay: i * 63 + 'ms' }}
                  aria-label={'查看 ' + t.name}
                >
                  <div className="drop-art">
                    <Preview art={t} portrait={byId[items.equipped.avatar].role} />
                  </div>
                  <b>{t.grade}</b>
                  <span>
                    <span className="drop-name">
                      {t.name.split(' · ').map((part) => (
                        <span key={part}>{part}</span>
                      ))}
                    </span>
                    <small>
                      {d.refunded ? (
                        <>
                          <Coin piece />+{d.refunded}
                        </>
                      ) : (
                        <em>新获得</em>
                      )}
                    </small>
                  </span>
                </button>
              )
            })}
          </div>
          <p className="pull-summary">
            新增 {drops.filter((d) => !d.refunded).length} 件藏品　·　星屑 +{sum}　·　点击卡片可装备
          </p>
          <div className="pull-actions">
            <button className="metal-btn" onClick={close}>
              收下藏品
            </button>
            {items.passes >= drops.length ? (
              <button className="signal-btn" onClick={again}>
                <Coin />
                再抽{drops.length === 10 ? '十' : '一'}次
              </button>
            ) : (
              <button
                className="signal-btn"
                onClick={() => view((highlight ?? drops.find((d) => !d.refunded) ?? drops[0]).id)}
              >
                前往收藏 <ChevronRight size={16} />
              </button>
            )}
          </div>
        </div>
      )}
    </Dialog>
  )
}

function WishBook({
  items,
  choose,
  close,
}: {
  items: Inventory
  choose: (id: string) => void
  close: () => void
}) {
  return (
    <Dialog wide title="选择心愿" close={close}>
      <div className="scroll-inner wish-book">
        <p>下次出现 SSR 时必得所选心愿，切换保留保底进度。皮肤仅供对应特员穿戴。</p>
        {(['star', 'scene'] as const).map((kind) => {
          const entries = featured.filter((t) => t.kind === kind)
          return (
            <section key={kind}>
              <h3>
                {kinds[kind]}
                <small>
                  {entries.filter((t) => items.owned.includes(t.id)).length} / {entries.length}
                </small>
              </h3>
              <div className="wish-catalog">
                {entries.map((t) => (
                  <button
                    key={t.id}
                    data-wish={t.id}
                    onClick={() => choose(t.id)}
                    aria-pressed={items.wish === t.id}
                    style={tint(t)}
                  >
                    <Preview art={t} />
                    {t.role && <Insignia role={t.role} />}
                    <b>
                      {t.name.split(' · ').map((name) => (
                        <span key={name}>{name}</span>
                      ))}
                    </b>
                    {items.owned.includes(t.id) && (
                      <small>
                        <Check size={12} />
                        已拥有
                      </small>
                    )}
                    {items.wish === t.id && <Star className="book-pin" size={18} fill="currentColor" />}
                  </button>
                ))}
              </div>
            </section>
          )
        })}
      </div>
    </Dialog>
  )
}
export function DrawRoom({
  profile: p,
  apply,
  go,
  soundOn,
  note,
  choosePool,
  preview,
}: HubState & PoolChoice) {
  const { items } = p
  const chosen = byId[items.wish]
  const [rules, read] = useState(false)
  const [showLog, open] = useState(false)
  const [drops, reveal] = useState<Draw[]>([])
  const [book, browse] = useState(false)
  const firstIndex = Math.floor(featured.indexOf(chosen) / 4) * 4
  function choose(id: string) {
    apply({ type: 'wish', id })
    sound('select', soundOn)
    browse(false)
  }
  const left = toStar(items)
  const odds = chances(items)
  const first = items.total === items.pity
  const isScene = chosen.kind === 'scene'
  const owned = items.owned.includes(chosen.id)
  function pull(count: 1 | 10) {
    const { before, next } = apply({ type: 'draw', count, wish: items.wish, expectedTotal: items.total })
    if (next.items.total === before.items.total) {
      note('已同步本机进度，请确认心愿和余额')
      return
    }
    sound('scan', soundOn)
    reveal(next.items.journal.slice(0, count).reverse())
  }
  return (
    <section className={'hub-screen wish-room show-' + chosen.kind} style={tint(chosen)}>
      <PoolHeading
        pool="cosmetic"
        go={go}
        choosePool={choosePool}
        rules={() => read(true)}
        history={() => open(true)}
      />
      <div className="wish-stage">
        <div className="wish-poster" key={chosen.id}>
          <div
            className="wish-set"
            style={{ backgroundImage: 'url(' + asset(isScene ? chosen.file! : 'concourse.webp') + ')' }}
          />
          <div className="wish-stripes" />
          {!isScene && (
            <>
              <div className="wish-orbit">
                <i />
                <i />
                <TrainFront />
              </div>
              <CostumeArt look={appearance(chosen.role!, chosen.id)} />
            </>
          )}
          <div className="wish-ink" />
        </div>
        <div className="wish-caption">
          <div className="wish-type">
            <b>SSR</b>
            <span>{kinds[chosen.kind]}</span>
            <i />
            {owned ? '已收藏' : '心愿目标'}
          </div>
          <h2>{chosen.name.split(' · ').at(-1)}</h2>
          {chosen.role && (
            <b className="featured-name">
              <Insignia role={chosen.role} />
              {chosen.name.split(' · ')[0]}　/　{p.heroes.units[chosen.role] ? '已招募' : '尚未招募'}
            </b>
          )}
          <p>{chosen.text}</p>
        </div>
        {chosen.role && (
          <button className="try-skin" onClick={() => preview(chosen.role!, chosen.id)}>
            <Box size={15} />
            3D 试穿
          </button>
        )}
        <div className="wish-select">
          <h3>
            <Star size={17} fill="currentColor" />
            心愿目标{' '}
            <button className="all-wishes" onClick={() => browse(true)}>
              全部 {featured.length} 件 <ChevronRight size={14} />
            </button>
          </h3>
          <div className="wish-options">
            {featured.slice(firstIndex, firstIndex + 4).map((t) => (
              <button
                key={t.id}
                onClick={() => choose(t.id)}
                aria-pressed={chosen === t}
                aria-label={'心愿 · ' + t.name}
                style={tint(t)}
              >
                <Preview art={t} />
                {chosen === t && <Star fill="currentColor" size={15} />}
                <span>{t.name.split(' · ').at(-1)}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="wish-pity">
          <b>
            <Sparkles size={18} /> {first ? '首次' : '心愿保底'}　<em>{left}</em> 抽内必得所选 SSR
          </b>
          <div>
            <i style={{ width: (items.pity / (first ? firstPity : starPity)) * 100 + '%' }} />
          </div>
          <small>
            下一抽 SSR {odds.SSR}%　·　{Math.min(left, rarePity - items.rarePity)} 抽内必得 SR 或以上
          </small>
        </div>
        <div className="ticket-actions">
          {owned && <span className="dupe-line">心愿已拥有，重复获得将转为 100 星屑。</span>}
          {items.passes < 10 && (
            <button className="earn-route" onClick={() => go('tasks')}>
              去做任务赚寻访券 <ChevronRight size={15} />
            </button>
          )}
          <div className="pull-buttons">
            <button className="metal-btn pull-one" disabled={!items.passes} onClick={() => pull(1)}>
              <b>单抽</b>
              <span>
                <Coin />× 1
              </span>
            </button>
            <button className="signal-btn pull-ten" disabled={items.passes < 10} onClick={() => pull(10)}>
              <b>十连抽</b>
              <span>
                <Coin />× 10
              </span>
            </button>
          </div>
        </div>
      </div>
      {book && <WishBook items={items} choose={choose} close={() => browse(false)} />}
      {rules && <Rules items={items} close={() => read(false)} />}
      {showLog && <Journal items={items} close={() => open(false)} />}
      {!!drops.length && (
        <PullResult
          items={items}
          soundOn={soundOn}
          key={drops[0].number}
          close={() => reveal([])}
          drops={drops}
          view={(id) => go('closet', id)}
          again={() => pull(drops.length === 10 ? 10 : 1)}
        />
      )}
    </section>
  )
}
