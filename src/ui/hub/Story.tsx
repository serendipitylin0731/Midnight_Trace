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
  Play,
  RotateCcw,
  Star,
  Ticket,
  TrainFront,
} from 'lucide-react'
import { StoryChannel, Tracks, tracks } from './ChapterScene'
import { cityBoard, modes } from '../../maps/catalog'
import { roles } from '../../game/roles'
import { asset } from '../assets'
import { Dialog, Face, pad, teamColor, teamName } from '../shared'
import type { Session } from '../session'
import { HubTitle, type HubState } from './Kit'
import {
  chapters,
  frontier,
  objectives,
  passed,
  stageById,
  stages,
  starReward,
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
import { Loot } from './Resources'

export const lessons = [
  ['初次进站', '部署 · 掷骰 · 换乘', '在人民广场上车，经南京东路换乘，前往豫园与接头人会合。'],
  ['亦真亦假', '技能 · 隐身 · 假人', '利用隐身和假信号，让同一块区域的探测结果产生歧义。'],
  ['追查信号', '视野 · 放圈 · 抓捕', '换到追踪者视角，选择扫描区域，判断报告里的数字意味着什么。'],
  ['最后一班', '联络 · 撤离 · 胜负', '沿 11 号线前往花桥，帮助队伍取得多数撤离。'],
] as const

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
            {progress ? (
              <b>{progress.done ? <Check size={16} /> : progress.value + ' / ' + goal.target}</b>
            ) : (
              <Loot value={starReward(1 << i)} />
            )}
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
        <p>{t.story}</p>
        <TransitGoals stage={t} mask={0} session={session} />
        <p>对局结束后判定。达成主目标可通关，另外两颗星可以分多局收集，每次都要同时达成主目标。</p>
        <div className="first-loot">
          <Face id={t.reward} />
          首次通关 · {roles[t.reward].name} 特员卡
        </div>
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
      {done && <p>{t.clue}</p>}
      <div>
        {report?.hero ? (
          <span className="first-loot">
            <Face id={t.reward} />
            {roles[t.reward].name} ·{' '}
            {report.hero === 'new' ? '新特员' : report.hero === 'copy' ? '同名卡 +1' : '已转为材料'}
          </span>
        ) : (
          <small>
            {!report
              ? '请先在主线解锁此关'
              : !done
                ? '需在同局达成主目标，才能计入加分星'
                : report.added
                  ? '新增 ' + stars(report.added) + ' 星'
                  : '本局没有新增星星'}
          </small>
        )}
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
}: HubState & { start?: string; play: (s: Stage) => void; tutorial: (part: number) => void }) {
  const story = hub.profile.story
  const current = frontier(story)
  const [choice, choose] = useState(() => (start === '0' ? undefined : (stageById(start) ?? current)))
  const [part, select] = useState(Math.min(story.lesson, tutorialParts - 1))
  const [help, explain] = useState(false)
  const chapter = choice?.chapter ?? 0
  const section = stages.filter((s) => s.chapter === chapter)
  const enabled = choice ? unlocked(story, choice) : part <= story.lesson
  const mask = choice ? (story.flags[choice.id] ?? 0) : 0
  const reward = choice?.reward ?? 'swift'
  const claimed = choice ? !!mask : story.lesson === tutorialParts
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
    choose(stages.find((t) => t.chapter === n && !story.flags[t.id]) ?? stages.find((t) => t.chapter === n))
    select(Math.min(story.lesson, tutorialParts - 1))
  }
  function advance() {
    if (!enabled) {
      choose(current)
      select(Math.min(story.lesson, tutorialParts - 1))
      return
    }
    if (choice) play(choice)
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
            const locked = index > 0 && !unlocked(story, group[0])
            const count = index ? group.filter((t) => story.flags[t.id]).length : story.lesson
            const total = index ? group.length : tutorialParts
            return (
              <button
                key={index}
                data-chapter={index}
                aria-pressed={index === chapter}
                ref={index === chapter ? active : undefined}
                onClick={() => jump(index)}
              >
                <i>{pad(index)}</i>
                <span>
                  <b>{title}</b>
                  <small>
                    {index ? '第 ' + index + ' 章' : '新手教学'}　{count}/{total}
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
              <div className="chapter-copy">
                <small>CHAPTER　{pad(chapter)}</small>
                <h2>{chapters[chapter][0]}</h2>
                <p>{chapters[chapter][1]}</p>
              </div>
              <span>
                <MapPin size={15} />
                {board.title}　·　{chapter ? modes[board.mode!].name : '实操教学'}
              </span>
            </div>
            <div className="station-path" key={chapter} role="group" aria-label={'第 ' + chapter + ' 章站点'}>
              <Tracks chapter={chapter} completed={completed} />
              {tracks[chapter].map(([x, y], i) => {
                const t = section[i]
                const code = t?.id ?? '0-' + (i + 1)
                const done = i < completed
                const can = t ? unlocked(story, t) : i <= story.lesson
                const selected = t ? choice === t : part === i
                return (
                  <button
                    key={code}
                    data-lesson={t ? undefined : i}
                    data-stage={t?.id}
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
                      <b>{code}</b>
                      {t?.title ?? lessons[i][0]}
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
          <div className="stage-detail">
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
                    {board.settings.runners} 逃 {board.settings.hunters} 追　·　{board.settings.rounds} 轮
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
              <p>{choice?.story ?? lessons[part][2]}</p>
              {choice ? (
                <TransitGoals stage={choice} mask={mask} />
              ) : (
                <div className="lesson-overview">
                  <b>在棋盘上完成操作，逐步解锁下一节。</b>每节结束自动保存进度，教学不会覆盖已有对局。
                </div>
              )}
              {choice && (
                <p className="mode-brief">
                  <b>{modes[board.mode!].name}</b>　{modes[board.mode!].desc}
                </p>
              )}
              {choice && mask > 0 && <p className="stage-clue">{choice.clue}</p>}
            </div>
            <div className="chapter-launch">
              <button className="access-pass" onClick={() => hub.go('heroes', reward)}>
                <Face id={reward} />
                <span>
                  <small>
                    <Ticket size={14} />
                    {claimed ? '已领取' : choice ? '首通特员卡' : '第零章通关奖励'}
                  </small>
                  <b>{roles[reward].name} × 1</b>
                </span>
                <ChevronRight size={17} />
              </button>
              {!choice && <Loot value={trainingPrize} />}
              {choice && <small>主目标通关 · 可补星</small>}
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
      {help && (
        <Dialog title="主线行动规则" close={() => explain(false)}>
          <div className="scroll-inner pull-notes">
            <h3>第零章 · 四节实操</h3>
            <p>
              教学使用固定局面，每完成一节记录一次进度，可以重复练习。完成全部四节开启第 1
              章。自由对局随时开放。
            </p>
            <h3>七章 · 二十一张地图</h3>
            <p>
              每关指定一张地图和一个阵营，你控制本方 1
              号位，可以调整阵容、已解锁的技能和开局落点。其他席位由电脑行动。重玩会重新生成地图上的任务点。
            </p>
            <h3>章节通信</h3>
            <p>
              每章解锁时开放一段开场通信，完成该章后可阅读尾声。通信可以跳过或重看，阅读进度不影响关卡和奖励。
            </p>
            <h3>通关条件</h3>
            <p>
              完成整局且达成主目标就能解锁下一关。加分目标须在达成主目标的同一局完成，可以多局补星。每颗星的奖励和每关的特员卡仅领取一次。对局中点击顶部的主线标志查看进度。
            </p>
            <div className="training-line">
              通关星
              <Loot labels value={starReward(1)} />
            </div>
            <div className="training-line">
              加分星一
              <Loot labels value={starReward(2)} />
            </div>
            <div className="training-line">
              加分星二
              <Loot labels value={starReward(4)} />
            </div>
          </div>
        </Dialog>
      )}
    </section>
  )
}
