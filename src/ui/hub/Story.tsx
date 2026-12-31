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
  Minus,
  Plus,
  Zap,
  Star,
  Ticket,
  TrainFront,
} from 'lucide-react'
import { useStamina, Stamina } from './Stamina'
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
  firstPrizeClaimed,
  stageCost,
  stageCosts,
  staminaCap,
  staminaInterval,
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
import { coinLabel } from './coinRewards'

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
        <p>只看你的操作。完成主目标即可通关，单局完成全部三个目标才能领取三星首通奖励。</p>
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
      {done && <p>{report?.firstPrize ? '三星首通补给已送达' : '常规补给已送达'}</p>}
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

function AutoStage({
  hub,
  stage,
  stamina,
  close,
}: {
  hub: HubState
  stage: Stage
  stamina: number
  close: () => void
}) {
  const cost = stageCost(stage)
  const limit = Math.floor(stamina / cost)
  const [count, setCount] = useState(1)
  const total = count * cost
  const coins = prizeFor(stage, false).coins
  const submit = () => {
    const { award } = hub.apply({ type: 'autoStage', id: stage.id, count })
    if (award) close()
    else hub.note('当前体力或关卡进度已变化，请重新选择')
  }
  return (
    <Dialog title="代理行动" close={close}>
      <div className="scroll-inner confirm-swap order-review auto-review">
        <h3>
          {stage.id}　{stage.title}
        </h3>
        <p>
          每次消耗 {cost} 体力，随机获得 {coinLabel(coins)} 枚{currencies.coins}
          。材料按常规概率逐次结算。代理不补星，不领取三星首通奖励。
        </p>
        <div className="order-stepper">
          <button
            className="metal-btn"
            aria-label="减少代理次数"
            disabled={count <= 1}
            onClick={() => setCount(count - 1)}
          >
            <Minus />
          </button>
          <strong aria-live="polite">{count} 次</strong>
          <button
            className="metal-btn"
            aria-label="增加代理次数"
            disabled={count >= limit}
            onClick={() => setCount(count + 1)}
          >
            <Plus />
          </button>
          <button className="metal-btn auto-max" disabled={count >= limit} onClick={() => setCount(limit)}>
            最大
          </button>
        </div>
        <p>
          {total > stamina
            ? '体力不足'
            : `消耗 ${total} 体力　·　剩余 ${stamina - total}　·　共获 ${coinLabel(coins, count)} 枚${currencies.coins}`}
        </p>
        <div>
          <button className="metal-btn" onClick={close}>
            取消
          </button>
          <button className="signal-btn confirm-auto" disabled={total > stamina} onClick={submit}>
            确认代理
          </button>
        </div>
      </div>
    </Dialog>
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
  const cleared = choice ? !!(mask & 1) : part < story.lesson
  const prizeTaken = choice && firstPrizeClaimed(story, choice.id)
  const drops = choice ? repeatDrops(choice) : []
  const [auto, showAuto] = useState(false)
  const stamina = useStamina(hub.profile.staminaFullAt)
  const cost = choice ? stageCost(choice) : 0
  const short = enabled && stamina < cost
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
    if (short || (choice && !crew.includes(who))) return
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
        <Stamina current={stamina} fullAt={hub.profile.staminaFullAt} />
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
                    <b style={{ color: teamColor[choice.side] }}>{teamName[choice.side]}</b>
                    <span>夜渡 {board.settings.runners} · 巡轨 {board.settings.hunters}</span>
                    <span>余 {choice.rounds} 轮</span>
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
                  <b>免费教学 · 跟着亮起的位置操作</b>
                  {cleared ? (
                    '已领取本节奖励，重练不再发放。'
                  ) : (
                    <>
                      {lessonRecruit(part) ? '本节首通可获得 A 级特员' : '再完成下一节可获得 A 级特员'}
                      {roles[reward].name}。
                    </>
                  )}
                </div>
              )}
              {choice && stations && (
                <>
                  <p className="mode-brief">
                    <b>
                      {choice.finale ? '章末战 · ' : ''}
                      {conditions[choice.scene].title}
                    </b>{' '}
                    从{choice.side === 'runner' ? stations.origins[0] : stations.chasers[0]}接手。
                    {conditions[choice.scene].note}
                  </p>
                  <div className="mission-loot">
                    <b>{prizeTaken ? '重访' : '三星首通'}</b>
                    <Loot value={prizeFor(choice, !prizeTaken)} labels previewCoins />
                  </div>
                  <p className="mission-rule">
                    {prizeTaken
                      ? '首通奖励已领取。'
                      : mask === 7
                        ? '已累计三星。还需单局三星，才能领取首通奖励。'
                        : '单局完成全部三个个人目标，领取一次首通奖励。'}
                    {!cleared && '完成主目标即可解锁代理。'}
                  </p>
                </>
              )}
              {choice && (
                <section className="repeat-drops" aria-label="常规材料">
                  <div>
                    <b>常规掉落 · {drops.reduce((sum, item) => sum + item.chance, 0)}% 获得一件</b>
                    <span>
                      手动与代理同概率
                      {!prizeTaken && ` · ${currencies.coins} ×${coinLabel(prizeFor(choice, false).coins)}`}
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
              )}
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
                          {cleared ? '已领取' : '首通 · A 级特员'}
                        </small>
                        <b>{roles[reward].name} × 1</b>
                      </span>
                      <ChevronRight size={17} />
                    </button>
                  )}
                  {cleared ? (
                    <small>免费重练 · 无奖励</small>
                  ) : (
                    <Loot value={trainingPrize(part)} previewCoins />
                  )}
                </>
              )}
              <div className={choice ? 'stage-actions' : 'lesson-actions'}>
                {choice && enabled && cleared && (
                  <button className="metal-btn auto-stage" disabled={short} onClick={() => showAuto(true)}>
                    <ChevronsRight size={16} />
                    代理
                  </button>
                )}
                <button
                  className={'begin-stage ' + (enabled ? 'signal-btn' : 'metal-btn')}
                  onClick={advance}
                  disabled={short}
                  title={enabled && choice ? `开始时消耗 ${cost} 体力，失败或退出不返还` : undefined}
                >
                  {!enabled ? (
                    <>
                      <LockKeyhole size={16} />
                      前往{current ? current.id : '第零章'}
                    </>
                  ) : choice ? (
                    <>
                      {short ? '体力不足' : cleared ? '重新挑战' : '开始挑战'}
                      <span className="stage-cost" aria-label={`消耗 ${cost} 体力`}>
                        <Zap size={14} fill="currentColor" />
                        {cost}
                      </span>
                    </>
                  ) : (
                    <>
                      <Play size={16} fill="currentColor" />
                      {cleared ? '免费重练' : story.lesson ? '继续教学' : '开始教学'}
                      <ChevronsRight size={18} />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
      {auto && choice && enabled && cleared && (
        <AutoStage hub={hub} stage={choice} stamina={stamina} close={() => showAuto(false)} />
      )}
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
              每节只练一个动作。先读提示，再点亮起的位置。每节单独记录进度，随时可以重练。每两节有一名 A
              级特员加入队伍。完成八节后开启第 1 章。教学免费，重练没有奖励。
            </p>
            <h3>七章 · 五十六个残局</h3>
            <p>
              第零章有指定教学特员。之后只可使用已拥有的特员。点「换人」选同阵营队员，专属行动还有组织限制。带「实训」的关卡会在棋盘上讲解新规则。通关本章全部八关，才能查看下一章。
            </p>
            <h3>通关与补星</h3>
            <p>
              只看你的特员。完成主目标即可通关并解锁代理。加分星可以分局累计，但要在同一局达成全部三个目标才能领取三星首通奖励。点击棋盘上的主线标志查看进度。
            </p>
            <h3>体力与代理</h3>
            <p>
              体力上限 {staminaCap}，每 {staminaInterval / 60_000} 分钟恢复 1 点，离线也恢复。普通关消耗{' '}
              {stageCosts.regular} 点，章末战消耗 {stageCosts.finale}{' '}
              点，进入时扣除，失败或退出不返还。实战不消耗体力。
            </p>
            <p>
              三星首通发放{currencies.tickets}、材料和{currencies.coins}。其他通关必得{currencies.coins}
              ，另有机会获得一件材料。代理与手动每次消耗相同，掉率相同，无每日掉落上限。代理只结算常规奖励，不增加星级、战绩或任务进度。
            </p>
          </div>
        </Dialog>
      )}
    </section>
  )
}
