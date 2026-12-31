import type { CSSProperties, ReactNode } from 'react'
import {
  ArrowLeft,
  ChevronRight,
  Star,
  CloudRain,
  CloudFog,
  Sun,
  CloudSnow,
  CloudLightning,
  Rainbow,
  CloudSun,
  Wind,
  Cloudy,
  CloudRainWind,
  SunMedium,
  Sparkles,
  Sunrise,
  MoonStar,
} from 'lucide-react'
import { weatherFor } from './cityRoutes'
import { beijingDay, beijingTime, calendar } from './calendar'
import { asset } from '../assets'
import { Face, pad } from '../shared'
import { dieStyle } from '../Feedback'
import { byId, rarity, type Collectible } from './collection'
import { levelOf, type Profile } from './progress'
import type { Apply } from './useProfile'

export type Tab =
  'hall' | 'tasks' | 'career' | 'draw' | 'closet' | 'heroes' | 'story' | 'bag' | 'skins' | 'shop'
export interface HubState {
  profile: Profile
  apply: Apply
  go: (tab: Tab, item?: string) => void
  show: (dialog: string) => void
  note: (text: string) => void
  soundOn: boolean
}
export { Coin } from './Resources'
export function tint(t: Collectible): CSSProperties {
  return {
    '--accent': t.accent,
    '--glint': t.high,
    '--edge': t.low,
    '--rank': t.grade ? rarity[t.grade] : t.accent,
  } as CSSProperties
}
export function Frame({ art, role, variant }: { art: Collectible; role?: string; variant?: string }) {
  return (
    <span className={'id-face rim-' + art.id} style={tint(art)}>
      <span className="id-mask">{role ? <Face id={role} variant={variant} /> : <Star size="48%" />}</span>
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
      <Frame art={byId[load.frame]} role={byId[load.avatar].role} variant={p.items.avatarLook} />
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
  if (t.kind === 'scene') {
    const Icon = {
      rain: CloudRain,
      mist: CloudFog,
      clear: Sun,
      snow: CloudSnow,
      storm: CloudLightning,
      rainbow: Rainbow,
      rays: CloudSun,
      cirrus: Wind,
      mackerel: Cloudy,
      squall: CloudRainWind,
      halo: SunMedium,
      galaxy: Sparkles,
      pillars: Sunrise,
      aurora: MoonStar,
    }[weatherFor(t.id)]
    return <Icon size="64%" color={t.accent} aria-label={t.name} />
  }
  if (t.kind === 'frame') return <Frame art={t} role={portrait} />
  if (t.kind === 'avatar') return <Face id={t.role!} variant="" className="id-portrait" />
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
const backTargets = {
  hall: { text: '大厅', label: '返回大厅' },
  career: { text: '生涯', label: '返回个人生涯' },
  bag: { text: '背包', label: '返回背包' },
  heroes: { text: '返回列表', label: '返回列表' },
}
export function HubTitle({
  title,
  caption,
  back = 'hall',
  go,
  children,
}: {
  title: string
  caption: string
  back?: keyof typeof backTargets
  go: HubState['go']
  children?: ReactNode
}) {
  const { text, label } = backTargets[back]
  return (
    <div className="hub-heading">
      <button data-page={back} data-back onClick={() => go(back)} aria-label={label} title={label}>
        <ArrowLeft />
        <b>{text}</b>
      </button>
      <h1>{title}</h1>
      <span>{caption}</span>
      {children}
    </div>
  )
}
export function When({ at }: { at: number }) {
  const { month, date } = calendar(beijingDay(at))
  return (
    <time dateTime={new Date(at).toISOString()}>
      {pad(month)}/{pad(date)}　{beijingTime(at)}
    </time>
  )
}
