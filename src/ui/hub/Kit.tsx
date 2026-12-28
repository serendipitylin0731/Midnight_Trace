import type { CSSProperties, ReactNode } from 'react'
import { ArrowLeft, ChevronRight, Star } from 'lucide-react'
import { asset } from '../assets'
import { Face, pad } from '../shared'
import { dieStyle } from '../Feedback'
import { byId, rarity, type Collectible } from './collection'
import { levelOf, type Profile } from './progress'
import type { Apply } from './useProfile'

export type Tab = 'hall' | 'tasks' | 'career' | 'draw' | 'closet' | 'heroes' | 'story'
export interface HubState {
  profile: Profile
  apply: Apply
  go: (tab: Tab, item?: string) => void
  preview: (role: string, skin?: string) => void
  show: (dialog: string) => void
  note: (text: string) => void
  soundOn: boolean
}
export function Coin({ piece = false }: { piece?: boolean }) {
  return piece ? (
    <svg className="hub-coin piece" viewBox="0 0 38 34" aria-label="星屑" role="img">
      <path fill="#3296fb" stroke="#9cecff" strokeWidth="1.5" d="M4 16 17 2 31 5 35 18 21 32 7 28Z" />
      <path fill="#a8ffff" d="M5 16 17 3 30 6 22 10 10 21Z" />
      <path fill="#56ddff" d="M22 10 30 6 26 19 12 24 10 21Z" />
      <path fill="#4071d3" d="m26 19 8-1-13 13-9-7Z" />
      <path fill="#fff" d="M26 2 27 8 33 9 27 10 26 17 24 11 18 10 24 8Z" />
    </svg>
  ) : (
    <svg className="hub-coin" viewBox="0 0 42 32" role="img" aria-label="寻访券">
      <g transform="rotate(-13 21 16)">
        <path fill="#dd860e" d="M4 6H38V28H4Z" />
        <path
          fill="#ffd142"
          stroke="#fff3b5"
          strokeWidth="1.6"
          d="M4 5H38V12Q32 15 38 18V25H4V18Q10 15 4 12Z"
        />
        <path fill="#ffef9e" d="M5 6H29L6 13Z" />
        <path d="M29 6V24" stroke="#a8690a" strokeDasharray="3 2" />
        <path fill="#65400a" d="M11 10H16L20 15L16 20H11L15 15ZM18 10H22L26 15L22 20H18L22 15Z" />
      </g>
    </svg>
  )
}
export function tint(t: Collectible): CSSProperties {
  return {
    '--accent': t.accent,
    '--glint': t.high,
    '--edge': t.low,
    '--rank': rarity[t.grade],
  } as CSSProperties
}
export function Frame({ art, role }: { art: Collectible; role?: string }) {
  return (
    <span className={'id-face rim-' + art.id} style={tint(art)}>
      <span className="id-mask">{role ? <Face id={role} /> : <Star size="48%" />}</span>
      <i />
      <i />
    </span>
  )
}
export function Identity({ profile: p }: { profile: Profile }) {
  const load = p.items.equipped
  const lv = levelOf(p.xp)
  return (
    <>
      <Frame art={byId[load.frame]} role={byId[load.avatar].role} />
      <span className="hub-identify">
        <b>
          {p.name}
          <ChevronRight size={15} />
        </b>
        <span>
          <em>Lv.{pad(lv.level)}</em> {p.title || lv.title}
        </span>
        <span className="hub-xp" title={lv.current + ' / ' + lv.need + ' XP'}>
          <i style={{ width: (lv.current / lv.need) * 100 + '%' }} />
        </span>
      </span>
    </>
  )
}
export function Preview({ art: t, portrait }: { art: Collectible; portrait?: string }) {
  if (t.kind === 'frame') return <Frame art={t} role={portrait} />
  if (t.kind === 'avatar') return <Face id={t.role!} className="id-portrait" />
  if (t.kind === 'die')
    return (
      <span aria-hidden="true" className="display-die" style={dieStyle(t)}>
        <span>
          <b>6</b>
          <b>4</b>
          <b>2</b>
        </span>
      </span>
    )
  return <img className={'asset-' + t.kind} src={asset(t.file!)} alt={t.name} draggable="false" />
}
export function HubTitle({
  title,
  caption,
  go,
  children,
}: {
  title: string
  caption: string
  go: HubState['go']
  children?: ReactNode
}) {
  return (
    <div className="hub-heading">
      <button data-page="hall" onClick={() => go('hall')} aria-label="返回大厅" title="返回大厅">
        <ArrowLeft />
        <b>大厅</b>
      </button>
      <h1>{title}</h1>
      <span>{caption}</span>
      {children}
    </div>
  )
}
export function When({ at }: { at: number }) {
  const t = new Date(at)
  return (
    <time dateTime={t.toISOString()}>
      {pad(t.getMonth() + 1)}/{pad(t.getDate())}　{pad(t.getHours())}:{pad(t.getMinutes())}
    </time>
  )
}
