import { typicalScans, scanRadius } from '../game/intel'
import { useMemo, useState, type ReactNode } from 'react'
import {
  ArrowRight,
  ChevronDown,
  Dices,
  Search,
  Link2,
  MoveRight,
  RadioTower,
  TicketCheck,
  Sparkles,
  X,
} from 'lucide-react'
import { tariffs, lineName } from '../game/rail'
import { cityBoard, modes } from '../maps/catalog'
import { settingsFor } from './session'
import { sites, events, stories } from '../game/stories'
import { IncidentArt } from './Illustrations'
import { meetingRule, incidents, type IncidentId } from '../game/operations'
import { cards } from '../game/cards'
import { abilities, skillChoices, skillTypes } from '../game/abilities'
import { links, linkNames, linkDetail } from '../game/links'
import { roles, organizations, teams } from '../game/roles'
import { reachLabel } from '../game/sight'
import type { GameState, CardId, BoardMap } from '../game/types'
import { Dialog, Face, ItemArt, teamName, teamColor, ExitIcon } from './shared'
import { Stock } from './Loadout'
import { Drills } from './Drills'
import './guide.css'

type GuideInfo = Pick<GameState, 'map' | 'settings'> & { live?: GameState }
function Intro({ s, practice }: { s: GuideInfo; practice: () => void }) {
  const v = s.settings
  const mode = modes[s.map.mode ?? 'full']
  return (
    <>
      <div className="book-intro">
        <div>
          <small>
            {s.map.title}　/　{mode.name}
          </small>
          <h3>
            {v.runners} 位逃跑者 <span>对阵</span> {v.hunters} 位追踪者
          </h3>
          <p>{mode.desc}</p>
        </div>
        <div className="book-stat">
          <b>{s.live?.initialExits.length ?? v.gates}</b>撤离点
        </div>
        <div className="book-stat">
          <b>{v.rounds}</b>轮上限
        </div>
      </div>
      <p>
        每张地图固定一套规则。选好地图后，在「人数与席位」选择双方人数并分配玩家与电脑的席位。两队互相盲选角色、技能，再各自从地图上的候选区域选择起点。全部锁定后公开双方阵容，追方看不到逃方的部署选择和任务进度。
      </p>
      <div className="book-pair">
        <article className="runner">
          <h4>逃跑者 · 从中心出发</h4>
          <p>
            你能看见所有追方。
            {s.live
              ? meetingRule(s.live)
              : v.contacts === 2
                ? '每名逃方须停靠两处相隔足够远的蓝色联络站。'
                : v.contacts === 0
                  ? '本城无需联络。'
                  : '每名逃方须停靠一处蓝色联络站。'}
            满足条件后停在黄色出口 <ExitIcon /> 即撤离，已用出口永久关闭。
            {s.map.mode === 'relay' && '必须先验票。'}全队至少撤出{' '}
            <strong>{Math.floor(v.runners / 2) + 1} 人</strong>就能赢。
          </p>
        </article>
        <article className="hunter">
          <h4>追踪者 · 在外围集结</h4>
          <p>
            近处能看见匿名信号。掷骰后可放弃移动、消耗情报进行扫描，获得范围内的信号总数。经过隐匿或显形的对手即停下抓人。设法把撤离人数压到半数以下。
          </p>
        </article>
      </div>
      <p>全体逃方离场或末轮结束后结算。平分人数时为平局。全员撤离、全员抓获、超时封锁都有不同评价。</p>
      <div className="guide-learn">
        <h3>一轮怎么走</h3>
        <button onClick={practice}>
          {s.live ? '规则练习' : '第零章实操'} <ArrowRight size={14} />
        </button>
      </div>
      <div className="book-steps">
        <span>
          <Dices size={17} />
          掷骰
        </span>
        <ArrowRight size={13} />
        <span>
          <Sparkles size={17} />
          技能与卡
        </span>
        <ArrowRight size={13} />
        <span>
          <RadioTower size={17} />
          追方可扫描
        </span>
        <b>或</b>
        <span>
          <MoveRight size={17} />
          确认行程
        </span>
      </div>
      <ol>
        <li>
          逃方依次行动，随后轮到追方。逃方掷 1–{v.runnerDie}，追方掷 1–{v.hunterDie}
          。被动和联动自动生效，最终行动点为 1–12。
        </li>
        <li>
          在大厅点「特员招募」获得特员卡，去「特员档案」消耗同名卡、训练手册和进阶芯片升级。每级多一项主动可选，最高
          5 级。盲选时装备一项，局内每次可发动一项主动技能、打一张道具。技能开局第 2
          轮就绪，充能可提前。扫描与移动二选一。强化道具和技能要在扫描前使用。
        </li>
        <li>
          点击高亮车站看走法，再确认移动。首次选线免费，途中可多次付费换乘。可经过队友，不能同站停留。逃方无法穿过追方。想指定必经站，在「可选路线」里选择「指定途经站」，再选终点。途经站本身不额外收费。
        </li>
        <li>
          可以只换线、少走几步或留在原站。剩余点数通常作废。要去远处，点「目标」或搜索车站，再规划路线。
        </li>
      </ol>
      <p>点大厅人物可切换已拥有的特员。金券用来寻访皮肤等藏品，在「收藏」里按人换装。换装只影响显示。</p>
      <p>空格掷骰，回车确认，Esc 返回。浏览器会在本机保存当前进度。同屏轮流时，交接画面出现后再交换设备。</p>
    </>
  )
}
function Atlas({ s }: { s: GuideInfo }) {
  const v = s.settings
  return (
    <>
      <h3>地图图例</h3>
      <div className="atlas-key">
        <span>
          <i className="unit-key runner" />
          逃跑者
        </span>
        <span>
          <i className="unit-key hunter" />
          追踪者
        </span>
        <span>
          <i>●</i>普通车站
        </span>
        <span>
          <i className="transfer-key" />
          换乘站
        </span>
        <span>
          <i style={{ color: '#62dcff' }}>◆</i>联络站 · 停靠
        </span>
        <span>
          <ExitIcon />
          撤离点 · 停靠
        </span>
        <span>
          <TicketCheck size={15} />
          验票站 · 经过
        </span>
        <span>
          <i style={{ color: '#ff92d5' }}>假</i>己方诱饵
        </span>
        <span>
          <i style={{ color: '#ffda52' }}>◉</i>本次可达
        </span>
        <span>
          <i style={{ color: '#ff697d' }}>◌</i>可能被抓
        </span>
        <span>
          <i style={{ color: '#5ff4cf' }}>◌</i>本轮扫描范围
        </span>
        <span>
          <i>◌</i>追踪的目的地
        </span>
      </div>
      <p>
        蓝色联络站打勾代表你已经停靠，变暗代表这次无法计入。灰色虚影代表上次目击。地图上的编号与徽记可点开查看，彩色机会点的含义见下方列表。
      </p>
      <h3>个人视野</h3>
      <p>
        沿轨道计算最少站数，换乘不额外加站。蓝色虚环代表你的视野，橙色感叹号表示站内有敌方信号。点角色下方的视野按钮查看附近各站。视野自动更新，只属于本人，不消耗情报，也不留下目击历史。
      </p>
      <p>
        追方只知道站内有没有信号，同站多人也只亮一次，隐身免显，假人会亮。逃方始终可见所有追方，站点详情会提示是否进入对手的视野。双方都能在视野内发现敌方陷阱。
      </p>
      <h3>区域扫描与反侦察</h3>
      <p>
        扫描图上的蓝环标出可选中心。以本人所在站为起点，圆心和线路监听中心均须在角色投放距离内。绿色是实际覆盖范围，可以延伸到蓝环外。扫描增幅只影响覆盖范围。小图的视野上限为
        2 站，投放距离随地图规模缩放，数值见盲选面板。
      </p>
      <p>
        追方共享 6 点初始情报，每轮补 1 点，最多 10 点。第 2 轮起，可放弃本次移动，在投放范围内选站放圈。小圈
        3 点、区域 5 点、广域 7 点。线路监听 6 点，只覆盖选定站附近的一段线路。电磁干扰使下一次多耗 2 点。
      </p>
      <p>
        落圈时可免费预览范围。确认扫描后，队友共享当时的总信号数，不能获知个人方向、距离或站名。全队需间隔一整轮，本人需间隔两轮。若第
        2 轮扫描，队友最早第 4 轮、本人第 5 轮再扫。
      </p>
      <p>
        以本城各站作圆心，小圈、区域、广域的基础覆盖中位数为 {typicalScans(s.map).join('、')}{' '}
        站。线路监听从中心站向两侧各延伸最多 {scanRadius(s.map, 'line')} 站，强化后每侧上限为 5
        站。覆盖不超过交路的一半。到终点即止，环线按站序跨过首尾，换乘站不会接入其他交路。不足 6
        站的短线不能监听。实际范围以落圈预览为准。未使用的扫描增幅可保留至下次行动，最多保留 3
        级，本次总增幅最多 5 级。隐身不计信号，无法避免同站抓捕。主动暴露位置的技能会使你在地图上显形。
      </p>
      <p>
        每个假人产生 1
        个信号。热成像额外区分是否有未隐身真人，信号鉴别器额外提示有无假信号，两者只能装备一种。逃方用反向监听能截获上次扫描范围与轮次，点「反侦察」可以查看覆盖站点与己方假人剩余时间。
      </p>
      <h3>逃方如何预判追击</h3>
      <p>
        选路时，红色虚圈表示至少一名追方在基础骰面范围内能到达该站。预警按其公开位置与所在线路，计入途中换乘、快线和接驳费用。它不会估算道具、技能、联动、先后手或事件。追方可能绕行，也可能突然加速。能立即撤离的路线会优先标记撤离。
      </p>
      <h3>轨道与换乘</h3>
      <p>
        滚轮或双指缩放，拖动平移。点站名可看费用。白色圆环表示换乘，交叉线只有共站才能换。站点详情中的「分线通道」按一对线路的通道估价，「枢纽估算」按车站规模和长通道资料估价。短、中、长分别为
        1、2、3 点。同号 A/B 支线免费切换。特殊规则和优惠会继续修改费用。
      </p>
      <p>
        {s.map.mode === 'express'
          ? '本城每次换乘少付 1 点。普通地铁先坐 2 站，再走一条原价 1 点的短通道，换线后又坐 2 站，总共 4 点。免费换线不会消耗换乘卡。'
          : '例如先乘普通地铁 2 站，换线花 1 点，再坐 2 站，共 5 点。若使用换乘卡，首次付费换线免费，只需 4 点。'}
      </p>
      <p>
        付不起本站某条通道时，可待命预付本次点数。下次起步换线自动抵扣，可分多轮预付。先乘车再换线会清空预付，余额不能当车费。已有余点储备效果时，先按储备结算。
      </p>
      {Object.entries(tariffs).map(([key, t]) => {
        const lines = s.map.lines.filter((l) => (l.service ?? 'urban') === key)
        if (!lines.length) return null
        return (
          <details key={key} className="fare-block">
            <summary>
              <b style={{ color: t.tint }}>{t.name}</b>　{t.desc}
              <ChevronDown size={15} />
            </summary>
            <p>{lines.map((l) => lineName(l.id, s.map)).join('、')}</p>
          </details>
        )
      })}
      <h3>机会站与装置</h3>
      <p>
        {' '}
        本局配置 {v.chances} 处机会站，每 {v.refresh}{' '}
        轮刷新。停靠才领取，每队各领一次，站点类型公开，结果保密。己方装置可见，敌方支援装置和视野外的陷阱隐藏。装置从放置这一轮起生效
        3 轮，同队在同站后放的会覆盖先放的。
      </p>
      {Object.values(sites).map((site) => (
        <p key={site.name}>
          <b style={{ color: site.color }}>
            {site.symbol}　{site.name}　
          </b>
          {site.desc}
        </p>
      ))}
      <p>
        手牌上限 3 张，额外补给一般转为下次行动点
        +1。下家指下一位在场队友，只剩自己时给自己。护盾挡一次负面事件或干扰，无法抵消抓捕。
      </p>
      {s.map.mode === 'relay' && (
        <p className="stamp-ticket">
          <TicketCheck size={15} /> 蓝票是验票站，逃方经过即可领证，进度保密。
        </p>
      )}
      <h3>当前线网</h3>
      <p>
        {s.map.title} · {Object.keys(s.map.stations).length} 站，{s.map.lines.length} 条交路。
        {s.map.description} 站点位置、方向和费用按棋盘抽象，实际出行请以运营方公告为准。
      </p>
      {s.live ? (
        <p>本轮开放的撤离点有{s.live.exits.join('、')}。</p>
      ) : (
        <p>
          每局从 {s.map.exits.length} 个候选站随机开放 {v.gates} 个撤离点，开局后在地图上公布。
        </p>
      )}
    </>
  )
}
type Page = { key: string; group: string; tags: string[]; text: string; body: ReactNode }
const sorted = ['角色', '联动', '道具', '事件']
function pages(tab: number, map: BoardMap) {
  const rows: Page[] = []
  if (tab === 2) {
    for (const [id, r] of Object.entries(roles)) {
      const org = organizations[r.org]
      const skills = skillChoices(id).map((a) => abilities[a])
      rows.push({
        key: id,
        group: teamName[r.side],
        tags: [org.name],
        text: [
          r.name,
          org.name,
          r.desc,
          r.skill,
          reachLabel(id, map),
          ...skills.flatMap((a) => [a.name, a.desc]),
        ].join(' '),
        body: (
          <details className="book-role">
            <summary>
              <Face id={id} />
              <div>
                <b style={{ color: teamColor[r.side] }}>{r.name}</b>　
                <small>
                  {org.name} · {reachLabel(id, map)}
                </small>
                <p>
                  <strong>{r.skill}</strong>　{r.desc}
                </p>
              </div>
              <ChevronDown size={16} />
            </summary>
            <div>
              {skills.map((a, i) => (
                <div key={a.id}>
                  <b>{a.name}</b>{' '}
                  <small>
                    {i + 1} 级 · {skillTypes[i]} · 冷却 {a.cooldown} 轮
                  </small>
                  <p>{a.desc}</p>
                </div>
              ))}
              <Stock role={id} />
            </div>
          </details>
        ),
      })
    }
  }
  if (tab === 3)
    for (const link of links) {
      const names = linkNames(link),
        desc = linkDetail(link)
      const side = teams.runner.includes(link.orgs[0]) ? 'runner' : 'hunter'
      rows.push({
        key: link.name,
        group: teamName[side],
        tags: link.orgs.map((o) => organizations[o].name),
        text: link.name + names + desc,
        body: (
          <article className="book-record">
            <b style={{ color: teamColor[side] }}>
              <Link2 size={15} />
              {link.name}
            </b>
            <small>{names}</small>
            <p>{desc}</p>
          </article>
        ),
      })
    }
  if (tab === 4)
    for (const [id, c] of Object.entries(cards)) {
      const side = c.side === 'both' ? '通用' : teamName[c.side]
      rows.push({
        key: id,
        group: side,
        tags: [c.family],
        text: c.family + c.name + c.desc,
        body: (
          <article className="book-item">
            <ItemArt id={id as CardId} />
            <div>
              <b>{c.name}</b>
              <small>
                {side} · {c.family}
              </small>
              <p>{c.desc}</p>
            </div>
          </article>
        ),
      })
    }
  if (tab === 5) {
    for (const [id, [name, desc]] of Object.entries(incidents))
      rows.push({
        key: 'weather' + id,
        group: '全城',
        tags: [],
        text: name + desc,
        body: (
          <article className="book-record book-incident">
            <IncidentArt id={id as IncidentId} />
            <div>
              <b style={{ color: '#78d8ff' }}>{name}</b>
              <small>全城 · 持续一轮</small>
              <p>{desc}</p>
            </div>
          </article>
        ),
      })
    for (const e of events)
      rows.push({
        key: 'site' + e.id,
        group: '偶遇',
        tags: [],
        text: e.name + e.desc,
        body: (
          <article className="book-record">
            <b style={{ color: e.bad ? '#ff8a90' : '#46edc3' }}>{e.name}</b>
            <small>{e.bad ? '护盾可抵消' : '偶遇站'}</small>
            <p>{e.desc}</p>
          </article>
        ),
      })
    for (const e of stories)
      rows.push({
        key: 'story' + e.id,
        group: '岔路',
        tags: [],
        text: e.name + e.scene + e.options.map((o) => o.label + o.desc).join(' '),
        body: (
          <article className="book-record">
            <b style={{ color: '#ffc675' }}>{e.name}</b>
            <small>岔路站 · 二选一</small>
            <p>{e.scene}</p>
            {e.options.map((o) => (
              <p key={o.label}>
                <strong>{o.label}</strong>　{o.desc}
              </p>
            ))}
          </article>
        ),
      })
  }
  return rows
}
function Library({ tab, map }: { tab: number; map: BoardMap }) {
  const rows = useMemo(() => pages(tab, map), [tab, map])
  const [group, filter] = useState('')
  const [tag, setTag] = useState('')
  const [query, search] = useState('')
  const grouped = rows.filter((item) => !group || item.group === group)
  const tags = [...new Set(grouped.flatMap((r) => r.tags))]
  const result = grouped.filter(
    (item) => (!tag || item.tags.includes(tag)) && item.text.includes(query.trim()),
  )
  return (
    <>
      <div className="book-filter">
        <div className="segments">
          {['', ...new Set(rows.map((r) => r.group))].map((g) => (
            <button
              key={g}
              aria-pressed={group === g}
              className={group === g ? 'on' : ''}
              onClick={() => {
                filter(g)
                setTag('')
              }}
            >
              {g || '全部'}
            </button>
          ))}
        </div>
        {!!tags.length && (
          <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="按分类筛选">
            <option value="">{tab === 4 ? '全部种类' : '全部组织'}</option>
            {tags.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        )}
        <div className="book-search">
          <Search size={15} />
          <input
            aria-label="搜索图鉴"
            placeholder="搜索名称或效果"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
          {query && (
            <button aria-label="清除搜索" onClick={() => search('')}>
              <X size={14} />
            </button>
          )}
        </div>
      </div>
      <div className="scroll-inner guide" key={group + tag + query}>
        <div className="book-total">
          <b>
            {sorted[tab - 2]}　{result.length} / {rows.length}
          </b>
          <small>
            {
              [
                '点角色查看五级主动技能与组织补给。视野和投放按当前地图显示。',
                '按同队相邻席位配对，末席配首席，离场后联动保留。',
                '每次行动限一张，可和主动技能同回合使用。',
                '全城事件有预告，偶遇随机发生，岔路由你决定。',
              ][tab - 2]
            }
          </small>
        </div>
        {!result.length && <p>没有符合条件的内容。试试「换乘」或「护盾」。</p>}
        {result.map((row) => (
          <div key={row.key}>{row.body}</div>
        ))}
      </div>
    </>
  )
}
export function Guide({
  state,
  close,
  atlas,
  preview,
  tutorial,
}: {
  tutorial?: () => void
  state: GameState
  close: () => void
  atlas?: boolean
  preview?: string
}) {
  const map = preview ? cityBoard(preview) : state.map
  const s: GuideInfo = preview
    ? { map, settings: settingsFor(map) }
    : { map, settings: state.settings, live: state }
  const [tab, setTab] = useState(atlas ? 1 : 0)
  return (
    <Dialog title="玩法指南" close={close} wide>
      <div className="tabs guide-tabs">
        {['入门', '地图', ...sorted, '练习'].map((name, i) => (
          <button
            key={name}
            className={i === tab ? 'on' : ''}
            aria-pressed={i === tab}
            onClick={() => setTab(i)}
          >
            {name}
          </button>
        ))}
      </div>
      {tab === 6 ? (
        <Drills finish={() => setTab(0)} />
      ) : tab >= 2 ? (
        <Library tab={tab} key={tab} map={map} />
      ) : (
        <div className="scroll-inner guide" key={tab}>
          {tab === 0 ? <Intro s={s} practice={tutorial ?? (() => setTab(6))} /> : <Atlas s={s} />}
        </div>
      )}
    </Dialog>
  )
}
