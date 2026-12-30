import { useMemo, useState } from 'react'
import { ChevronRight, Crosshair, History, Radar, Radio, MapPin, AlertTriangle } from 'lucide-react'
import {
  coverage,
  footprint,
  intelView,
  listenLimit,
  listenRoute,
  maxListenRadius,
  type Footprint,
  price,
  reportText,
  scanCost,
  scanBlock,
  sweepKinds,
  sweeps,
  type ScanOrder,
  type ScanReport,
  type SweepKind,
} from '../game/intel'
import { visibleChances, visiblePlayers } from '../game/engine'
import { lineName, network } from '../game/rail'
import { localSignals, nearStations, reachFor, projection, centerBlock } from '../game/sight'
import { visibleDevices, devices } from '../game/devices'
import { roles } from '../game/roles'
import { currentPatrol } from '../game/patrol'
import { cards } from '../game/cards'
import type { BoardMap, GameState, Player } from '../game/types'
import { Dialog, teamColor } from './shared'
import { TacticalChart } from './TacticalChart'
import './scan.css'

// This strip only consumes the public window, never the signal count or
// any player's position. Intercepted windows use it unchanged.
function ListeningSection({ map, area, stations }: { map: BoardMap; area: Footprint; stations: string[] }) {
  const route = listenRoute(map, area)
  if (!route || !stations.length) return null
  const i = stations.indexOf(area.center)
  return (
    <section className="listen-section" aria-label="监听区间">
      <div>
        <strong>{lineName(route.id, map)}</strong>
        <span>
          覆盖 {stations.length} / {route.stops.length} 站
        </span>
      </div>
      <ol>
        {stations.map((n) => (
          <li key={n} aria-current={n === area.center ? 'location' : undefined}>
            {n}
          </li>
        ))}
      </ol>
      <small>
        {route.loop ? '环线连续区间' : '从所选站向两侧延伸'} · {i} 站 + 中心 + {stations.length - i - 1} 站
      </small>
    </section>
  )
}

function Proximity({ s, p, locate }: { s: GameState; p: Player; locate: (n: string) => void }) {
  const near = nearStations(s.map, p)
  if (!near.size) return null
  const hunter = p.side === 'hunter'
  const signals = localSignals(s, p, near)
  const traps = visibleDevices(s, p.side, p).filter((d) => d.side !== p.side)
  const list = [...near].sort(([a], [b]) => Number(signals.includes(b)) - Number(signals.includes(a)))
  return (
    <details className="near-report">
      <summary>
        个人视野 {reachFor(p.role, s.map).sight} 站 · {signals.length} 站有信号
        {traps.length > 0 && ' · ' + traps.length + ' 处陷阱'}
      </summary>
      <p>
        {hunter
          ? '只看当前站及邻近站有无信号。隐身免显，假人也会亮起。'
          : '全网可见巡轨署。靠近后，可额外发现敌方陷阱。'}
        点站名在图中定位。
      </p>
      <div>
        {list.map(([n, d]) => {
          const trap = traps.find((t) => t.station === n)
          return (
            <button key={n} data-contact={signals.includes(n)} onClick={() => locate(n)}>
              <span>
                {n} <small>{d ? d + ' 站' : '本站'}</small>
              </span>
              <strong>
                {trap && devices[trap.kind].name + ' · '}
                {signals.includes(n) ? '有信号' : '无信号'}
              </strong>
            </button>
          )
        })}
      </div>
    </details>
  )
}

interface Control {
  initialKind?: SweepKind
  closeUp?: string
  s: GameState
  p: Player
  close: () => void
  choose: (n: string) => void
  send: (order: ScanOrder) => void
}
export function Scan({ initialKind, s, p, close, choose, send, closeUp }: Control) {
  const { map, intel } = s
  const patrol = p.side === 'hunter' ? currentPatrol(s) : undefined
  const active = p.id === s.players[s.turn].id
  const [history, show] = useState<number | null>(null)
  const [center, select] = useState(p.station)
  const [kind, set] = useState<SweepKind>(initialKind ?? 'focus')
  const [line, follow] = useState('')
  const [verify, arm] = useState(false)
  const lines = network(map).lines.get(center) ?? []
  const route = lines.find((l) => l.id === line) ?? lines.find((l) => listenLimit(l) > 0) ?? lines[0]
  const order: ScanOrder = kind === 'line' ? { center, kind, line: route?.id } : { kind, center }
  const old = history !== null ? intel.reports[history] : undefined
  const preview = active ? s : { ...s, turn: s.players.indexOf(p), mods: { radar: p.signal } }
  const legal = projection(map, p)
  const limit = reachFor(p.role, map)
  const outside = old ? '' : centerBlock(map, p, center)
  const area = old ?? (outside ? null : footprint(preview, order))
  const stations = area ? coverage(map, area) : []
  const block =
    outside || (!area ? '请改选可监听的线路' : active ? scanBlock(s, kind, center) : '等待本人回合')
  const cost = price(s, kind)
  const all = useMemo(() => Object.keys(map.stations), [map])
  const pins = visiblePlayers(s, 'hunter').map((q) => ({
    station: q.station,
    label: q.id.slice(-1),
    color: teamColor[q.side],
  }))
  const reset = () => {
    arm(false)
    show(null)
  }
  const locate = (n: string) => {
    reset()
    select(n)
    follow((prev) =>
      network(map)
        .lines.get(n)
        ?.some((l) => l.id === prev)
        ? prev
        : '',
    )
  }
  const radius = outside || (area ? '覆盖 ' + stations.length + ' 站' : '此处无可用区间')
  return (
    <Dialog
      title="区域扫描"
      close={close}
      wide
      actions={
        <span className="signal-meter">
          <Radio size={16} />
          全队情报 {intel.energy}/10
          <span className="reserve-cells" aria-hidden>
            {Array.from({ length: 10 }, (_, i) => (
              <i
                key={i}
                data-energy={
                  i >= intel.energy ? 'empty' : !old && !block && i >= intel.energy - cost ? 'cost' : 'keep'
                }
              />
            ))}
          </span>
        </span>
      }
    >
      <div className="scan-room">
        <div className="scan-plot">
          <TacticalChart
            map={map}
            exits={s.exits}
            tickets={s.ops.checkpoints}
            meetings={s.meetings}
            chances={visibleChances(s, 'hunter')}
            options={all}
            pins={pins}
            area={area}
            target={area?.center ?? center}
            accent="#5ff4cf"
            pick={locate}
            focus={[...legal.keys()]}
            closeUp={closeUp}
            scope={old ? undefined : legal}
            signals={old ? undefined : localSignals(s, p)}
            scanning
            showCoverage
          />
          <div className="scope-footer">
            <b>
              <Crosshair size={16} />
              {area?.center ?? center} {area?.line && ' · ' + lineName(area.line, map)}
            </b>
            <span>{old ? '第 ' + old.round + ' 轮记录' : radius}</span>
          </div>
        </div>
        <div className="scan-controls" key={history ?? 'live'}>
          {old ? (
            <div className="scan-old">
              <button onClick={reset} className="link-btn">
                返回落圈
              </button>
              <h3>{reportText(old, map)}</h3>
              {old.kind === 'line' && <ListeningSection map={map} area={old} stations={stations} />}
              <p>
                由{roles[s.players.find((x) => x.id === old.hunterId)!.role].name}发起，消耗 {old.cost}{' '}
                点情报。历史信号只反映扫描当时的区域。
              </p>
              <button
                className="secondary"
                onClick={() => {
                  reset()
                  select(old.center)
                  set(old.kind)
                  follow(old.line ?? '')
                }}
              >
                用此站重新预览
              </button>
            </div>
          ) : (
            <>
              <div className="range-picker">
                <div aria-live="polite">
                  <strong>蓝环 · 可投放 {limit.cast} 站</strong>
                  <span data-out={!!outside}>{outside || '相距 ' + legal.get(center) + ' 站'}</span>
                </div>
                <div>
                  <select
                    aria-label="范围内的投放中心"
                    value={outside ? '' : center}
                    onChange={(e) => locate(e.target.value)}
                  >
                    {outside && (
                      <option value="" disabled>
                        {center} · 超距
                      </option>
                    )}
                    {Array.from(legal, ([n, d]) => (
                      <option key={n} value={n}>
                        {n} · {d ? d + ' 站' : '本站'}
                      </option>
                    ))}
                  </select>
                  <button className="secondary" onClick={() => locate(p.station)}>
                    回本站
                  </button>
                </div>
              </div>
              <div className="sweep-kinds">
                {sweepKinds.map((id) => (
                  <button
                    key={id}
                    aria-pressed={id === kind}
                    onClick={() => {
                      reset()
                      set(id)
                    }}
                  >
                    <span>{sweeps[id].name}</span>
                    <b>{price(s, id)} 点</b>
                  </button>
                ))}
              </div>
              {kind === 'line' && (
                <select
                  aria-label="监听线路"
                  value={route?.id}
                  onChange={(e) => {
                    arm(false)
                    follow(e.target.value)
                  }}
                >
                  {lines.map((l) => (
                    <option key={l.id} value={l.id}>
                      {lineName(l.id, map)}
                      {listenLimit(l) ? '' : ' · 不可监听'}
                    </option>
                  ))}
                </select>
              )}
              {outside ? (
                <p className="outside-guide">
                  从{p.station}出发，按轨道最短站数计算。换乘不加站数，增幅只扩大覆盖范围。
                </p>
              ) : kind === 'line' ? (
                <>
                  {area ? (
                    <ListeningSection map={map} area={area} stations={stations} />
                  ) : (
                    <div className="listen-blocked">
                      不足 6 站的交路和站外接驳不能监听。可切换线路、改选其他车站或用小圈扫描。
                    </div>
                  )}
                  <p>
                    只听所选交路的连续区间，最多覆盖半条线，强化后每侧也不超过 {maxListenRadius}{' '}
                    站。到终点即止，换乘站不延伸到其他线。
                  </p>
                </>
              ) : (
                <p>蓝环内选中心，绿色为实际覆盖站。确认后只返回区域信号总数。每个假信号计 1，隐身者不计。</p>
              )}
              {p.filter && (
                <div className="active-filter">
                  {p.filter === 'heat'
                    ? '热成像 · 额外判断是否有可见热源'
                    : '信号鉴别 · 额外判断是否含假信号'}
                </div>
              )}
              {!!intel.noise && <div className="jammed">受到干扰 · 已计入 {intel.noise} 点附加费</div>}
            </>
          )}
          {!old && <Proximity s={s} p={p} locate={locate} />}
          {patrol && (
            <details className="near-report patrol-log">
              <summary>本轮免费巡检 · {patrol.circles.filter((c) => c.count).length} 圈有信号</summary>
              <p>点圈心站名可预览手动扫描。巡检只提供本轮开始追捕时的区域总数。</p>
              <div>
                {[...patrol.circles]
                  .sort((a, b) => b.count - a.count)
                  .map((c) => (
                    <button key={c.center} data-contact={!!c.count} onClick={() => locate(c.center)}>
                      <span>{c.center}</span>
                      <strong>{c.count} 个信号</strong>
                    </button>
                  ))}
              </div>
            </details>
          )}
          <details className="scan-coverage" key={area?.center + ':' + area?.kind}>
            <summary>范围内的 {stations.length} 个车站</summary>
            <div>
              {stations.map((n) => (
                <button key={n} onClick={() => choose(n)}>
                  <MapPin size={12} />
                  {n}
                </button>
              ))}
            </div>
          </details>
          <div className="intel-log">
            <h4>
              <History size={15} /> 队内共享 · {intel.reports.length} 次扫描
            </h4>
            {!intel.reports.length ? (
              <p>第二轮开放。每轮补充 1 点，上限 10。全队扫完后间隔一整轮，本人间隔两整轮。</p>
            ) : (
              intel.reports
                .map((r, i) => (
                  <button
                    key={i}
                    aria-pressed={i === history}
                    onClick={() => {
                      show(i)
                      arm(false)
                    }}
                  >
                    {reportText(r, map)} <ChevronRight size={13} />
                  </button>
                ))
                .reverse()
            )}
          </div>
        </div>
        {!old && (
          <div className="scan-commit" data-armed={verify}>
            <div className="row">
              <button
                className={verify ? 'secondary' : 'primary'}
                disabled={!verify && !!block}
                aria-expanded={verify}
                onClick={() => arm(!verify)}
              >
                {verify ? (
                  '返回调整'
                ) : (
                  <>
                    <Radar size={16} />
                    {block || '核对消耗 · ' + scanCost(s.map) + ' 行动点 + ' + cost + ' 情报'}
                  </>
                )}
              </button>
              {verify && (
                <button
                  className="primary"
                  aria-describedby="scan-summary"
                  disabled={!!block}
                  onClick={() => send(order)}
                >
                  <Radar size={16} />
                  确认扫描
                </button>
              )}
            </div>
            {verify && (
              <p id="scan-summary" role="status">
                <strong>
                  <AlertTriangle size={15} />
                  {sweeps[kind].name} · {area?.center} · {stations.length} 站
                </strong>
                {area?.line && (
                  <span>
                    {lineName(area.line, map)} · {stations[0]} 至 {stations.at(-1)}
                  </span>
                )}
                <span>
                  行动点 {s.points} → {s.points - scanCost(s.map)}　情报 {intel.energy} →{' '}
                  {intel.energy - cost}
                </span>
                <span>
                  {s.points > scanCost(s.map)
                    ? '扫描后可继续出牌、发动技能和移动。'
                    : '确认后行动点用尽，本回合结束。'}
                </span>
                <span>
                  下次扫描　全队第 {s.round + 2} 轮 · 本人第 {s.round + 3} 轮
                </span>
              </p>
            )}
          </div>
        )}
      </div>
    </Dialog>
  )
}

export function Receipt({ report, s, close }: { report: ScanReport; s: GameState; close: () => void }) {
  const stops = coverage(s.map, report)
  const n = stops.length
  const continueMove = s.phase === 'move' && s.players[s.turn].id === report.hunterId
  return (
    <div
      className="handover scan-receipt"
      role="dialog"
      aria-modal="true"
      aria-label="扫描报告"
      onKeyDown={(e) => {
        if (e.key === 'Tab') e.preventDefault()
        if (e.key === 'Escape') close()
      }}
    >
      <div className="pulse-stamp">
        <Radar size={46} />
      </div>
      <small>
        巡轨署共享 · 第 {report.round} 轮 · {sweeps[report.kind].name}
      </small>
      <h1>
        <strong>{report.count}</strong> 个信号
      </h1>
      <h3>
        {report.center}
        {report.line
          ? ' · ' + lineName(report.line, s.map) + ' · ' + stops[0] + ' 至 ' + stops.at(-1)
          : ''} · {n} 站
      </h3>
      <p>
        {report.heat !== undefined
          ? report.heat
            ? '检测到可见热源。'
            : '未检测到可见热源。'
          : report.mixed !== undefined
            ? report.mixed
              ? '存在假信号。'
              : '未发现假信号。'
            : ''}
        隐身者不会发出信号，假人可以误导扫描。
        <br />
        消耗 {scanCost(s.map)} 行动点、{report.cost} 情报。
        {continueMove ? '还有 ' + s.points + ' 行动点可用。' : '行动点已用完。'}
      </p>
      <button className="primary" autoFocus onClick={close}>
        {continueMove ? '继续选站移动' : '收起报告并继续'} <ChevronRight size={17} />
      </button>
    </div>
  )
}

// The stolen footprint belongs to the runners. Never retrieve the hunters'
// live report here, even after they make a second scan at the same center.
export function CounterIntel({ s, p, close, choose }: Omit<Control, 'send'>) {
  const { map } = s
  const { intercepted: area, echoes } = intelView(s, 'runner')
  const stations = area ? coverage(map, area) : []
  const [target, select] = useState(area?.center ?? echoes[0]?.station ?? p.station)
  const all = useMemo(() => Object.keys(map.stations), [map])
  const pins = visiblePlayers(s, 'runner').map((q) => ({
    station: q.station,
    label: q.id.slice(-1),
    color: teamColor[q.side],
  }))
  for (const echo of echoes) pins.push({ station: echo.station, label: '假', color: '#d699ff' })
  return (
    <Dialog
      title="反侦察"
      close={close}
      wide
      actions={
        <span className="signal-meter">
          <Radio size={16} />
          夜渡盟共享
        </span>
      }
    >
      <div className="scan-room">
        <div className="scan-plot">
          <TacticalChart
            map={map}
            exits={s.exits}
            tickets={s.ops.checkpoints}
            meetings={s.meetings}
            options={all}
            pins={pins}
            area={area}
            target={target}
            pick={select}
            accent="#6de4ff"
            scanning
            label="查询截获区域和假人位置"
            focus={stations.length ? stations : undefined}
            showCoverage={!!area}
          />
          <div className="scope-footer">
            <b>
              <Crosshair size={16} />
              {target}
            </b>
            {area && <span>{stations.includes(target) ? '在截获范围内' : '在截获范围外'}</span>}
          </div>
        </div>
        <div className="scan-controls">
          <Proximity s={s} p={p} locate={select} />
          <div className="scan-old">
            <h3>{area ? '第 ' + area.round + ' 轮 · ' + sweeps[area.kind].name : '尚未截获扫描'}</h3>
            {area?.kind === 'line' && <ListeningSection map={map} area={area} stations={stations} />}
            {area ? (
              <p>
                中心为{area.center}
                {area.line ? ' · ' + lineName(area.line, map) : ''}，当时覆盖 {stations.length}{' '}
                站。反向监听只保留使用时截获的范围，无法获知信号数或后续扫描。
              </p>
            ) : (
              <p>
                使用「反向监听」可以获取巡轨署最近一次扫描的范围。隐身可以避开视野和扫描，仍会被经过同站的巡轨署抓住。
              </p>
            )}
          </div>
          {area && (
            <details className="scan-coverage">
              <summary>截获范围内的 {stations.length} 个车站</summary>
              <div>
                {stations.map((n) => (
                  <button key={n} aria-pressed={target === n} onClick={() => select(n)}>
                    {n}
                  </button>
                ))}
              </div>
            </details>
          )}
          <div className="intel-log">
            <h4>
              <Radio size={15} />
              本方假信号 · {echoes.length} 个
            </h4>
            {echoes.length === 0 && <p>可用全息假人、幽灵乘客等道具误导扫描。紫色「假」字标出诱饵所在站。</p>}
            {echoes.map((e, i) => (
              <button key={i} aria-pressed={target === e.station} onClick={() => select(e.station)}>
                <span>
                  {cards[e.kind].name} · {e.station}
                  <br />
                  有效至第 {e.through} 轮{e.path.length ? ' · 下一站 ' + e.path[0] : ''}
                </span>
                <ChevronRight size={14} />
              </button>
            ))}
          </div>
        </div>
        <div className="scan-commit">
          <button className="primary" onClick={() => choose(target)} disabled={target === p.station}>
            <MapPin size={16} />
            {target === p.station ? '你在当前站' : '规划至' + target}
          </button>
        </div>
      </div>
    </Dialog>
  )
}
