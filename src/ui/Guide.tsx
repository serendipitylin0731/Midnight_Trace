import { tariffs } from '../game/rail'
import { useState } from 'react'
import { Dialog, Face, ItemArt, teamName, teamColor, ExitIcon } from './shared'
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
              {v.runners} 名逃跑者对抗 {v.hunters} 名追踪者，每个角色独立行动。当前采用轮流探测 ，最多{' '}
              {v.rounds} 回合。
            </p>
            <h4 className="runner">逃跑者</h4>
            <p>
              每局抽出 {s.initialExits.length} 个 <ExitIcon />{' '}
              黄色出口。到达出口的逃跑者离场，该出口关闭。其他队员仍要继续突围。救出至少{' '}
              {Math.floor(v.runners / 2) + 1} 人获胜，全员撤离为完胜。
            </p>
            <h4 className="hunter">追踪者</h4>
            <p>
              经过或到达逃跑者所在站就会停下并抓获对方。当逃方全部撤离、被捕或时间耗尽，撤离不足半数时追方赢。尚未撤离的人计为滞留。刚好一半是平局。
            </p>
            <h3>每轮如何行动</h3>
            <ol>
              <li>
                逃方先行，每人掷一次骰。逃方 1–{v.runnerDie} 点，追方 1–{v.hunterDie}{' '}
                点，技能和事件会修正点数。
              </li>
              <li>
                每名追踪者掷骰后可先免费探测一次。每人每次能用一张道具。点击高亮站点预览路线，再确认移动。普通地铁每站
                1 点。
              </li>
              <li>
                第一次选线免费。在出发站或途中经过的换乘站均可换线，点数够就能多次换乘。可以只换线、少走几站或停留，剩余点数不保留。
              </li>
              <li>可经过队友，不能同站停留。逃方不能穿过追方。可在“可选路线”查看换乘和总花费。</li>
            </ol>
            <p>空格键掷骰，回车确认目的地。对局自动保存在当前浏览器中。</p>
          </>
        )}
        {tab === 1 && (
          <>
            <h3>本局采用轮流探测</h3>
            <p>同阵营共享位置情报，各有自己的手牌。虚线人物是最后一次目击的地点，旁边标注目击轮次。</p>
            <h4>轮流探测</h4>
            <p>
              逃跑者能看见所有追踪者。追方没有被动视野，也没有周期定位。每位追踪者在自己的回合掷骰后可免费探测一次，不消耗行动点或出牌机会。
            </p>
            <p>
              相距 {v.radius}{' '}
              站内能锁定站名，超过这个范围会得到八方位和距离区间。隐身只留下方位。队友共享线索，直至目标再次移动或被抓。地图上的青色虚线圈表示符合线索的候选站。
            </p>
            <h3>行程计费</h3>
            {Object.values(tariffs).map((t) => (
              <p key={t.name}>
                <strong style={{ color: t.tint }}>{t.name}</strong>　{t.desc}
              </p>
            ))}
            <h3>看懂棋盘</h3>
            <p>
              点击站点查看线路和费用。实心小圆点是普通站，白色圆环是换乘站。滚轮或双指缩放，拖动平移。线路交叉处只有共同站点可以换乘。
            </p>
            <p>
              本图共有 {Object.keys(s.map.stations).length} 站、{s.map.lines.length} 条线。 同号 A/B
              交路的共线段免换乘费。使用左上角查找车站，放大可见更多站名。 换乘费按通道长短分为 1 至 3
              点并加上本图修正（{v.transfer}）。实际出行请参考运营方线路图。
            </p>
            <p>撤离点包括{s.exits.join('、')}。</p>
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
