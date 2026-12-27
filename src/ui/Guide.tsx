import { useState } from 'react'
import { Dialog, Face, ItemArt, teamName, visionName, teamColor, ExitIcon } from './shared'
import { cards, events } from '../game/cards'
import { roles } from '../game/roles'
import type { GameState, CardId } from '../game/types'

export function Guide({ state: s, close }: { state: GameState; close: () => void }) {
  const [tab, setTab] = useState(0)
  const v = s.settings
  return (
    <Dialog title="玩法指南" close={close}>
      <div className="tabs">
        {['快速上手', '视野与地图', '角色技能', '卡牌与事件'].map((name, i) => (
          <button key={i} className={tab === i ? 'on' : ''} onClick={() => setTab(i)}>
            {name}
          </button>
        ))}
      </div>
      <div className="scroll-inner guide" key={tab}>
        {tab === 0 && (
          <>
            <h3>
              {s.map.name} · {s.map.title}
            </h3>
            <p>
              {v.runners} 名逃跑者对抗 {v.hunters} 名追踪者，每个角色独立行动。当前采用{visionName[v.vision]}
              ，最多 {v.rounds} 回合。
            </p>
            <h4 className="runner">逃跑者</h4>
            <p>
              任意一人到达地图上 {s.map.exits.length} 个 <ExitIcon />{' '}
              黄色撤离点之一，全队获胜。看准追踪者的位置，提前在换乘站变向。
            </p>
            <h4 className="hunter">追踪者</h4>
            <p>
              经过或到达逃跑者所在站就会停下并抓获对方。抓住所有逃跑者，或坚持到最后一轮结束，无人撤离即可获胜。
            </p>
            <h3>每轮如何行动</h3>
            <ol>
              <li>
                逃方先行，每人掷一次骰。逃方 1–{v.runnerDie} 点，追方 1–{v.hunterDie}{' '}
                点，技能和事件会修正点数。
              </li>
              <li>
                {v.vision === 'probe' && '每名追踪者掷骰后可先免费探测一次。'}
                掷骰后可以使用一张道具。点击高亮站点预览路线，再确认移动。每过一站花 1
                点，只能沿一条线朝同一方向走。
              </li>
              <li>
                第一次选线免费。之后在出发站换线要先付换乘费。可以只换线、少走几站或停留，剩余点数不保留。
              </li>
              <li>
                可经过队友，不能同站停留。逃方不能穿过追方。撞上隐藏追踪者时，逃方会停在之前最后一个空站，双方位置暴露。
              </li>
            </ol>
            <p>空格键掷骰，回车确认目的地。对局自动保存在当前浏览器中。</p>
          </>
        )}
        {tab === 1 && (
          <>
            <h3>本局采用{visionName[v.vision]}</h3>
            <p>同阵营共享位置情报，各有自己的手牌。虚线人物是最后一次目击的地点，旁边标注目击轮次。</p>
            <h4>轮流探测</h4>
            <p>
              逃跑者能看见所有追踪者。追方没有被动视野，也没有周期定位。每位追踪者在自己的回合掷骰后可免费探测一次，不消耗行动点或出牌机会。
            </p>
            <p>
              相距 {v.radius}{' '}
              站内能锁定站名，超过这个范围会得到八方位和距离区间。隐身只留下方位。队友共享线索，直至目标再次移动或被抓。地图上的青色虚线圈表示符合线索的候选站。
            </p>
            <h4>全图可见</h4>
            <p>双方位置公开，隐身卡和扫描卡改为其他道具。</p>
            <h4>周期定位</h4>
            <p>
              追踪者位置公开。逃跑者每 {v.pulse} 轮行动后暴露至下次移动，或在 {v.radius}{' '}
              站内被看到。隐身能屏蔽定位和扫描，相邻仍可见。
            </p>
            <h4>双向迷雾</h4>
            <p>周期定位照常，逃跑者也只能在近距发现追踪者。距离按最少经过站数计算，忽略换乘费。</p>
            <h3>看懂棋盘</h3>
            <p>
              点击站点查看线路和费用。实心小圆点是普通站，白色圆环是换乘站。滚轮或双指缩放，拖动平移。线路交叉处只有共同站点可以换乘。
            </p>
            <p>
              本图共有 {Object.keys(s.map.stations).length} 站、{s.map.lines.length} 条线。
              {s.map.id.endsWith('-full')
                ? '大棋盘按收录的站序逐站行进，同号 A/B 交路的共线段可免费改乘。使用左上角查找车站，放大可见更多站名。'
                : '快速局站序经过压缩。'}
              换乘费按通道长短分为 1 至 3 点并加上本图修正（{v.transfer}）。实际出行请参考运营方线路图。
            </p>
            <p>撤离点包括{s.map.exits.join('、')}。</p>
          </>
        )}
        {tab === 2 &&
          Object.entries(roles).map(([id, r]) => (
            <div key={id} className="guide-role">
              <Face id={id} />
              <div>
                <strong style={{ color: teamColor[r.side] }}>
                  {r.name} · {r.skill}
                </strong>
                <small>{teamName[r.side]} / 被动</small>
                <p>{r.desc}</p>
              </div>
            </div>
          ))}
        {tab === 3 && (
          <>
            <p>
              场上有 {v.chances} 个紫色机会站，每 {v.refresh}{' '}
              轮刷新。落站才触发，每次刷新每队各领一次。站点公开，结果保密，领完只在本方地图消失。
            </p>
            <p>有空位时 60% 获得一张新卡，否则触发随机事件。卡槽满时一定触发事件。</p>
            {Object.entries(cards).map(([id, c]) => (
              <div key={id} className="guide-role">
                <ItemArt id={id as CardId} />
                <div>
                  <strong>{c.name}</strong>
                  <small>{c.side === 'both' ? '通用' : teamName[c.side]}</small>
                  <p>{c.desc}</p>
                </div>
              </div>
            ))}
            <h3>即时事件</h3>
            {events.map((e) => (
              <p key={e.id}>
                <b className={e.bad ? 'hunter' : 'runner'}>{e.name}</b>　{e.desc}
              </p>
            ))}
          </>
        )}
      </div>
    </Dialog>
  )
}
