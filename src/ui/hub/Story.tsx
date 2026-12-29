import { useEffect, useRef, useState } from 'react'
import {
  Check,
  ChevronRight,
  ChevronsRight,
  CircleHelp,
  Compass,
  Flag,
  LockKeyhole,
  MapPin,
  UsersRound,
  Play,
  RotateCcw,
  Star,
  Ticket,
  TrainFront,
} from 'lucide-react'
import { practices } from './FieldLesson'
import { organizations } from '../../game/roles'
import { StoryChannel, Tracks, tracks } from './ChapterScene'
import { cityBoard, modes } from '../../maps/catalog'
import { abilities } from '../../game/abilities'
import { knownSkills, permittedSkill } from '../../game/availability'
import { conditions, layout } from './endgame'
import { roles, rankColor } from '../../game/roles'
import { asset } from '../assets'
import { Dialog, Face, pad, teamColor, teamName } from '../shared'
import type { Session } from '../session'
import { HubTitle, type HubState } from './Kit'
import {
  chapters,
  availableCrew,
  chapterOpen,
  dailyRepeatLimit,
  lessonDrop,
  lessons,
  lessonMentor,
  lessonRecruit,
  frontier,
  objectives,
  passed,
  stageById,
  stages,
  prizeFor,
  repeatDrops,
  stars,
  storyStars,
  trainingPrize,
  tutorialParts,
  unlocked,
  validStage,
  type Stage,
  type StoryReport,
} from './campaign'
import { cityScene } from './cities'
import { Loot, MaterialIcon } from './Resources'
import { materialById } from './materials'
import { currencies } from './store'

export function Rating({ mask }: { mask: number }) {
  return (
    <span className="chapter-stars" aria-label={stars(mask) + ' 星'}>
      {[1, 2, 4].map((bit) => (
        <Star key={bit} size={14} className={mask & bit ? 'won' : ''} fill="currentColor" />
      ))}
    </span>
  )
}
function TransitGoals({ stage, mask, session }: { stage: Stage; mask: number; session?: Session }) {
  const live = session && objectives(session)
  return (
    <ol className="transit-goals">
      {stage.goals.map((goal, i) => {
        const progress = live?.[i],
          done = progress ? progress.done : !!(mask & (1 << i))
        return (
          <li key={i} className={done ? 'complete' : ''}>
            <Star size={15} fill={done ? 'currentColor' : 'transparent'} />
            <em>{i === 0 ? '主目标' : '加分'}</em>
            <span>{goal.text}</span>
            {progress && <b>{progress.done ? <Check size={16} /> : progress.value + ' / ' + goal.target}</b>}
          </li>
        )
      })}
    </ol>
  )
}
export function StageTracker({ session, close }: { session: Session; close: () => void }) {
  const t = validStage(session)
  if (!t) return null
  return (
    <Dialog title={'主线 ' + t.id + ' · ' + t.title} close={close}>
      <div className="scroll-inner stage-brief">
        <b>
          {cityBoard(t.city).title}　/　{teamName[t.side]}　/　{modes[session.s.map.mode!].name}
        </b>
        <p>{t.text}</p>
        <p>{conditions[t.scene].note}</p>
        <TransitGoals stage={t} mask={0} session={session} />
        <p>对局结束后判定。达成主目标可通关，另外两颗星可以分多局收集，每次都要同时达成主目标。</p>
      </div>
    </Dialog>
  )
}
export function StoryResult({
  session,
  report,
  back,
}: {
  session: Session
  report?: StoryReport
  back: () => void
}) {
  const t = validStage(session)
  if (!t) return null
  const done = !!(report?.earned && report.earned & 1)
  return (
    <div className="stage-recap">
      <div>
        <strong>
          {t.id}　{t.title}　·　{report ? (done ? '通关' : '主目标未达成') : '未记录'}
        </strong>
        <Rating mask={report?.earned ?? 0} />
      </div>
      <TransitGoals stage={t} mask={0} session={session} />
      {done && <p>{report?.added && report.added & 1 ? '首通补给已送达' : '重访补给已送达'}</p>}
      <div>
        <small>
          {!report
            ? '请先在主线解锁此关'
            : !done
              ? '需在同局达成主目标，才能计入加分星'
              : report.added
                ? '新增 ' + stars(report.added) + ' 星'
                : '本局没有新增星星'}
        </small>
        <button className="link-btn" onClick={back}>
          返回主线
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  )
}

export function StoryPage({
  start,
  play,
  tutorial,
  ...hub
}: HubState & {
  start?: string
  play: (s: Stage, role: string, skill: string) => void
  tutorial: (part: number) => void
}) {
  const story = hub.profile.story
  const current = frontier(story)
  const [choice, choose] = useState(() => {
    const requested = stageById(start)
    return start === '0'
      ? undefined
      : requested && chapterOpen(story, requested.chapter)
        ? requested
        : current
  })
  const [part, select] = useState(Math.min(story.lesson, tutorialParts - 1))
  const [help, explain] = useState(false)
  const [tech, brief] = useState(false)
  const chapter = choice?.chapter ?? 0
  const section = stages.filter((s) => s.chapter === chapter)
  const enabled = choice ? unlocked(story, choice) : part <= story.lesson
  const mask = choice ? (story.flags[choice.id] ?? 0) : 0
  const reward = lessonMentor(part)
  const [slot, pickSlot] = useState<{ stage: string; role: string; skill?: string }>()
  const [swapping, swap] = useState(false)
  const units = hub.profile.heroes.units
  const crew = choice ? availableCrew(choice, units) : []
  const who = choice ? (slot?.stage === choice.id && crew.includes(slot.role) ? slot.role : crew[0]) : reward
  const pins = crew.slice(0, 3)
  if (who && crew.length > 3 && !pins.includes(who)) pins[2] = who
  const practice = choice && practices[choice.id]
  const equipped = permittedSkill(units, who, choice && slot?.stage === choice.id ? slot.skill : undefined)
  const choices = knownSkills(who, units)
  const stations = choice ? layout(choice) : undefined
  const claimed = choice ? !!mask : part < story.lesson
  const drops = choice ? repeatDrops(choice) : [lessonDrop(part)]
  const remaining = Math.max(0, dailyRepeatLimit - (hub.profile.day.replayDrops ?? 0))
  const completed = chapter ? section.filter((t) => story.flags[t.id]).length : story.lesson
  const startOpen = !chapter || unlocked(story, section[0])
  const finished = completed === tracks[chapter].length
  const eventTitle = choice?.title ?? lessons[part][0]
  const eventCode = choice?.id ?? '0-' + (part + 1)
  const firstMission = choice ? stages[stages.indexOf(choice) - 1]?.id : undefined
  const location = choice?.city ?? '上海'
  const board = cityBoard(location)
  const scene = cityScene(board.id)
  const playlist = useRef<HTMLDivElement>(null)
  const active = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    active.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
    if (playlist.current) playlist.current.scrollTop = 0
  }, [chapter])
  useEffect(() => {
    if (playlist.current) playlist.current.scrollTop = 0
  }, [choice, part])
  function jump(n: number) {
    if (!chapterOpen(story, n)) return
    choose(stages.find((t) => t.chapter === n && !story.flags[t.id]) ?? stages.find((t) => t.chapter === n))
    select(Math.min(story.lesson, tutorialParts - 1))
  }
  function advance() {
    if (choice && !crew.includes(who)) return
    if (!enabled) {
      choose(current)
      select(Math.min(story.lesson, tutorialParts - 1))
      return
    }
    if (choice) play(choice, who, equipped)
    else tutorial(part)
  }
  return (
    <section className="hub-screen story-page">
      <HubTitle title="主线行动" caption="STORY" go={hub.go}>
        <div className="story-counter">
          <Flag size={16} />
          {passed(story)} / {stages.length}
          <Star size={16} fill="currentColor" />
          {storyStars(story)} / {stages.length * 3}
        </div>
        <button className="metal-btn story-help" onClick={() => explain(true)} aria-label="主线说明">
          <CircleHelp size={16} />
          <span>规则</span>
        </button>
      </HubTitle>
      <div className="story-layout">
        <div className="chapters" aria-label="选择章节" role="group">
          {chapters.map(([title], index) => {
            const group = stages.filter((s) => s.chapter === index)
            const locked = !chapterOpen(story, index)
            const count = index ? group.filter((t) => story.flags[t.id]).length : story.lesson
            const total = index ? group.length : tutorialParts
            return (
              <button
                key={index}
                data-chapter={index}
                disabled={locked}
                title={locked ? (index === 1 ? '请先完成第零章' : '请先通关上一章') : title}
                aria-pressed={index === chapter}
                ref={index === chapter ? active : undefined}
                onClick={() => jump(index)}
              >
                {!locked && <progress value={count} max={total} aria-label="章节进度" />}
                <i>{pad(index)}</i>
                <span>
                  <b>{locked ? '未解锁' : title}</b>
                  <small>
                    {locked ? (
                      '第 ' + index + ' 章'
                    ) : (
                      <>
                        {index ? '第 ' + index + ' 章' : '新手教学'}　{count}/{total}
                      </>
                    )}
                  </small>
                </span>
                {locked ? (
                  <LockKeyhole size={15} />
                ) : count === total ? (
                  <Check size={17} />
                ) : (
                  <ChevronRight size={17} />
                )}
              </button>
            )
          })}
        </div>
        <div className="story-main">
          <div className="operation-map">
            <div className="chapter-art">
              <img key={scene.file} src={asset(scene.file)} alt={board.title} />
              <div className="chapter-copy" key={chapter}>
                <small>CHAPTER　{pad(chapter)}</small>
                <h2>{chapters[chapter][0]}</h2>
                <p>{chapters[chapter][1]}</p>
              </div>
              <span>
                <MapPin size={15} />
                {board.title}　·　{chapter ? modes[board.mode!].name : '实操教学'}
              </span>
            </div>
            <div
              className="station-path broad-route"
              key={chapter}
              role="group"
              aria-label={'第 ' + chapter + ' 章站点'}
            >
              <Tracks chapter={chapter} completed={completed} />
              {tracks[chapter].map(([x, y], i) => {
                const t = section[i]
                const code = t?.id ?? '0-' + (i + 1)
                const done = t ? !!story.flags[t.id] : i < completed
                const can = t ? unlocked(story, t) : i <= story.lesson
                const selected = t ? choice === t : part === i
                return (
                  <button
                    key={code}
                    data-lesson={t ? undefined : i}
                    data-stage={t?.id}
                    data-practice={t && practices[t.id] ? true : undefined}
                    aria-current={can && !done ? 'step' : undefined}
                    data-final={t?.finale || undefined}
                    data-side={t?.side}
                    aria-label={code + ' ' + (t?.title ?? lessons[i][0])}
                    aria-pressed={selected}
                    className={done ? 'passed' : can ? 'next' : 'sealed'}
                    onClick={() => (t ? choose(t) : select(i))}
                    style={{ left: x + '%', top: y + '%' }}
                  >
                    <i>
                      {can ? (
                        done ? (
                          <Check size={21} />
                        ) : (
                          <TrainFront size={21} />
                        )
                      ) : (
                        <LockKeyhole size={19} />
                      )}
                    </i>
                    <span>
                      <b>
                        {code}
                        {t && practices[t.id] && <i className="field-mark">实训</i>}
                      </b>
                      {t ? <em>{t.finale ? '章末' : t.title}</em> : lessons[i][0]}
                      <small>
                        {t ? (
                          can ? (
                            <Rating mask={story.flags[t.id] ?? 0} />
                          ) : (
                            cityBoard(t.city).title
                          )
                        ) : done ? (
                          '已完成'
                        ) : can ? (
                          '可训练'
                        ) : (
                          '待解锁'
                        )}
                      </small>
                    </span>
                  </button>
                )
              })}
            </div>
            <StoryChannel
              chapter={chapter}
              key={'channel-' + chapter}
              open={startOpen}
              done={finished}
              file={scene.file}
              soundOn={hub.soundOn}
            />
          </div>
          <div className="stage-detail" data-finale={choice?.finale || undefined}>
            <div key={choice?.id ?? part} className="stage-script" ref={playlist}>
              <div className="operation-title">
                <i>{eventCode}</i>
                <h3>{eventTitle}</h3>
                {enabled ? choice ? <Rating mask={mask} /> : null : <LockKeyhole size={17} />}
              </div>
              <strong>
                {choice ? (
                  <>
                    <TrainFront size={18} />
                    <b style={{ color: teamColor[choice.side] }}>{teamName[choice.side]}</b>　 夜渡{' '}
                    {board.settings.runners} · 巡轨 {board.settings.hunters}　·　余 {choice.rounds} 轮
                  </>
                ) : (
                  <>
                    <Compass size={18} />
                    第零章 · {lessons[part][1]}
                  </>
                )}
              </strong>
              {!enabled && (
                <p className="lock-condition">
                  需先完成
                  {choice ? (firstMission ? '主线 ' + firstMission : '第零章') : '第零章第 ' + part + ' 节'}
                </p>
              )}

              {choice?.organization && (
                <div className="crew-limit">
                  <LockKeyhole size={13} />
                  {organizations[choice.organization].name} 专属行动
                </div>
              )}
              {practice && <div className="crew-limit lesson-tag">随行实训 · {practice.title}</div>}
              <p>{choice?.text ?? lessons[part][2]}</p>
              {choice ? (
                <TransitGoals stage={choice} mask={mask} />
              ) : (
                <div className="lesson-overview">
                  <b>跟着亮起的位置操作</b>
                  {lessonRecruit(part) ? '本节首通可获得 A 级特员' : '再完成下一节可获得 A 级特员'}
                  {roles[reward].name}。
                </div>
              )}
              {choice && stations && (
                <>
                  <p className="mode-brief">
                    <b>
                      {choice.finale ? '章末战 · ' : ''}
                      {conditions[choice.scene].title}
                    </b>
                    　从{choice.side === 'runner' ? stations.origins[0] : stations.chasers[0]}接手。
                    {conditions[choice.scene].note}
                  </p>
                  <div className="mission-loot">
                    <b>{mask ? '重访' : '首通'}</b>
                    <Loot value={prizeFor(choice, !mask)} labels />
                  </div>
                </>
              )}
              <section className="repeat-drops" aria-label="重访材料" data-capped={!remaining}>
                <div>
                  <b>重访掉落 · {drops.reduce((sum, item) => sum + item.chance, 0)}% 获得一件</b>
                  <span>
                    {remaining ? `今日剩余 ${remaining}/${dailyRepeatLimit} 件` : '今日已达上限 · 零点刷新'}
                  </span>
                </div>
                <ul>
                  {drops.map(({ id, chance }) => (
                    <li key={id}>
                      <MaterialIcon id={id} />
                      {materialById[id].name}
                      <strong>{chance}%</strong>
                    </li>
                  ))}
                </ul>
              </section>
            </div>
            <div className="chapter-launch">
              {choice ? (
                <div className="mission-squad">
                  <div className="mission-roster" aria-label="选择本关特员">
                    {pins.map((id) => (
                      <button
                        key={id}
                        className="mission-seat"
                        data-operative={id}
                        aria-pressed={who === id}
                        onClick={() => pickSlot({ stage: choice.id, role: id })}
                        title={roles[id].name + ' · ' + abilities[permittedSkill(units, id)].desc}
                      >
                        <Face id={id} />
                        <b style={{ color: rankColor[roles[id].rank] }}>{roles[id].rank}</b>
                        <span>{roles[id].name}</span>
                        {choice.options.includes(id) && <em>荐</em>}
                      </button>
                    ))}
                    <button
                      className="mission-seat crew-swap"
                      aria-label="更换出战特员"
                      onClick={() => swap(true)}
                    >
                      <UsersRound />
                      <span>换人</span>
                    </button>
                  </div>
                  <button
                    className="mission-skill"
                    aria-label="查看和选择携带技能"
                    onClick={() => brief(true)}
                  >
                    <span>Lv.{units[who]!.level}</span>
                    <b>
                      {abilities[equipped].name}
                      <ChevronRight size={14} />
                    </b>
                  </button>
                </div>
              ) : (
                <>
                  {lessonRecruit(part) && (
                    <button className="access-pass" onClick={() => hub.go('heroes', reward)}>
                      <Face id={reward} />
                      <span>
                        <small>
                          <Ticket size={14} />
                          {claimed ? '已领取' : '首通 · A 级特员'}
                        </small>
                        <b>{roles[reward].name} × 1</b>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  )}
                  <Loot value={trainingPrize(part, !claimed)} />
                </>
              )}
              <button className={'begin-stage ' + (enabled ? 'signal-btn' : 'metal-btn')} onClick={advance}>
                {!enabled ? (
                  <>
                    <LockKeyhole size={16} />
                    前往{current ? current.id : '第零章'}
                  </>
                ) : claimed ? (
                  <>
                    <RotateCcw size={17} />
                    重新挑战
                  </>
                ) : (
                  <>
                    <Play size={16} fill="currentColor" />
                    {choice ? '开始挑战' : story.lesson ? '继续教学' : '开始教学'}
                  </>
                )}
                <ChevronsRight size={18} />
              </button>
            </div>
          </div>
        </div>
      </div>
      {swapping && choice && (
        <Dialog title="更换出战特员" close={() => swap(false)} wide>
          <div className="scroll-inner crew-picker">
            <p>
              <b style={{ color: teamColor[choice.side] }}>{teamName[choice.side]}</b>
              {choice.organization
                ? '仅限' + organizations[choice.organization].name
                : '所有组织'}　·　可出战 {crew.length} 人
            </p>
            <div className="crew-options">
              {crew.map((id) => (
                <button
                  key={id}
                  data-replace={id}
                  aria-pressed={id === who}
                  onClick={() => {
                    pickSlot({ stage: choice.id, role: id })
                    swap(false)
                  }}
                >
                  <Face id={id} />
                  <span>
                    <b>
                      {roles[id].name} <i style={{ color: rankColor[roles[id].rank] }}>{roles[id].rank}</i>
                    </b>
                    <small>{organizations[roles[id].org].name}</small>
                    <small>
                      Lv.{units[id]?.level} · {abilities[permittedSkill(units, id)].name}
                    </small>
                  </span>
                  {choice.options.includes(id) && <em>推荐</em>}
                  {id === who && <Check size={16} />}
                </button>
              ))}
            </div>
            <p>只能接管自己拥有的特员。换人保留本席的位置、手牌和任务进度。带「荐」的是本关推荐人选。</p>
          </div>
        </Dialog>
      )}
      {tech && choice && (
        <Dialog title={roles[who].name + ' · 出战技能'} close={() => brief(false)}>
          <div className="scroll-inner pull-notes">
            <h3>被动 · {roles[who].skill}</h3>
            <p>{roles[who].desc}</p>
            <h3>主动 · 选择一项带入本关</h3>
            <div className="case-abilities">
              {choices.map((id) => (
                <button
                  key={id}
                  data-ability={id}
                  aria-pressed={equipped === id}
                  onClick={() => {
                    pickSlot({ stage: choice.id, role: who, skill: id })
                    brief(false)
                  }}
                >
                  <b>
                    {abilities[id].name}
                    <small>冷却 {abilities[id].cooldown} 轮</small>
                    {equipped === id && <Check size={16} />}
                  </b>
                  <span>{abilities[id].desc}</span>
                </button>
              ))}
            </div>
          </div>
        </Dialog>
      )}
      {help && (
        <Dialog title="主线行动规则" close={() => explain(false)}>
          <div className="scroll-inner pull-notes">
            <h3>第零章 · 八节实操</h3>
            <p>
              每节只练一个动作。先读提示，再点亮起的位置。每节单独记录进度，随时可以重练。每两节有一名 A 级特员加入队伍。完成八节后开启第 1 章。自由对局随时开放。
            </p>
            <h3>七章 · 五十六个残局</h3>
            <p>
              第零章有指定教学特员。之后只可使用已拥有的特员。点「换人」选同阵营队员，专属行动还有组织限制。带「实训」的关卡会在棋盘上讲解新规则。通关本章全部八关，才能查看下一章。
            </p>
            <h3>通关与补星</h3>
            <p>
              对局结束时完成主目标即可通关。两颗加分星可分多局收集，每次都需完成主目标。点击棋盘上的主线标志查看进度。
            </p>
            <h3>行动补给</h3>
            <p>
              首通领取{currencies.tickets}、材料与{currencies.coins}。重访通关必得{currencies.coins}
              ，另有机会获得一件材料。 每天通过重访最多获得 {dailyRepeatLimit}{' '}
              件材料，教学关和普通关共用，零点刷新。首通不占额度。 章节开场与尾声的通信可重听，不影响奖励。
            </p>
          </div>
        </Dialog>
      )}
    </section>
  )
}
