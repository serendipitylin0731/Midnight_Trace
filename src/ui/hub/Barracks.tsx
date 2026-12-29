import { Roster } from './Roster'
import { Portrait } from './Portrait'
import { TeamLinks, Development, panels, type PanelName } from './Dossier'
import { profiles, badgeCode } from './profiles'
import { reachLabel } from '../../game/sight'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import {
  ArrowUp,
  BookOpenText,
  Check,
  Shirt,
  ChevronLeft,
  ChevronRight,
  ChevronsUp,
  CircleHelp,
  Expand,
  Cpu,
  Layers3,
  LockKeyhole,
  Search,
  Shield,
  Star,
  Target,
  Users,
  Zap,
} from 'lucide-react'
import { roles, organizations, teams, ranks, rankColor } from '../../game/roles'
import { abilities, skillChoices, skillType, unlockLevels } from '../../game/abilities'
import { knownSkills, maxLevel, ownedFirst } from '../../game/availability'
import { Dialog, Face, teamName, pad } from '../shared'
import { CostumeArt, FactionMark, Insignia, useLook } from '../Look'
import { appearance } from '../appearance'
import { Showcase } from '../Showcase'
import { OutfitPins } from './OutfitPins'
import { stockEntries, materialById } from './materials'
import { banners, featuredIds, fares, guarantee } from './banners'
import { sound } from '../sfx'
import { heroIds, isHero, priceAt, readyUpgrade, lessonHeroes, type Heroes } from './heroes'
import { HubTitle, type HubState } from './Kit'
import { Coin, MaterialIcon, Loot } from './Resources'
import { currencies } from './store'

export const tone = (id: string, skin?: string) =>
  ({ '--hue': appearance(id, skin).accent, '--group': organizations[roles[id].org].color }) as CSSProperties
function acquire(hub: HubState, id: string) {
  const banner = banners.find((b) => featuredIds(b).includes(id))
  hub.go('draw', banner?.id)
}
function TrainingGuide({ close, go }: { close: () => void; go: HubState['go'] }) {
  return (
    <Dialog title="特员培养" close={close}>
      <div className="scroll-inner pull-notes">
        <h3>升级与技能</h3>
        <p>
          所有特员最高 5 级。B、A、S、SR 分别拥有 1、2、3、4
          项主动技能。每场携带一项，被动特性始终生效。每升一级，自由对局额外获得一件对应的一阶材料。
        </p>
        <h3>同名卡</h3>
        <p>
          重复招募同一名特员时获得。单抽消耗 {fares[1]} 张{currencies.tickets}，十连消耗 {fares[10]} 张，至多{' '}
          {guarantee} 抽获得 SR。第零章每节首通分别赠送一名 A 级特员。
        </p>
        <h3>材料与{currencies.coins}</h3>
        <p>
          主线首通发放培养补给，重访只掉落{currencies.coins}
          。自由对局按地图规模和胜负结算。每天前两次自由对局分别额外获得 2 枚、1
          枚芯片。不同地图的材料掉落率不同，可在实战选图时查看。每次升级需要三种材料，在培养计划里点击材料名可查看来源或合成配方。
        </p>
      </div>
      <div className="dialog-foot">
        <button className="link-btn" onClick={() => go('story')}>
          主线行动
        </button>
        <button className="primary" onClick={() => go('bag')}>
          前往背包
        </button>
      </div>
    </Dialog>
  )
}
function Costs({ h, id }: { h: Heroes; id: string }) {
  const unit = h.units[id],
    price = unit && unit.level < maxLevel && priceAt(id, unit.level)
  if (!unit || !price) return null
  return (
    <div className="training-costs">
      <span className={unit.copies >= price.copies ? 'enough' : ''}>
        <Layers3 />
        同名卡 <b>{unit.copies}</b>/{price.copies}
      </span>
      <span className={h.manuals >= price.manuals ? 'enough' : ''}>
        <BookOpenText className="book-symbol" />
        手册 <b>{h.manuals}</b>/{price.manuals}
      </span>
      <span className={h.chips >= price.chips ? 'enough' : ''}>
        <Cpu className="chip-symbol" />
        芯片 <b>{h.chips}</b>/{price.chips}
      </span>
      <span className={h.coins >= price.coins ? 'enough' : ''}>
        <Coin />
        {currencies.coins} <b>{h.coins}</b>/{price.coins}
      </span>
      {stockEntries(price.stock).map(([k, n]) => (
        <span key={k} className={(h.stock[k] ?? 0) >= n ? 'enough' : ''}>
          <MaterialIcon id={k} />
          {materialById[k].name} <b>{h.stock[k] ?? 0}</b>/{n}
        </span>
      ))}
    </div>
  )
}
function RecordCard({
  hub,
  id,
  back,
  help,
  visit,
  page,
  change,
  cycle,
}: {
  hub: HubState
  id: string
  back: () => void
  help: () => void
  page: PanelName
  change: (page: PanelName) => void
  visit: (id: string) => void
  cycle?: (by: number) => void
}) {
  const h = hub.profile.heroes,
    unit = h.units[id],
    hero = roles[id],
    level = unit?.level ?? 0
  const look = useLook(id)
  const options = skillChoices(id)
  const [choice, select] = useState(unit?.ability ?? id)
  const [confirm, ask] = useState<number>()
  const [got, announce] = useState<number>()
  const [startStory, play] = useState(false)
  const [portrait, inspect] = useState(false)
  const available = knownSkills(id, h.units)
  const current = abilities[choice]
  const levels = unlockLevels(id)
  const number = levels[options.indexOf(choice)]
  const unlocked = available.includes(choice)
  const can = readyUpgrade(h, id)
  const price = unit && level < maxLevel ? priceAt(id, level) : undefined
  const nextSkill = abilities[options[levels.indexOf(level + 1)]]
  const lesson = lessonHeroes.indexOf(id)
  const cardSource = lesson >= hub.profile.story.lesson ? '第零章第 ' + (lesson + 1) + ' 节' : ''
  const stats = hub.profile.usage[id]
  function promote() {
    if (!confirm) return
    const { before, next } = hub.apply({ type: 'upgrade', level: confirm, id })
    ask(undefined)
    const after = next.heroes.units[id]?.level
    if (after !== confirm + 1 || next.heroes === before.heroes) {
      hub.note('材料或等级已变化，请核对后再试')
      return
    }
    sound('end', hub.soundOn)
    announce(after)
    change('战术技能')
    if (nextSkill) select(nextSkill.id)
  }
  function equip() {
    const { next } = hub.apply({ type: 'equip', id, skill: choice })
    if (next.heroes.units[id]?.ability === choice) {
      hub.note('已设为默认技能　' + current.name)
      sound('card', hub.soundOn)
    }
    announce(undefined)
  }
  return (
    <article
      className="hero-reader"
      data-reader={id}
      data-unowned={!unit || undefined}
      style={tone(id, look.variant)}
    >
      <div className="hero-id-banner">
        <CostumeArt look={look} />
        <span className="reader-lines" />

        <button
          className="portrait-inspect"
          aria-label={'查看' + hero.name + '完整立绘'}
          onClick={() => inspect(true)}
        >
          <span>
            <Expand size={15} />
            立绘
          </span>
        </button>

        <div className="dossier-code">
          <span>
            <em style={{ color: rankColor[hero.rank] }}>{hero.rank}</em>　{badgeCode(id)}
          </span>
          <strong>{profiles[id][0]}</strong>
        </div>
        <div className="hero-id-copy">
          <span>
            <Insignia role={id} />
            {teamName[hero.side]}　/　{organizations[hero.org].name}
          </span>
          <h2>
            {hero.name}
            <small>{look.name}</small>
          </h2>
          <p>“{profiles[id][1]}”</p>
          <strong>{level ? 'Lv.' + pad(level) + ' / 05' : '未拥有'}</strong>
          {level > 0 && (
            <div className="rank-meter">
              {[1, 2, 3, 4, 5].map((v, i) => (
                <i key={v} className={level > i ? 'lit' : ''} />
              ))}
            </div>
          )}
        </div>
        {cycle && (
          <div className="dossier-nav">
            <button onClick={() => cycle(-1)} aria-label="上一位特员">
              <ChevronLeft size={22} />
            </button>
            <button onClick={() => cycle(1)} aria-label="下一位特员">
              <ChevronRight size={22} />
            </button>
          </div>
        )}
        <button className="reader-return" onClick={back}>
          <ChevronLeft size={15} />
          特员列表
        </button>
        <Showcase role={id} />
        <div className="figure-actions">
          <OutfitPins hub={hub} id={id} variant={look.variant} />
          <button className="look-access" onClick={() => hub.go('skins', id)}>
            <Shirt size={15} />
            皮肤
          </button>
        </div>
      </div>
      {portrait && <Portrait start={id} close={() => inspect(false)} />}

      <div className="dossier-tabs" role="group" aria-label="特员数据面板">
        {panels.map((name) => {
          const Icon = { 战术技能: Zap, 组织搭档: Users, 培养计划: BookOpenText }[name]
          return (
            <button key={name} aria-pressed={name === page} onClick={() => change(name)}>
              <Icon aria-hidden />
              {name}
            </button>
          )
        })}
      </div>
      <div className="hero-info" key={page}>
        {page === '组织搭档' ? (
          <TeamLinks id={id} profile={hub.profile} visit={visit} />
        ) : page === '培养计划' ? (
          <Development id={id} profile={hub.profile} help={help} inspect={(key) => hub.go('bag', key)} />
        ) : (
          <>
            <div className="skill-heading">
              <Shield size={16} />
              被动特性 · {hero.skill}
            </div>
            <p>{hero.desc}</p>
            <div className="base-sight">
              <strong>基础{reachLabel(id)}</strong> ·{' '}
              {hero.side === 'runner' ? '近距侦察敌方陷阱' : '限制扫描与监听中心'}，以地图实值为准。
            </div>
            <div className="skill-heading">
              <Zap size={16} />
              主动技能{' '}
              <small>
                已解锁 {available.length} / {options.length}　·　每局选一项
              </small>
            </div>
            <div
              className="skill-track"
              style={{ gridTemplateColumns: `repeat(${options.length},minmax(0,1fr))` }}
            >
              {options.map((skill, i) => (
                <button
                  aria-pressed={choice === skill}
                  data-skill={skill}
                  className={levels[i] > level ? 'locked' : ''}
                  key={skill}
                  onClick={() => select(skill)}
                >
                  <small>
                    {levels[i] > level ? <LockKeyhole /> : unit?.ability === skill ? <Check /> : null}Lv.
                    {levels[i]}
                  </small>
                  <b>{abilities[skill].name}</b>
                </button>
              ))}
            </div>
            <div className="tech-detail">
              <div>
                <strong>{current.name}</strong>
                <small>
                  {skillType(id, choice)} · 冷却 {current.cooldown} 轮
                </small>
                {unlocked ? (
                  <button className="make-default" disabled={choice === unit?.ability} onClick={equip}>
                    {choice === unit?.ability ? (
                      <>
                        <Check size={14} />
                        默认
                      </>
                    ) : (
                      '设为默认'
                    )}
                  </button>
                ) : (
                  <em>{level ? number + ' 级解锁' : '招募后培养'}</em>
                )}
              </div>
              <p>{current.desc}</p>
            </div>
            {level && price ? (
              <>
                <div className="skill-heading next-title">
                  <ChevronsUp size={16} />
                  升至 {level + 1} 级 · {nextSkill ? '解锁' + nextSkill.name : '专精补给 +1'}
                  <button onClick={help}>
                    材料来源 <ChevronRight size={15} />
                  </button>
                </div>
                <Costs h={h} id={id} />
              </>
            ) : null}
            <p className="field-note">{profiles[id][2]}</p>
            {stats && (
              <div className="service-record">
                <b>出勤 {stats.games} 局</b>
                <span>胜利 {stats.wins} 局</span>
                <span>累计 {stats.stops} 站</span>
              </div>
            )}
          </>
        )}
        {cardSource && (page === '培养计划' || page === '战术技能') && (
          <button className="hero-source" onClick={() => play(true)}>
            <Star size={14} />
            首通可得　{cardSource}
            <ChevronRight size={14} />
          </button>
        )}
      </div>
      <div className="reader-actions">
        {level < maxLevel && (
          <button className={unit ? 'metal-btn' : 'signal-btn'} onClick={() => acquire(hub, id)}>
            <Target size={17} />
            {unit ? '前往招募' : '招募 · ' + hero.name}
          </button>
        )}
        {unit && price && (
          <button className="signal-btn promote" disabled={!can} onClick={() => ask(level)}>
            {can && <ArrowUp size={15} />}
            {can
              ? '升级至 Lv.' + (level + 1)
              : unit.copies < price.copies
                ? '还差 ' + (price.copies - unit.copies) + ' 张同名卡'
                : h.chips < price.chips
                  ? '还差 ' + (price.chips - h.chips) + ' 枚芯片'
                  : h.manuals < price.manuals
                    ? '还差 ' + (price.manuals - h.manuals) + ' 本手册'
                    : h.coins < price.coins
                      ? '还差 ' + (price.coins - h.coins) + ' ' + currencies.coins
                      : '升级材料不足'}
          </button>
        )}
        {level === maxLevel && (
          <button className="signal-btn" onClick={() => hub.show('setup:' + hero.side)}>
            已满级 · 前往配队
            <ChevronRight size={16} />
          </button>
        )}
      </div>
      {startStory && (
        <Dialog title="主线掉落" close={() => play(false)}>
          <p className="scroll-inner">
            首次完成「{cardSource}」将获得一张{hero.name}特员卡。主线需要按章节顺序推进。
          </p>
          <div className="dialog-foot">
            <button className="link-btn" onClick={() => play(false)}>
              返回
            </button>
            <button className="primary" onClick={() => hub.go('story', '0')}>
              查看主线
            </button>
          </div>
        </Dialog>
      )}
      {confirm && price && (
        <Dialog title={'升级 ' + hero.name} close={() => ask(undefined)}>
          <div className="scroll-inner advance-confirm">
            <Face id={id} />
            <b>
              Lv.{level} → Lv.{level + 1}
            </b>
            <h2>{nextSkill ? '解锁 · ' + nextSkill.name : '专精补给 +1'}</h2>
            <p>{nextSkill?.desc ?? '自由对局结算额外获得一件专精材料。'}</p>
            <small>确认后消耗以下材料</small>
            <Loot value={price} labels />
          </div>
          <div className="dialog-foot">
            <button className="link-btn" onClick={() => ask(undefined)}>
              取消
            </button>
            <button className="primary" disabled={!can || confirm !== level} onClick={promote}>
              确认升级
            </button>
          </div>
        </Dialog>
      )}
      {got && (
        <Dialog title="升级成功" close={() => announce(undefined)}>
          <div className="scroll-inner advance-confirm level-flash">
            <Face id={id} />
            <b>
              {hero.name}　Lv.{pad(got)}
            </b>
            <h2>{levels.includes(got) ? '新技能 · ' + current.name : '专精补给 +1'}</h2>
            <p>{levels.includes(got) ? current.desc : '自由对局额外材料已增至 ' + (got - 1) + ' 件。'}</p>
            <small>默认技能可随时在特员页或本局盲选时更换。</small>
          </div>
          <div className="dialog-foot">
            <button className="link-btn" onClick={() => announce(undefined)}>
              继续培养
            </button>
            {levels.includes(got) && (
              <button className="primary" onClick={equip}>
                设为默认技能
              </button>
            )}
          </div>
        </Dialog>
      )}
    </article>
  )
}
export function Barracks({ start, ...hub }: HubState & { start?: string }) {
  const [page, change] = useState<PanelName>('战术技能')
  const h = hub.profile.heroes
  const [picked, select] = useState(start && isHero(start) ? start : 'swift')
  const [opened, open] = useState(!!start)
  const [own, choose] = useState('全部')
  const [side, filter] = useState(roles[picked].side)
  const [org, group] = useState('all')
  const [text, search] = useState('')
  const [help, show] = useState(false)
  const [order, sortBy] = useState('rank')
  const members = heroIds.filter((id) => roles[id].side === side)
  const groups = teams[side]
  const owned = members.filter((id) => h.units[id]).length
  const filters = [
    ['全部', members.length],
    ['已拥有', owned],
    ['未拥有', members.length - owned],
    ['可升级', members.filter((id) => readyUpgrade(h, id)).length],
  ] as const
  const list = members.filter((id) => {
    const unit = h.units[id],
      r = roles[id]
    return (
      (own === '全部' || (own === '已拥有' ? !!unit : own === '未拥有' ? !unit : readyUpgrade(h, id))) &&
      (org === 'all' || r.org === org) &&
      (
        r.name +
        r.rank +
        ' ' +
        organizations[r.org].name +
        ' ' +
        r.skill +
        ' ' +
        skillChoices(id)
          .map((k) => abilities[k].name)
          .join(' ')
      ).includes(text.trim())
    )
  })
  function priority(id: string) {
    const unit = h.units[id]
    if (order === 'rank') return ranks.indexOf(roles[id].rank)
    if (order === 'level') return unit?.level ?? 0
    if (order === 'copies') return unit?.copies ?? 0
    return 0
  }
  list.sort(ownedFirst(h.units, priority))
  const visit = useCallback(
    (id: string) => {
      if (roles[id].side !== side) {
        filter(roles[id].side)
        group('all')
        search('')
        choose('全部')
      }
      change('战术技能')
      select(id)
      open(true)
    },
    [side],
  )
  function reset() {
    choose('全部')
    group('all')
    search('')
    open(false)
  }
  function filtering(fn: () => void) {
    open(false)
    fn()
  }
  function back() {
    open(false)
    if (!list.length) reset()
  }
  useEffect(() => {
    if (!opened) return
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape' || document.querySelector('.veil,dialog[open]')) return
      e.preventDefault()
      back()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [opened, list.length])
  return (
    <section className={'hub-screen barracks' + (opened ? ' open-record' : '')}>
      <HubTitle
        title={opened ? '特员数据' : '特员档案'}
        caption={opened ? 'PROFILE' : 'SPECIALISTS'}
        go={hub.go}
      >
        <button
          onClick={() => show(true)}
          className="supply-counter"
          aria-label={'培养说明 · 训练手册 ' + h.manuals + ' · 进阶芯片 ' + h.chips}
        >
          <BookOpenText className="book-symbol" />
          {h.manuals}
          <Cpu className="chip-symbol" />
          {h.chips}
          <CircleHelp size={16} />
        </button>
      </HubTitle>
      <div className="roster-layout">
        <div className="roster-shelf">
          <div className="file-toolbar">
            <div className="own-switch" role="group" aria-label="持有状态">
              {filters.map(([label, n]) => (
                <button
                  key={label}
                  aria-pressed={own === label}
                  onClick={() => filtering(() => choose(label))}
                >
                  {label}
                  <small>{n}</small>
                </button>
              ))}
            </div>
            <div className="hero-filters">
              <select
                aria-label="特员排序"
                value={order}
                onChange={(e) => filtering(() => sortBy(e.target.value))}
              >
                <option value="rank">稀有度优先</option>
                <option value="code">档案编号</option>
                <option value="level">等级优先</option>
                <option value="copies">同名卡优先</option>
              </select>
              <select
                aria-label="按组织筛选"
                value={org}
                onChange={(e) => filtering(() => group(e.target.value))}
              >
                <option value="all">全部组织</option>
                {groups.map((k) => (
                  <option value={k} key={k}>
                    {organizations[k].name}
                  </option>
                ))}
              </select>
              <label>
                <Search size={15} />
                <input
                  type="search"
                  placeholder="特员 / 技能"
                  aria-label="搜索特员或技能"
                  value={text}
                  onChange={(e) => filtering(() => search(e.target.value))}
                />
              </label>
            </div>
          </div>
          {list.length ? (
            <Roster sortBy={order} ids={list} heroes={h} picked={picked} visit={visit} opened={opened} />
          ) : (
            <div className="empty-log">
              <Search />
              <p>
                {own === '可升级' && !filters[3][1]
                  ? '还没有材料齐备的特员，完成主线或任务可以获得材料。'
                  : '没有符合条件的特员'}
              </p>
              <button className="metal-btn" onClick={reset}>
                查看全部
              </button>
            </div>
          )}
        </div>
        {!opened && (
          <div className="faction-tabs" role="group" aria-label="阵营">
            {(['runner', 'hunter'] as const).map((s) => {
              const active = s === side
              const roster = heroIds.filter((id) => roles[id].side === s)
              return (
                <button
                  key={s}
                  aria-label={teamName[s]}
                  aria-pressed={active}
                  data-faction={s}
                  onClick={() => {
                    if (active) return
                    filter(s)
                    group('all')
                    search('')
                  }}
                >
                  <FactionMark side={s} />
                  <strong>{teamName[s]}</strong>
                  <span>
                    {roster.filter((id) => h.units[id]).length}
                    <i>/</i>
                    {roster.length}
                  </span>
                </button>
              )
            })}
          </div>
        )}
        {opened && (
          <RecordCard
            hub={hub}
            key={picked}
            id={picked}
            visit={visit}
            page={page}
            change={change}
            cycle={
              list.length > 1 && list.includes(picked)
                ? (by) => select(list[(list.indexOf(picked) + by + list.length) % list.length])
                : undefined
            }
            back={back}
            help={() => show(true)}
          />
        )}
      </div>
      {help && <TrainingGuide close={() => show(false)} go={hub.go} />}
    </section>
  )
}
