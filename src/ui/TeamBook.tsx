import { knownSkills, type Roster } from '../game/availability'
import { useState } from 'react'
import { ArrowRight, BookmarkCheck, Save, Trash2 } from 'lucide-react'
import { abilities } from '../game/abilities'
import { roles } from '../game/roles'
import type { Settings, Side } from '../game/types'
import { Dialog, Face, teamColor, teamName } from './shared'
import { save, read } from './session'
import { type FormationCard, cardKey, readCards, formationCard, collectionLimit } from './teams'
import './teams.css'

function Crew({ card }: { card: FormationCard }) {
  return (
    <div className="book-members">
      {card.members.map(({ role, skill }) => (
        <span key={role}>
          <Face id={role} />
          <span>
            {roles[role].name}
            <small>{abilities[skill].name}</small>
          </span>
        </span>
      ))}
    </div>
  )
}

export function TeamBook({
  roster,
  settings,
  side,
  back,
  load,
}: {
  roster: Roster
  settings: Settings
  side: Side
  back: () => void
  load: (card: FormationCard) => void
}) {
  const key = 'formations-' + side
  const [cards, update] = useState(() => readCards(read<unknown>(key, []), side))
  const [title, rename] = useState('')
  const [deleting, confirm] = useState('')
  const [message, notify] = useState('')
  const next = formationCard(settings, side, title)
  const id = cardKey(next)
  const existing = cards.find((c) => cardKey(c) === id)
  const full = cards.length >= collectionLimit && !existing
  const persist = (list: FormationCard[], text: string) => {
    if (save(key, list)) {
      update(list)
      notify(text)
      rename('')
      confirm('')
    } else notify('浏览器未能保存，请检查存储设置。当前阵容未变。')
  }
  return (
    <Dialog title={'常用阵容 · ' + teamName[side]} close={back} wide>
      <div className="scroll-inner team-book">
        <div className="book-current">
          <div className="book-title">
            <BookmarkCheck size={16} style={{ color: teamColor[side] }} /> 当前编排
            <small>
              本机 {cards.length} / {collectionLimit}
            </small>
          </div>
          <Crew card={next} />
          <form
            onSubmit={(e) => {
              e.preventDefault()
              if (full) return
              const card = title.trim() || !existing ? next : existing
              persist([card, ...cards.filter((c) => cardKey(c) !== id)], '已保存「' + card.name + '」')
            }}
          >
            <input
              aria-label="阵容名称"
              value={title}
              maxLength={16}
              onChange={(e) => rename(e.target.value)}
              placeholder={existing?.name ?? next.name}
            />
            <button className="primary" type="submit" disabled={full}>
              <Save size={15} />
              {existing ? '更新名称' : '保存本方'}
            </button>
          </form>
          <div role="status" className="book-status">
            {message ||
              (full ? '常用阵容已满，移除一套后可继续保存。' : '保存在此浏览器，随时可在其他城市使用。')}
          </div>
        </div>
        <p>
          载入本方的角色、技能与顺序。人数不同时按顺序优先上场，缺额沿用当前队员。真人席位和地图参数保持不变。
        </p>
        {cards.map((card) => {
          const key = cardKey(card)
          const field = card.members.slice(0, side === 'runner' ? settings.runners : settings.hunters)
          const missing = field.filter((m) => !roster[m.role])
          const trained = field.filter(
            (m) => roster[m.role] && !knownSkills(m.role, roster).includes(m.skill),
          )
          return (
            <article key={key}>
              <div className="book-title">
                <b>{card.name}</b>
                <small>{card.members.length} 人</small>
                {key === id && <em>当前</em>}
              </div>
              <Crew card={card} />
              {!!missing.length && <p>需先招募 {missing.map((m) => roles[m.role].name).join('、')}</p>}
              {!!trained.length && (
                <p>
                  {trained.map((m) => roles[m.role].name).join('、')}{' '}
                  的原技能尚未解锁，载入时改用当前默认技能。
                </p>
              )}
              <div className="book-controls">
                {key === deleting ? (
                  <>
                    <span>移除这套阵容？</span>
                    <button className="secondary" onClick={() => confirm('')}>
                      取消
                    </button>
                    <button
                      className="secondary remove"
                      onClick={() =>
                        persist(
                          cards.filter((c) => cardKey(c) !== key),
                          '已移除「' + card.name + '」',
                        )
                      }
                    >
                      确认移除
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="link-btn"
                      aria-label={'移除 ' + card.name}
                      onClick={() => {
                        confirm(key)
                        notify('')
                      }}
                    >
                      <Trash2 size={14} /> 移除
                    </button>
                    <button className="secondary" disabled={!!missing.length} onClick={() => load(card)}>
                      载入编排 <ArrowRight size={14} />
                    </button>
                  </>
                )}
              </div>
            </article>
          )
        })}
      </div>
      <div className="dialog-foot">
        <button className="secondary" onClick={back}>
          返回编排
        </button>
      </div>
    </Dialog>
  )
}
