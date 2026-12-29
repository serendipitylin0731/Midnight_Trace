import { useCallback, useState, type CSSProperties } from 'react'
import {
  ArrowRight,
  ChevronRight,
  CircleHelp,
  Crown,
  GalleryHorizontalEnd,
  History,
  Shirt,
} from 'lucide-react'
import { roles, rankColor } from '../../game/roles'
import { abilities } from '../../game/abilities'
import { asset } from '../assets'
import { Dialog, Face, pad } from '../shared'
import { CostumeArt } from '../Look'
import { appearance } from '../appearance'
import { sound } from '../sfx'
import { Admission } from './Admission'
import { tone } from './Barracks'
import {
  banners,
  beginner,
  inaugural,
  inBanner,
  bannerById,
  baseRates,
  drawCost,
  featuredIds,
  guarantee,
  highGuarantee,
  bonusRate,
  upRates,
  rates,
  type Banner,
} from './banners'
import { heroIds, bonus, readyUpgrade, type RecruitDrop, type Heroes } from './heroes'
import { byId } from './collection'
import { HubTitle, When, type HubState } from './Kit'
import { TicketIcon } from './Resources'
import { currencies } from './store'
const results = { new: '新特员', copy: '同名卡 +1', recycled: '转为材料' }
function Chances({
  h,
  banner: b,
  owned,
  close,
}: {
  h: Heroes
  banner: Banner
  owned: boolean
  close: () => void
}) {
  const intro = b === beginner
  const odds = intro ? baseRates : rates(h.pity, h.dry)
  return (
    <Dialog title="招募详情" close={close}>
      <div className="scroll-inner pull-notes">
        <h3>
          {b.title} · {intro ? '新手半价' : '概率提升'}
        </h3>
        {intro ? (
          <p>
            仅限一次十连。前九次没出 SR 时，第十次必出 SR。抽到 SR 或 S
            时，只会从该等级的四名指定特员中等概率选取，同级各占 25%。两方混合抽取。
          </p>
        ) : (
          <>
            <p>
              抽到 SR 时，{roles[b.sr].name}占 {upRates.SR}%。抽到 S 时，
              {b.s.map((id) => roles[id].name).join('、')}各占 {upRates.S / 2}
              %。同级的其余概率由未置顶的特员均分。保底也遵守这一比例。
            </p>
          </>
        )}
        <div className="odds-table">
          <div>
            <b>等级</b>
            <b>基础概率</b>
            <b>{intro ? '前九抽未出 SR 时末抽' : '下一抽'}</b>
          </div>
          {(['SR', 'S', 'A', 'B'] as const).map((rank) => (
            <div key={rank}>
              <b style={{ color: rankColor[rank] }}>{rank}</b>
              <span>{baseRates[rank]}%</span>
              <strong>{intro ? (rank === 'SR' ? 100 : 0) : odds[rank]}%</strong>
            </div>
          ))}
        </div>
        {intro ? (
          <>
            <h3>独立保底</h3>
            <p>
              新手十连半价，消耗 {drawCost(b.id, 10)} 张{currencies.tickets}，限一次。十连至少获得一名指定
              SR，可能重复。不会消耗、增加或重置常规招募的任何保底次数。
            </p>
          </>
        ) : (
          <>
            <h3>常规池共享</h3>
            <p>
              单抽消耗 {drawCost(b.id, 1)} 张{currencies.tickets}，十连消耗 {drawCost(b.id, 10)} 张。 每次获得
              1 名特员。连续 {guarantee - 1} 次未出 SR，下一次必得 SR。连续 {highGuarantee - 1} 次未出 S 或
              SR，下一次必得 S 或 SR。两种保底同时触发时优先 SR。获得相应等级后重新计数，十连逐次计算。
            </p>
          </>
        )}
        {b.bonus && (
          <>
            <h3>额外掉落 · {byId[b.bonus].name}</h3>
            <p>
              {owned
                ? '你已拥有，后续不会重复掉落。'
                : '每次招募有 ' + bonusRate + '% 独立概率额外获得，至多一次。'}
              皮肤不占用特员或保底名额，获得对应特员后可装备。仅本池可获取。
            </p>
          </>
        )}
        <h3>当期名单 · {inBanner(b).length} 名</h3>
        {(['SR', 'S', 'A', 'B'] as const).map((rank) => (
          <p key={rank}>
            <b style={{ color: rankColor[rank] }}>{rank}　</b>
            {inBanner(b)
              .filter((id) => roles[id].rank === rank)
              .map((id) => roles[id].name + (featuredIds(b).includes(id) ? ' ↑' : ''))
              .join('、')}
          </p>
        ))}
        <p>
          重复获得特员会得到一张同名卡。每张卡可在「组织搭档」中激活一项特性，在商城「特员交易」中换取特员兑换券，或在背包「特员调货」中自选一份培养补给。满级后仍可使用。
        </p>
      </div>
    </Dialog>
  )
}
function Journal({ h, close }: { h: Heroes; close: () => void }) {
  return (
    <Dialog title="招募记录" close={close}>
      <div className="scroll-inner pull-notes">
        <p>
          共招募 {h.total} 次　·　显示最近 {h.journal.length} 次
        </p>
        {h.journal.map((d) => (
          <div key={d.number} className="dispatch-log">
            <Face id={d.id} />
            <span>
              <b style={{ color: rankColor[roles[d.id].rank] }}>
                {roles[d.id].rank}　{roles[d.id].name} {d.target ? '↑' : ''}
              </b>
              <small>
                {d.banner ? bannerById(d.banner)?.title : '往期专列'}　·　{results[d.result]}
                {d.guaranteed ? '　保底' : ''}
              </small>
              {d.costume && <small>额外获得　{byId[d.costume].name}</small>}
            </span>
            <When at={d.at} />
          </div>
        ))}
      </div>
    </Dialog>
  )
}

function Recruited({
  drops,
  close,
  hub,
  again,
}: {
  drops: RecruitDrop[]
  close: () => void
  hub: HubState
  again: () => void
}) {
  const [view, show] = useState<'start' | 'review' | 'summary'>(() =>
    matchMedia('(prefers-reduced-motion: reduce)').matches ? 'summary' : 'start',
  )
  const open = view === 'summary'
  const finish = useCallback(() => show('summary'), [])
  const extras = drops.flatMap((d) => (d.costume ? [byId[d.costume]] : []))
  const recycled = drops.filter((d) => d.result === 'recycled').length
  const fresh = drops.filter((d) => d.result === 'new')
  const h = hub.profile.heroes
  const primary = (
    drops.find((d) => roles[d.id].rank === 'SR') ??
    drops.find((d) => d.target) ??
    fresh[0] ??
    drops[0]
  ).id
  return (
    <Dialog
      title={open ? '招募结果' : view === 'review' ? '招募回顾' : '专列进站'}
      wide
      close={close}
      actions={
        open ? (
          <div className="review-line">
            <b className="lucky-label">{fresh.length} 名新特员</b>
            <button className="review-ticket" onClick={() => show('review')}>
              <GalleryHorizontalEnd size={15} />
              回看
            </button>
          </div>
        ) : undefined
      }
    >
      {!open ? (
        <Admission drops={drops} skip={finish} soundOn={hub.soundOn} review={view === 'review'} />
      ) : (
        <div className="scroll-inner pull-result arrivals">
          <div className={'hero-drops' + (drops.length === 1 ? ' single' : '')}>
            {drops.map((d, i) => (
              <button
                key={d.number}
                className={'arrival-card' + (d.target ? ' on-target' : '')}
                data-rank={roles[d.id].rank}
                style={
                  {
                    ...tone(d.id),
                    '--rarity': rankColor[roles[d.id].rank],
                    animationDelay: Math.min(0.65, 0.08 * i) + 's',
                  } as CSSProperties
                }
                onClick={() => hub.go('heroes', d.id)}
              >
                <Face id={d.id} />
                <strong>{roles[d.id].rank}</strong>
                <b>{roles[d.id].name}</b>
                <small className={'got-' + d.result}>{results[d.result]}</small>
                {(d.target || d.guaranteed) && (
                  <em>
                    <Crown size={13} />
                    {d.guaranteed ? (d.target ? '保底 UP' : '保底') : 'UP'}
                  </em>
                )}
              </button>
            ))}
          </div>
          {extras.map((t) => (
            <button className="extra-arrival" key={t.id} onClick={() => hub.go('skins', t.role + '@' + t.id)}>
              <Face id={t.role!} variant={t.id} />
              额外获得皮肤　{t.name}
              <ArrowRight size={16} />
            </button>
          ))}
          {!!recycled && (
            <p className="recycle-note">
              历史记录中的同名卡曾转为训练手册 ×{bonus.manuals * recycled} 和进阶芯片 ×
              {bonus.chips * recycled}。
            </p>
          )}
          <div className="arrival-footer">
            <p>
              消耗 {drawCost(drops[0].banner, drops.length as 1 | 10)} 张{currencies.tickets}　·　剩余{' '}
              {h.tickets} 张　·　
              {drops[0].banner === beginner.id ? '新手池已完成' : guarantee - h.pity + ' 抽内获 SR'}
            </p>
            <button className="metal-btn" onClick={close}>
              完成
            </button>
            {drops[0].banner !== beginner.id &&
              h.tickets >= drawCost(drops[0].banner, drops.length as 1 | 10) && (
                <button className="metal-btn" onClick={again}>
                  再招募 {drops.length} 次
                </button>
              )}
            <button className="signal-btn" onClick={() => hub.go('heroes', primary)}>
              {readyUpgrade(h, primary) ? '前往升级' : '特员档案'}
              <ArrowRight size={16} />
            </button>
          </div>
        </div>
      )}
    </Dialog>
  )
}

export function PoolPage({ start, ...hub }: HubState & { start?: string }) {
  const { heroes: h, items } = hub.profile
  const [selected, choose] = useState(
    () => bannerById(start ?? '') ?? (h.firstTrainUsed ? banners[0] : beginner),
  )
  const [view, show] = useState<'rules' | 'history'>()
  const [batch, reveal] = useState<RecruitDrop[]>()
  const pools = h.firstTrainUsed && !batch ? banners : [beginner, ...banners]
  const banner = pools.includes(selected) ? selected : banners[0]
  const intro = banner === beginner
  const [member, inspect] = useState(selected.sr)
  const feature = featuredIds(banner).includes(member) ? member : banner.sr
  const [west, east] = (intro ? inaugural.SR : featuredIds(banner)).filter((id) => id !== feature)
  const primary = roles[feature]
  const extra = banner.bonus && byId[banner.bonus]
  function recruit(count: 1 | 10) {
    const { next, before } = hub.apply({ type: 'recruit', banner: banner.id, count, expectedTotal: h.total })
    if (next.heroes.total !== before.heroes.total + count) {
      hub.note(
        intro && next.heroes.firstTrainUsed ? '新手招募已完成' : currencies.tickets + '不足或持有数量已更新',
      )
      return
    }
    sound('go', hub.soundOn)
    reveal(next.heroes.journal.slice(0, count).reverse())
  }
  function pick(b: Banner) {
    if (b === banner) return
    choose(b)
    inspect(b.sr)
    sound('select', hub.soundOn)
  }
  return (
    <section
      className="hub-screen banner-page"
      data-intro={intro}
      style={{ '--poster': banner.color } as CSSProperties}
    >
      <HubTitle title="特员招募" caption="RECRUIT" go={hub.go}>
        <button className="metal-btn banner-info" onClick={() => show('history')} aria-label="招募记录">
          <History size={16} />
          <span>记录</span>
        </button>
        <button className="metal-btn banner-info" onClick={() => show('rules')} aria-label="概率与保底">
          <CircleHelp size={16} />
          <span>概率与保底</span>
        </button>
        <button
          className="pass-wallet"
          onClick={() => hub.go('tasks')}
          title={currencies.tickets + ' · 前往任务'}
        >
          <TicketIcon />
          {currencies.tickets} {h.tickets}
          <ChevronRight size={15} />
        </button>
      </HubTitle>
      <div className="banner-layout">
        <div className="banner-rail" aria-label="当期招募池">
          {pools.map((b) => (
            <button
              key={b.id}
              data-banner={b.id}
              aria-pressed={b === banner}
              onClick={() => pick(b)}
              style={{ '--accent': b.color } as CSSProperties}
            >
              <Face id={b.sr} variant="" />
              <small>{b === beginner ? '新手半价' : 'VOL. ' + pad(banners.indexOf(b) + 1)}</small>
              <b>{b.title}</b>
              <span>{b === beginner ? '十连必得 SR' : 'SR　' + roles[b.sr].name}</span>
            </button>
          ))}
          {h.tickets < drawCost(banner.id, 10) && (
            <button className="banner-source" onClick={() => hub.go('tasks')}>
              还差 {drawCost(banner.id, 10) - h.tickets} 张可十连 · 前往任务
              <ChevronRight size={14} />
            </button>
          )}
        </div>
        <article className="banner-panel">
          <div className="banner-stage" key={banner.id}>
            <img className="banner-bg" src={asset('recruit-' + primary.side + '.webp')} alt="" />
            <span className="transit-orbit" />
            <span className="transit-rails" />
            <div className="banner-cast">
              <div className="billboard-number" aria-hidden="true">
                {primary.rank}
              </div>
              {[west, east, feature].map((id) => (
                <CostumeArt
                  key={id}
                  look={appearance(id)}
                  className={'banner-member ' + (id === feature ? 'lead' : id === west ? 'west' : 'east')}
                />
              ))}
            </div>
            <div className="banner-copy">
              <small>{intro ? '新手限定　/　仅限一次' : '特员招募　/　概率提升'}</small>
              <h2>{banner.title}</h2>
              <p>{banner.subtitle}</p>
              <div className="banner-headliners">
                {featuredIds(banner).map((id) => (
                  <button
                    key={id}
                    aria-pressed={id === feature}
                    style={{ '--rank': rankColor[roles[id].rank] } as CSSProperties}
                    title={roles[id].name + ' · ' + abilities[id].name + '　' + abilities[id].desc}
                    onClick={() => {
                      if (feature !== id) sound('select', hub.soundOn)
                      inspect(id)
                    }}
                  >
                    <Face id={id} variant="" />
                    <span>{roles[id].rank}</span>
                    <b>{roles[id].name}</b>
                  </button>
                ))}
              </div>
              <button className="banner-bio" key={feature} onClick={() => hub.go('heroes', feature)}>
                <b>
                  {primary.name}　/　{abilities[feature].name}
                  <ChevronRight size={16} />
                </b>
                <span>{abilities[feature].desc}</span>
              </button>
            </div>
            {extra && (
              <button
                className="banner-extras"
                onClick={() => hub.go('skins', extra.role + '@' + extra.id)}
                title={extra.name}
              >
                <Face id={extra.role!} variant={extra.id} />
                <span>
                  <small>
                    <Shirt size={13} />
                    {items.owned.includes(extra.id) ? '已获得' : '额外掉落 · ' + bonusRate + '%'}
                  </small>
                  <b>{extra.name.split(' · ').at(-1)}</b>
                </span>
                <ChevronRight size={15} />
              </button>
            )}
          </div>
          <div className="banner-sales">
            {intro ? (
              <div className="first-promise">
                <b>十连至少获得一名 SR</b>
                <small>双阵营 · 4 位 SR 与 4 位 S 入选 · 独立保底</small>
              </div>
            ) : (
              <div className="pity-counter">
                <b>{guarantee - h.pity} 抽内必得 SR</b>
                <span>
                  <i style={{ width: (h.pity / guarantee) * 100 + '%' }} />
                </span>
                <small>常规池共享　·　{highGuarantee - h.dry} 抽内获 S 或 SR</small>
              </div>
            )}
            {(intro ? ([10] as const) : ([1, 10] as const)).map((count) => (
              <button
                key={count}
                data-recruit={count}
                className={count === 1 ? 'draw-one' : 'draw-ten'}
                disabled={h.tickets < drawCost(banner.id, count) || (intro && h.firstTrainUsed)}
                onClick={() => recruit(count)}
              >
                <span>
                  <TicketIcon />
                  <b>{drawCost(banner.id, count)}</b>
                </span>
                <strong>{intro ? '半价十连' : '招募 ' + count + ' 次'}</strong>
              </button>
            ))}
          </div>
        </article>
      </div>

      {view === 'rules' && (
        <Chances
          h={h}
          banner={banner}
          owned={!!extra && items.owned.includes(extra.id)}
          close={() => show(undefined)}
        />
      )}
      {view === 'history' && <Journal h={h} close={() => show(undefined)} />}
      {batch && (
        <Recruited
          key={batch[0].number}
          hub={hub}
          drops={batch}
          close={() => reveal(undefined)}
          again={() => recruit(batch.length as 1 | 10)}
        />
      )}
    </section>
  )
}
