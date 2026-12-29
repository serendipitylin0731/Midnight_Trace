import { useEffect, useRef, useState } from 'react'
import { BookOpenCheck, ChevronRight, X } from 'lucide-react'
import type { Session } from '../session'
import { afterAction } from './sequence'

interface Practice {
  title: string
  question: string
  answers: [string, string]
  correct: 0 | 1
  tip: string
  action: string
  panel: 'destinations' | 'listen' | 'intel'
}
export const practices: Partial<Record<string, Practice>> = {
  '1-5': {
    title: '途经验票',
    question: '联络已完成，怎样才能补票？',
    answers: ['经过绿色车票标记', '停在任意换乘站'],
    correct: 0,
    tip: '路线经过验票站就会自动补票，不必停下。先在列表选一站作导航目标，再掷骰规划行程。',
    action: '选择验票站',
    panel: 'destinations',
  },
  '2-6': {
    title: '区间监听',
    question: '在一条长线上布设监听，哪些站会有回报？',
    answers: ['整条交路', '选中站附近的一段'],
    correct: 1,
    tip: '选蓝环内的中心，再看高亮的连续站段。终点外的范围不能挪到另一头。预览免费。确认栏会列出本次扣除的行动点和团队情报，余点仍能用来移动。',
    action: '预览监听区间',
    panel: 'listen',
  },
  '3-8': {
    title: '双重联络',
    question: '已经联络过一次，第二处如何选择？',
    answers: ['任意蓝色菱形站', '距离足够远的新站'],
    correct: 1,
    tip: '两次联络至少相隔 5 站，每次都要停站。列表已排除靠得太近的位置。选择目标后，你仍可以改变路线。',
    action: '选择第二个联络站',
    panel: 'destinations',
  },
  '6-3': {
    title: '识别诱饵',
    question: '要判断圈内有没有假信号，先用哪件道具？',
    answers: ['信号鉴别器', '热成像仪'],
    correct: 0,
    tip: '鉴别器只报告是否有假信号，热成像只确认有没有未隐身的真人。二者不能叠加。可先预览，返回后掷骰打出道具，再决定是否扫描。',
    action: '查看探测范围',
    panel: 'intel',
  },
}
export function FieldLesson({
  session,
  show,
  close,
}: {
  session: Session
  show: (panel: string) => void
  close: () => void
}) {
  const topic = practices[session.stage!]!
  const [answer, pick] = useState<number>()
  const [ready, reveal] = useState(false)
  const dock = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const game = dock.current?.closest<HTMLElement>('.game')
    if (game) return afterAction(game, () => reveal(true))
  }, [])
  const right = answer === topic.correct
  return (
    <div className="field-training" ref={dock} hidden={!ready} data-training={session.stage}>
      <div className="field-head">
        <BookOpenCheck size={18} />
        <b>随行实训</b>
        <span>{topic.title}</span>
        <button aria-label="跳过随行实训" onClick={close}>
          <X size={17} />
        </button>
      </div>
      {answer === undefined ? (
        <>
          <p>{topic.question}</p>
          <div className="field-choices">
            {topic.answers.map((text, i) => (
              <button key={text} onClick={() => pick(i)}>
                {text}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <p role="status">
            <strong>{right ? '回答正确。' : '应选「' + topic.answers[topic.correct] + '」。'}</strong>
            {topic.tip}
          </p>
          <div className="field-choices">
            <button onClick={close}>自行行动</button>
            <button
              className="try-it"
              onClick={() => {
                close()
                show(topic.panel)
              }}
            >
              {topic.action} <ChevronRight size={14} />
            </button>
          </div>
        </>
      )}
    </div>
  )
}
