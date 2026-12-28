import { useMemo, useState } from 'react'
import {
  Activity,
  BookOpenText,
  Check,
  ChevronRight,
  Cpu,
  Dices,
  Eye,
  Layers3,
  MapPinned,
  Network,
  Radar,
  Shield,
  Timer,
  TrainFront,
  Zap,
} from 'lucide-react'
import { abilities, skillChoices } from '../../game/abilities'
import { pairing, linkDetail } from '../../game/links'
import { network } from '../../game/rail'
import { roleIds, roles, organizations, teams } from '../../game/roles'
import { reachFor, withinStops } from '../../game/sight'
import type { BoardMap } from '../../game/types'
import { boards, cityBoard, scaleOf } from '../../maps/catalog'
import { Face } from '../shared'
import { dailyChips, trainingPlan } from './heroes'
import { profiles } from './profiles'
import type { Profile } from './progress'

export const panels = ['战术数据', '技能配置', '组织搭档', '培养计划'] as const
export type PanelName = (typeof panels)[number]
type Props = { profile: Profile; id: string }

function ReachDiagram({ map, station, id }: { map: BoardMap; station: string; id: string }) {
  const graph = network(map)
  const { sight, cast } = reachFor(id, map)
  const scope = Math.max(cast, sight)
  const local = withinStops(map, station, scope + 1)
  const points = [...local.keys()]
  const positions = points.map((s) => map.stations[s])
  const xs = positions.map((t) => t[0]),
    ys = positions.map((t) => t[1])
  const x0 = Math.min(...xs),
    y0 = Math.min(...ys)
  const w = Math.max(...xs) - x0,
    h = Math.max(...ys) - y0
  const f = Math.min(284 / Math.max(w, 1), 138 / Math.max(h, 1))
  const xy = (s: string) => [
    (map.stations[s][0] - x0 - w / 2) * f + 156,
    (map.stations[s][1] - y0 - h / 2) * f + 82,
  ]
  const edges = ['', '', '']
  for (const [name, n] of local) {
    for (const to of graph.adjacent.get(name) ?? []) {
      if (name >= to || !local.has(to)) continue
      const d = Math.max(n, local.get(to)!)
      edges[d <= sight ? 2 : d <= cast ? 1 : 0] += 'M' + xy(name).join(' ') + 'L' + xy(to).join(' ')
    }
  }
  // Render the true rail graph. Nodes are sorted outermost first to keep
  // the origin and visible stations legible at a crowded interchange.
  return (
    <svg className="range-grid" viewBox="0 0 312 164" role="img" aria-label={station + '周边的轨道视野'}>
      {edges.map((path, i) => (
        <path
          key={i}
          d={path}
          fill="none"
          stroke={['#435776', '#5794d8', 'var(--hue)'][i]}
          strokeWidth={i + 1}
          opacity={i === 2 ? 1 : 0.8}
        />
      ))}
      {points.reverse().map((name) => {
        const [cx, cy] = xy(name),
          n = local.get(name)!
        if (name === station)
          return (
            <g key={name} transform={'translate(' + cx + ' ' + cy + ')'}>
              <circle r="11" fill="var(--hue)" opacity=".3" />
              <rect
                width="10"
                height="10"
                fill="white"
                stroke="#031523"
                strokeWidth="2"
                x="-5"
                y="-5"
                transform="rotate(45)"
              />
            </g>
          )
        return (
          <circle
            key={name}
            cx={cx}
            cy={cy}
            r={(n <= sight ? 3.3 : n <= cast ? 2.45 : 1.8) + (graph.hubs.has(name) ? 0.48 : 0)}
            fill={n <= sight ? 'var(--hue)' : n <= cast ? '#89bdff' : '#627996'}
            stroke="#071628"
            strokeWidth="1"
          >
            <title>{name + ' · ' + n + ' 站'}</title>
          </circle>
        )
      })}
    </svg>
  )
}

export function TacticalData({
  profile,
  id,
  board,
  setBoard,
  station,
  setStation,
}: Props & {
  board: string
  setBoard: (key: string) => void
  station: string
  setStation: (s: string) => void
}) {
  const hero = roles[id]
  const unit = profile.heroes.units[id]
  const selected = abilities[unit?.ability ?? id]
  const usage = profile.usage[id]
  const map = cityBoard(board)
  const graph = network(map)
  const { sight, cast } = reachFor(id, map)
  const base = reachFor(id)
  const die = hero.side === 'runner' ? map.settings.runnerDie : map.settings.hunterDie
  const stats = [
    [Eye, '静态视野', sight, '站', base.sight],
    ...(cast
      ? [[Radar, '投放上限', cast, '站', base.cast] as const]
      : [[TrainFront, '联络要求', map.settings.contacts ?? 1, '处', 0] as const]),
    [Dices, '基础骰面', '1–' + die, '点', 0],
    [Timer, '主动冷却', selected.cooldown, '轮', 0],
  ] as const
  const stations = useMemo(
    () =>
      [...graph.lines.keys()].sort(
        (a, b) =>
          graph.adjacent.get(b)!.size - graph.adjacent.get(a)!.size ||
          graph.lines.get(b)!.length - graph.lines.get(a)!.length,
      ),
    [graph],
  )
  const origin = graph.lines.has(station) ? station : stations[0]
  const seen = withinStops(map, origin, sight).size
  const projected = cast ? withinStops(map, origin, cast).size : 0
  return (
    <>
      <div className="data-toolbar">
        <b>
          <Activity size={17} />
          基础能力
        </b>
        <span>{scaleOf(map)}地图</span>
        <label>
          <MapPinned size={14} />
          <select
            aria-label="预览地图"
            value={board}
            onChange={(e) => {
              setBoard(e.target.value)
              setStation('')
            }}
          >
            {boards.map(({ board: m }) => (
              <option value={m.id} key={m.id}>
                {m.title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="vital-stats">
        {stats.map(([Icon, label, value, unit, original]) => (
          <div key={label} data-stat={label}>
            <span>
              <Icon size={14} /> {label}
            </span>
            <strong>{value}</strong> {unit}
            {!!original && value !== original && <small>基础 {original}</small>}
          </div>
        ))}
      </div>
      <section className="reach-model">
        <ReachDiagram map={map} station={origin} id={id} />
        <div className="reach-numbers">
          <label>
            <span>所在站</span>
            <select aria-label="视野演示站" value={origin} onChange={(e) => setStation(e.target.value)}>
              {stations.map((s) => (
                <option value={s} key={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <b>
            <i />
            视野覆盖 <strong>{seen}</strong> 站
          </b>
          {cast ? (
            <b>
              <i />
              可选圆心 <strong>{projected}</strong> 站
            </b>
          ) : (
            <b>
              <i />
              附近敌方陷阱可见
            </b>
          )}
          <small>{cast ? '计入本站。隐身会漏报，假人会产生信号。' : '计入本站。追踪者位置全图可见。'}</small>
        </div>
      </section>
      <section className="file-traits">
        <div>
          <b>
            <Shield size={15} /> {hero.skill}
            <small>被动</small>
          </b>
          <p>{hero.desc}</p>
        </div>
        <div>
          <b>
            <Zap size={15} /> {selected.name}
            <small>{unit ? '默认主动' : '初始主动'}</small>
          </b>
          <p>{selected.desc}</p>
        </div>
      </section>
      <p className="field-note">{profiles[id][2]}</p>
      <div className="service-record" aria-label="本机真人操作战绩">
        <b>个人战绩</b>
        {[
          ['出场', usage?.games ?? 0],
          ['获胜', usage?.wins ?? 0],
          ['平局', usage?.draws ?? 0],
          ['胜率', usage?.games ? Math.round((usage.wins / usage.games) * 100) + '%' : '—'],
          ['累计过站', usage?.stops ?? 0],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
    </>
  )
}

export function TeamLinks({ profile, id, visit }: Props & { visit: (i: string) => void }) {
  const { side, org } = roles[id]
  const [choice, choose] = useState(teams[side].find((k) => k !== org)!)
  const partners = roleIds(side).filter((p) => p !== id && roles[p].org === choice)
  return (
    <>
      <div className="data-toolbar">
        <b>
          <Network size={17} />
          {organizations[org].name}
        </b>
        <span>{organizations[org].motto}</span>
      </div>
      <p>同队座次决定联动。这里展示你和下一席的组合，末席与第一席相连。</p>
      <div className="bond-options">
        {teams[side].map((k) => {
          const partner = roleIds(side).find((p) => p !== id && roles[p].org === k)!
          const bond = pairing(id, partner)!
          return (
            <button key={k} aria-pressed={k === choice} onClick={() => choose(k)}>
              <span style={{ color: organizations[k].color }}>{organizations[k].name}</span>
              <b>{bond.name}</b>
              <span>{linkDetail(bond)}</span>
              <ChevronRight size={15} />
            </button>
          )
        })}
      </div>
      <div className="data-toolbar">
        <b>可搭配成员</b>
        <span>选择头像查看档案</span>
      </div>
      <div className="bond-partners">
        {partners.map((p) => (
          <button key={p} onClick={() => visit(p)}>
            <Face id={p} />
            <strong>{roles[p].name}</strong>
            <small>{profile.heroes.units[p] ? 'Lv.' + profile.heroes.units[p]?.level : '未拥有'}</small>
          </button>
        ))}
      </div>
    </>
  )
}

export function Development({ profile, id, help }: Props & { help: () => void }) {
  const h = profile.heroes,
    unit = h.units[id]
  const [aim, choose] = useState(5)
  const level = unit?.level ?? 1
  const goal = Math.min(5, Math.max(aim, level + 1))
  const { cost, missing, today, futureDays, cap } = trainingPlan(h, id, goal, profile.day.stats.games)
  const roster = skillChoices(id)
  const resources = [
    ['copies', Layers3, roles[id].name + '同名卡', unit?.copies ?? 0],
    ['manuals', BookOpenText, '训练手册', h.manuals],
    ['chips', Cpu, '进阶芯片', h.chips],
  ] as const
  return (
    <>
      <div className="data-toolbar">
        <b>目标等级</b>
        <button onClick={help}>
          材料来源 <ChevronRight size={14} />
        </button>
      </div>
      <div className="grade-goals">
        {roster.map((k, i) => (
          <button key={k} disabled={i < level} aria-pressed={i + 1 === goal} onClick={() => choose(i + 1)}>
            <strong>
              Lv.{i + 1}
              {unit && i < level && <Check size={12} />}
            </strong>
            {abilities[k].name}
          </button>
        ))}
      </div>
      {level === 5 ? (
        <p className="field-note">满级 · 全部主动技能已解锁。多余同名卡将自动转成手册。</p>
      ) : (
        <>
          <p>
            {unit ? '从 Lv.' + level : '首次招募后从 Lv.1'} 到 Lv.{goal} 的累计消耗，使用当前库存估算。
          </p>
          <div className="growth-plan">
            {resources.map(([k, Icon, name, n]) => (
              <div key={k}>
                <strong>
                  <Icon size={16} />
                  {name}
                </strong>
                <div>
                  <b>
                    {n} / {cost[k]}
                  </b>
                  <div>
                    <i style={{ width: Math.min(1, n / cost[k]) * 100 + '%' }} />
                  </div>
                </div>
                <span className={missing[k] ? 'shortage' : 'enough'}>
                  {missing[k] ? '缺 ' + missing[k] : '已齐'}
                </span>
              </div>
            ))}
          </div>
          <section className="supply-note">
            <b>定向招募</b>
            <p>
              {cap
                ? '选定' +
                  roles[id].name +
                  '并持续在同一池招募，最多 ' +
                  cap +
                  ' 抽凑齐' +
                  (unit ? '同名卡。' : '首张特员卡及同名卡。')
                : '所需同名卡已集齐。'}{' '}
              持有 {h.tickets} 张招募券。
            </p>
          </section>
        </>
      )}
      <section className="supply-note">
        <b>
          <Cpu size={15} /> 今日对局芯片　{today.collected} / {dailyChips}
        </b>
        <p>
          {today.next ? '下一局结算得 ' + today.next + ' 枚。' : '今日已领完。'} 每天前两局分别发 2 枚和 1
          枚，第零章首通额外发 1 枚。
        </p>
        {level < 5 && (
          <p className="chip-calendar">
            {!missing.chips
              ? '芯片已备齐'
              : futureDays
                ? '领完今天的对局奖励后，芯片还需至少 ' + futureDays + ' 个参战日。'
                : '今天打满两局即可集齐芯片。'}
            {missing.chips > 0 ? ' 按每天两局计算，仅计对局产出。' : ''}
          </p>
        )}
      </section>
    </>
  )
}
