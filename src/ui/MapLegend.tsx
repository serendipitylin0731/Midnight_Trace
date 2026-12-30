import { typicalScans, scanRadius, scanCost, scanOpens } from '../game/intel'
import { tariffs, lineName } from '../game/rail'
import { sites } from '../game/stories'
import type { GameState } from '../game/types'
import { Dialog } from './shared'
import { RouteIcon } from './RouteIcon'
import { ChevronDown } from 'lucide-react'
import './guide.css'

export function MapLegend({ state, close }: { state: GameState; close: () => void }) {
  return (
    <Dialog title="地图图例" close={close} wide>
      <div className="scroll-inner guide">
        <Atlas s={{ map: state.map, settings: state.settings, live: state }} />
      </div>
    </Dialog>
  )
}
type GuideInfo = Pick<GameState, 'map' | 'settings'> & { live: GameState }
function Atlas({ s }: { s: GuideInfo }) {
  const v = s.settings
  return (
    <>
      <h3>地图图例</h3>
      <div className="atlas-key">
        <span>
          <i className="unit-key runner" />
          夜渡盟
        </span>
        <span>
          <i className="unit-key hunter" />
          巡轨署
        </span>
        <span>
          <i>●</i>普通车站
        </span>
        <span>
          <i className="transfer-key" />
          换乘站
        </span>
        <span>
          <RouteIcon kind="meeting" />
          联络站 · 停靠
        </span>
        <span>
          <RouteIcon kind="exit" />
          撤离点 · 停靠
        </span>
        <span>
          <RouteIcon kind="stamp" />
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
        双方锁定落点后，巡轨署能看到夜渡盟每位特员的「出发站」。标记留在原地，只有新的公开目击才会替换它。
      </p>
      <p>
        沿轨道计算最少站数，换乘不额外加站。蓝色虚环代表你的视野，橙色感叹号表示站内有敌方信号。点特员下方的视野按钮查看附近各站。视野自动更新，只属于本人，不消耗情报，也不留下目击历史。
      </p>
      <p>
        巡轨署只知道站内有没有信号，同站多人也只亮一次，隐身免显，假人会亮。夜渡盟始终可见巡轨署全员，站点详情会提示是否进入对手的视野。双方都能在视野内发现敌方陷阱。
      </p>
      <h3>全网巡检</h3>
      <p>
        每轮夜渡盟全部走完后，全图自动刷新一批随机巡检圈。巡轨署全队共享当时的结果，行动点、情报和扫描冷却均不受影响。橙圈标出区域总信号数，浅蓝虚圈表示没有发现信号。隐身者不计，假人也会亮。点右上角「巡检」可定位、查看队友已查车站和上轮信号。眼睛按钮可以切换显示范围。
      </p>
      <h3>手动扫描与反侦察</h3>
      <p>
        扫描图上的蓝环标出可选中心。以本人所在站为起点，圆心和线路监听中心均须在特员投放距离内。绿色是实际覆盖范围，可以延伸到蓝环外。扫描增幅只影响覆盖范围。巡轨署在本图的个人视野为{' '}
        {1 + (s.map.recon?.sightBonus ?? 0)}–{(s.map.compact ? 2 : 3) + (s.map.recon?.sightBonus ?? 0)}{' '}
        站。投放距离随地图规模缩放，数值见盲选面板。
      </p>
      <p>
        第 {scanOpens(s.map)} 轮起，掷骰后可花 {scanCost(s.map)}{' '}
        行动点扫描或监听。还有余点就能继续出牌、发动技能和移动。行动点刚好用完就结束本次行动。
      </p>
      <p>
        扫描还需团队情报。巡轨署共享 6 点初始情报，每轮补 1 点，最多 10 点。小圈 3 点、区域 5 点、广域 7
        点。线路监听 6 点，只覆盖选定站附近的一段线路。电磁干扰使下一次多耗 2 点。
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
        个信号。热成像额外区分是否有未隐身真人，信号鉴别器额外提示有无假信号，两者只能装备一种。夜渡盟用反向监听能截获上次扫描范围与轮次，点「反侦察」可以查看覆盖站点与己方假人剩余时间。
      </p>
      <h3>夜渡盟如何预判追击</h3>
      <p>
        选路时，红色虚圈表示至少一名巡轨署特员在基础骰面范围内能到达该站。预警按其公开位置与所在线路，计入途中换乘、快线和接驳费用。它不会估算道具、技能、联动、先后手或事件。巡轨署可能绕行，也可能突然加速。能立即撤离的路线会优先标记撤离。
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
        普通开局只有天赋指定的道具。轮到自己时，点一张牌可选择丢弃，掷骰后可连续使用符合条件的道具。手牌上限 3
        张，额外补给一般转为下次行动点
        +1。下家指下一位在场队友，只剩自己时给自己。护盾挡一次负面事件或干扰，无法抵消抓捕。
      </p>
      {s.map.mode === 'relay' && (
        <p className="stamp-ticket">
          <RouteIcon kind="stamp" /> 绿色车票是验票站，夜渡盟经过即可领证，进度保密。
        </p>
      )}
      <h3>当前线网</h3>
      <p>撤离点只设在只能原路折返的线网尽头。能换线继续前进的终点站不参与抽签。</p>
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
