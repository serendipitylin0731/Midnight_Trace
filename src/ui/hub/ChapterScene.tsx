import { useState } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  FastForward,
  BookOpen,
  LockKeyhole,
  Radio,
  MessagesSquare,
} from 'lucide-react'
import { roles, organizations } from '../../game/roles'
import { asset } from '../assets'
import { Dialog, Face, pad } from '../shared'
import { sound } from '../sfx'
import { chapters } from './campaign'
import { transmissions, type Conversation } from './transmissions'

function Transcript({
  chat,
  chapter,
  end,
  close,
  file,
  soundOn,
}: {
  chat: Conversation
  chapter: number
  end: boolean
  close: () => void
  file: string
  soundOn: boolean
}) {
  const [step, show] = useState(0)
  const who = chat.voices[step % 2]
  const speaker = roles[who]
  const color = organizations[speaker.org].color
  const last = step + 1 === chat.lines.length
  function next() {
    if (last) {
      close()
      return
    }
    show(step + 1)
    sound('select', soundOn)
  }
  return (
    <Dialog
      wide
      title={'第 ' + chapter + ' 章 · ' + (end ? '尾声' : '开场') + '　' + chat.title}
      close={close}
    >
      <section className="scroll-inner chapter-comm">
        <div className="scene-platform">
          <img className="comm-back" src={asset(file)} alt="" />
          {chat.voices.map((v) => (
            <div className={'voice' + (v === who ? ' speaking' : '')} key={v}>
              <Face id={v} />
            </div>
          ))}
          <span className="comm-tag">
            <Radio size={16} />
            {chapters[chapter][0]}
          </span>
          <span className="wave-band" aria-hidden>
            {Array.from({ length: 22 }, (_, i) => (
              <i key={i} style={{ height: 16 + ((i * 53) % 80) + '%', animationDelay: -i * 0.19 + 's' }} />
            ))}
          </span>
        </div>
        <button aria-live="polite" className="transcript-line" onClick={next}>
          <b style={{ color }}>
            {speaker.name} <small>{organizations[speaker.org].name}</small>
          </b>
          <span key={step}>{chat.lines[step]}</span>
        </button>
        <div className="comm-actions">
          <button className="metal-btn" onClick={close}>
            <FastForward size={14} />
            跳过
          </button>
          <small>
            {pad(step + 1)}　/　{pad(chat.lines.length)}
          </small>
          <button className="metal-btn" disabled={!step} onClick={() => show(step - 1)}>
            <ChevronLeft size={15} />
            上句
          </button>
          <button className="signal-btn advance-line" onClick={next}>
            {last ? '回到章节' : '下句'}
            <ChevronRight size={15} />
          </button>
        </div>
      </section>
    </Dialog>
  )
}

export function StoryChannel({
  chapter,
  open,
  done,
  file,
  soundOn,
}: {
  chapter: number
  open: boolean
  done: boolean
  file: string
  soundOn: boolean
}) {
  const [part, setPart] = useState<number>()
  const pair = transmissions[chapter]
  return (
    <div className="story-channel">
      <span>
        <Radio size={16} />
        章节通信
      </span>
      {pair.map((c, i) => {
        const available = i ? done : open
        const Icon = available ? (i ? BookOpen : MessagesSquare) : LockKeyhole
        return (
          <button
            key={i}
            className="read-scene"
            title={available ? c.title : i ? '本章通关后开放' : '本章解锁后开放'}
            disabled={!available}
            onClick={() => setPart(i)}
          >
            <Icon size={14} />
            {i ? '尾声' : '开场'}
            {available && <ChevronRight size={13} />}
          </button>
        )
      })}
      {part !== undefined && (part ? done : open) && (
        <Transcript
          chat={pair[part]}
          chapter={chapter}
          end={part === 1}
          file={file}
          soundOn={soundOn}
          close={() => setPart(undefined)}
        />
      )}
    </div>
  )
}

// Waypoints are in percent of the scene. The short tutorial route includes
// four stops. Each subsequent chapter takes a different elevated alignment.
export const tracks = [
  [
    [13, 51],
    [38, 21],
    [63, 51],
    [87, 21],
  ],
  [
    [15, 51],
    [50, 21],
    [85, 46],
  ],
  [
    [15, 18],
    [50, 52],
    [85, 22],
  ],
  [
    [15, 46],
    [50, 46],
    [85, 16],
  ],
  [
    [15, 52],
    [50, 30],
    [85, 14],
  ],
  [
    [15, 24],
    [50, 53],
    [85, 29],
  ],
  [
    [15, 18],
    [50, 35],
    [85, 54],
  ],
  [
    [15, 50],
    [50, 14],
    [85, 50],
  ],
]

export function Tracks({ chapter, completed }: { chapter: number; completed: number }) {
  const stops = tracks[chapter]
  return (
    <svg className="track-atlas" aria-hidden="true" viewBox="0 0 1000 500" preserveAspectRatio="none">
      <path
        className="side-track"
        d="M0 108H225L410 293H740L857 410H1000 M0 440H388L548 280V160L690 18H1000 M0 205H100L212 93H660L932 365H1000"
      />
      {stops.slice(1).map(([x, y], i) => {
        const [a, b] = stops[i]
        const mid = (x + a) * 5
        const dx = Math.abs(y - b) * 2.5
        const d =
          'M' + a * 10 + ' ' + b * 5 + 'H' + (mid - dx) + 'L' + (mid + dx) + ' ' + y * 5 + 'H' + x * 10
        return (
          <g key={i} className={i < completed ? 'completed' : ''}>
            <path className="rail-base" d={d} />
            <path className="rail-guide" d={d} />
            {i === completed - 1 && <path className="rail-travel" d={d} />}
          </g>
        )
      })}
    </svg>
  )
}
