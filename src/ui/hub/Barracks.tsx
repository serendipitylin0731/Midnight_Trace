import { Roster } from './Roster'
import { Portrait } from './Portrait'
import { TacticalData, TeamLinks, Development, panels, type PanelName } from './Dossier'
import { profiles, badgeCode } from './profiles'
import { reachLabel } from '../../game/sight'
import { useCallback, useEffect, useState, type CSSProperties } from 'react'
import {
  ArrowUp,
  BookOpenText,
  Box,
  Check,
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
import { roles, organizations, teams } from '../../game/roles'
import { abilities, skillChoices, skillTypes } from '../../game/abilities'
import { knownSkills, maxLevel } from '../../game/availability'
import { Dialog, Face, teamName, pad } from '../shared'
import { CostumeArt, Insignia, useLook } from '../Look'
import { appearance } from '../appearance'
import { skinOf } from './collection'
import { sound } from '../sfx'
import { heroIds, isHero, ownedCount, prices, readyUpgrade, bonus, type Heroes } from './heroes'
import { HubTitle, type HubState } from './Kit'
import { Loot } from './Resources'
import { stages, tutorialParts } from './campaign'

export const tone = (id: string, skin?: string) =>
  ({ '--hue': appearance(id, skin).accent, '--group': organizations[roles[id].org].color }) as CSSProperties
export function acquire(hub: HubState, id: string) {
  hub.apply({ type: 'target', id })
  hub.go('draw', roles[id].side)
}
export function TrainingGuide({ close, go }: { close: () => void; go: HubState['go'] }) {
  return (
    <Dialog title="招募与培养" close={close}>
      <div className="scroll-inner pull-notes training-guide">
        <h3>从哪获得特员卡</h3>
        <p>
          在逃跑者或追踪者池中指定一名特员，最多 5 抽必得。同名卡只能给该特员升级。未拥有的特员首次获得时以 1
          级加入。主线每关首通也送一张指定特员卡。
        </p>
        <h3>逐级解锁主动技能</h3>
        <p>
          所有特员从 1
          级起拥有被动和专属主动。升级只增加可选技能，每局可带一项。设为默认后，下次盲选时仍可以更换。
        </p>
        {prices.map((price, i) => (
          <div className="training-line" key={i}>
            <strong>
              Lv.{i + 2}　{['组织', '稳步', '交棒', '精研'][i]}
            </strong>
            <Loot value={price} labels />
          </div>
        ))}
        <h3>获得升级材料</h3>
        <p>
          每完成一局有真人参与的比赛，获得 3 张招募券和 4 本训练手册。任务与主线也能获得这两种资源。
          同名卡够升至满级后，每张多余卡自动转成 {bonus.manuals} 本手册。
        </p>
        <h3>每日进阶芯片</h3>
        <p>
          每天第一局得 2 枚，第二局再得 1 枚，结算自动入账。第零章首次毕业另得 1
          枚。主线与自由对局合并计数，按本机零点刷新。已获得的芯片永久保留。观战、重播和中途退出不发放。
        </p>
        <div className="study-links">
          <button className="metal-btn" onClick={() => go('tasks')}>
            去做任务
          </button>
          <button className="signal-btn" onClick={() => go('story')}>
            挑战主线
          </button>
        </div>
      </div>
    </Dialog>
  )
}
export function HeroTile({
  id,
  heroes,
  onClick,
  selected,
}: {
  id: string
  heroes: Heroes
  onClick: () => void
  selected: boolean
}) {
  const unit = heroes.units[id],
    hero = roles[id]
  const ready = readyUpgrade(heroes, id)
  const look = useLook(id)
  const label = unit ? 'Lv.' + unit.level : '未拥有'
  return (
    <button
      className={'hero-tile' + (unit ? '' : ' undiscovered')}
      data-hero={id}
      style={tone(id, look.variant)}
      aria-label={hero.name + ' · ' + label}
      aria-pressed={selected}
      onClick={onClick}
    >
      <Face id={id} />
      <span className="portrait-tint" />
      <Insignia role={id} />
      <span className="tile-rank">
        {unit ? (
          <b>{label}</b>
        ) : (
          <>
            <LockKeyhole size={12} />
            {label}
          </>
        )}
      </span>
      {ready && (
        <i title="可升级">
          <ChevronsUp size={17} />
        </i>
      )}
      <span className="tile-name">
        {hero.name}
        {unit && (
          <small>
            <Layers3 />
            {unit.copies}
          </small>
        )}
      </span>
    </button>
  )
}
export function Costs({ h, id }: { h: Heroes; id: string }) {
  const unit = h.units[id],
    price = unit && prices[unit.level - 1]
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
  board,
  setBoard,
  station,
  setStation,
}: {
  hub: HubState
  id: string
  back: () => void
  help: () => void
  page: PanelName
  change: (page: PanelName) => void
  visit: (id: string) => void
  cycle?: (by: number) => void
  board: string
  setBoard: (board: string) => void
  station: string
  setStation: (s: string) => void
}) {
  const h = hub.profile.heroes,
    unit = h.units[id],
    hero = roles[id],
    level = unit?.level ?? 0
  const look = useLook(id)
  const skin = skinOf(hub.profile.items, id)
  const displayed = hub.profile.items.showcase === id
  const options = skillChoices(id)
  const [choice, select] = useState(unit?.ability ?? id)
  const [confirm, ask] = useState<number>()
  const [got, announce] = useState<number>()
  const [startStory, play] = useState(false)
  const [portrait, inspect] = useState(false)
  const available = knownSkills(id, h.units)
  const current = abilities[choice]
  const number = options.indexOf(choice) + 1
  const unlocked = number <= level
  const can = readyUpgrade(h, id)
  const price = prices[level - 1]
  const nextSkill = abilities[options[level]]
  const mission = stages.find((t) => t.reward === id)
  const cardSource =
    id === 'swift' && hub.profile.story.lesson < tutorialParts
      ? '第零章教学'
      : mission && !(hub.profile.story.flags[mission.id] & 1)
        ? mission.id + ' ' + mission.title
        : ''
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
    change('技能配置')
    select(options[after - 1])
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
    <article className="hero-reader" data-reader={id} style={tone(id, look.variant)}>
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
          <span>{badgeCode(id)}</span>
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
              {options.map((v, i) => (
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
        <div className="figure-actions">
          {unit && (
            <button
              className="standby-access"
              disabled={displayed}
              onClick={() => {
                if (hub.apply({ type: 'showcase', id }).next.items.showcase === id)
                  hub.note('大厅展示已更换为' + hero.name)
              }}
            >
              {displayed ? '展示中' : '设为展示'}
            </button>
          )}
          {skin && (
            <button className="look-access" onClick={() => hub.go('closet', skin)}>
              皮肤
            </button>
          )}
          <button className="gallery-access" onClick={() => hub.preview(id)}>
            <Box size={15} />
            3D 展台
          </button>
        </div>
      </div>
      {portrait && <Portrait start={id} close={() => inspect(false)} />}

      <div className="dossier-tabs" role="group" aria-label="特员数据面板">
        {panels.map((name) => {
          const Icon = { 战术数据: Target, 技能配置: Zap, 组织搭档: Users, 培养计划: BookOpenText }[name]
          return (
            <button key={name} aria-pressed={name === page} onClick={() => change(name)}>
              <Icon aria-hidden />
              {name}
            </button>
          )
        })}
      </div>
      <div className="hero-info" key={page}>
        {page === '战术数据' ? (
          <TacticalData
            id={id}
            profile={hub.profile}
            board={board}
            setBoard={setBoard}
            station={station}
            setStation={setStation}
          />
        ) : page === '组织搭档' ? (
          <TeamLinks id={id} profile={hub.profile} visit={visit} />
        ) : page === '培养计划' ? (
          <Development id={id} profile={hub.profile} help={help} />
        ) : (
          <>
            <div className="skill-heading">
              <Shield size={16} />
              被动 · {hero.skill}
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
                已解锁 {available.length} / {maxLevel}　·　每局选一项
              </small>
            </div>
            <div className="skill-track">
              {options.map((skill, i) => (
                <button
                  aria-pressed={choice === skill}
                  data-skill={skill}
                  className={i >= level ? 'locked' : ''}
                  key={skill}
                  onClick={() => select(skill)}
                >
                  <small>
                    {i >= level ? <LockKeyhole /> : unit?.ability === skill ? <Check /> : null}Lv.{i + 1}
                  </small>
                  <b>{abilities[skill].name}</b>
                </button>
              ))}
            </div>
            <div className="tech-detail">
              <div>
                <strong>{current.name}</strong>
                <small>
                  {skillTypes[number - 1]} · 冷却 {current.cooldown} 轮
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
                  升至 {level + 1} 级 · 解锁{nextSkill.name}
                  <button onClick={help}>
                    材料来源 <ChevronRight size={15} />
                  </button>
                </div>
                <Costs h={h} id={id} />
              </>
            ) : null}
          </>
        )}
        {cardSource && (page === '培养计划' || page === '技能配置') && (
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
            {unit ? '定向招募' : '前往招募 ' + hero.name}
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
                  : '还差 ' + (price.manuals - h.manuals) + ' 本手册'}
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
            <button className="primary" onClick={() => hub.go('story', mission?.id ?? '0')}>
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
            <h2>解锁 · {nextSkill.name}</h2>
            <p>{nextSkill.desc}</p>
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
            <h2>新技能 · {current.name}</h2>
            <p>{current.desc}</p>
            <small>默认技能可随时在特员页或本局盲选时更换。</small>
          </div>
          <div className="dialog-foot">
            <button className="link-btn" onClick={() => announce(undefined)}>
              继续培养
            </button>
            <button className="primary" onClick={equip}>
              设为默认技能
            </button>
          </div>
        </Dialog>
      )}
    </article>
  )
}
export function Barracks({
  start,
  initialBoard,
  ...hub
}: HubState & { start?: string; initialBoard: string }) {
  const [board, setBoard] = useState(initialBoard)
  const [station, setStation] = useState('')
  const [page, change] = useState<PanelName>('战术数据')
  const h = hub.profile.heroes
  const [picked, select] = useState(start && isHero(start) ? start : 'swift')
  const [opened, open] = useState(!!start)
  const [own, choose] = useState('全部')
  const [side, filter] = useState('all')
  const [org, group] = useState('all')
  const [text, search] = useState('')
  const [help, show] = useState(false)
  const [order, sortBy] = useState('owned')
  const owned = ownedCount(h)
  const groups = side === 'all' ? [...teams.runner, ...teams.hunter] : teams[side as 'runner' | 'hunter']
  const filters = [
    ['全部', heroIds.length],
    ['已拥有', owned],
    ['未拥有', heroIds.length - owned],
    ['可升级', heroIds.filter((id) => readyUpgrade(h, id)).length],
  ] as const
  const list = heroIds.filter((id) => {
    const unit = h.units[id],
      r = roles[id]
    return (
      (own === '全部' || (own === '已拥有' ? !!unit : own === '未拥有' ? !unit : readyUpgrade(h, id))) &&
      (side === 'all' || side === r.side) &&
      (org === 'all' || r.org === org) &&
      (
        r.name +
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
    if (order === 'level') return unit?.level ?? 0
    if (order === 'copies') return unit?.copies ?? -1
    return Number(!!unit)
  }
  if (order !== 'code') list.sort((a, b) => priority(b) - priority(a))
  const visit = useCallback((id: string) => {
    change('战术数据')
    select(id)
    open(true)
  }, [])
  function reset() {
    choose('全部')
    filter('all')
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
                <option value="owned">已拥有优先</option>
                <option value="code">档案编号</option>
                <option value="level">等级优先</option>
                <option value="copies">同名卡优先</option>
              </select>
              <select
                aria-label="按阵营筛选"
                value={side}
                onChange={(e) =>
                  filtering(() => {
                    filter(e.target.value)
                    group('all')
                  })
                }
              >
                <option value="all">全部阵营</option>
                <option value="runner">逃跑者</option>
                <option value="hunter">追踪者</option>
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
            <Roster ids={list} heroes={h} picked={picked} visit={visit} opened={opened} />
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
        {opened && (
          <RecordCard
            hub={hub}
            key={picked}
            id={picked}
            board={board}
            setBoard={setBoard}
            station={station}
            setStation={setStation}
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
