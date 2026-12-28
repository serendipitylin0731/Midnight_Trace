import { useState } from 'react'
import { ArrowLeft, ArrowRight, Film, History, ArchiveRestore, Trash2, CloudOff } from 'lucide-react'
import { Dialog } from './shared'
import { Review } from './Review'
import { score } from '../game/score'
import { modes } from '../maps/catalog'
import { slots, type Recent } from './recent'
import './archive.css'

export interface ArchiveControls {
  recent: Recent[]
  saved: boolean
  resume: (entry: Recent) => void
  remove: (entry: Recent) => void
}
const calendar = new Intl.DateTimeFormat('zh-CN', {
  month: 'numeric',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
export function Archive({
  recent,
  saved,
  resume,
  remove,
  close,
  backLabel = '返回新对局',
}: ArchiveControls & { close: () => void; backLabel?: string }) {
  const [deleting, ask] = useState<Recent | null>(null)
  const [review, watch] = useState<Recent | null>(null)
  if (review?.match.s.winner && review.match.history)
    return <Review s={review.match.s} history={review.match.history} back={() => watch(null)} />
  return (
    <Dialog title="本机存档" wide close={close}>
      <section className="scroll-inner archive">
        <p>
          切换对局时，自动保留最近 {slots} 局未完比赛和 {slots}{' '}
          局赛后复盘。当前对局单独保存，未掷骰的新局不占名额。
        </p>
        {!saved && (
          <div role="alert" className="archive-alert">
            <CloudOff size={18} />
            浏览器未能保存最新进度。关闭页面后可能丢失。
          </div>
        )}
        {!recent.length && (
          <div className="archive-empty">
            <History size={44} />
            <b>还没有其他对局</b>
            <span>开始玩后，切换城市或开新局，在这里接着上次的进度。</span>
          </div>
        )}
        {[false, true].map((ended) => {
          const rows = recent.filter((e) => !!e.match.s.winner === ended)
          if (!rows.length) return null
          return (
            <div key={Number(ended)} className="archive-group">
              <h3>
                {ended ? <Film size={16} /> : <ArchiveRestore size={16} />}
                {ended ? '已结束' : '未完成'}
                <small>
                  {rows.length} / {slots}
                </small>
              </h3>
              {rows.map((entry, index) => {
                const {
                  match: { s, humans, history },
                } = entry
                const result = score(s)
                const title = s.map.title + ' · ' + modes[s.map.mode ?? 'full'].name
                return (
                  <article key={entry.at + '-' + index} className={'record-slot ' + (s.winner || 'active')}>
                    <div className="slot-info">
                      <div>
                        <strong>{title}</strong>
                        <small>
                          {s.settings.runners} 对 {s.settings.hunters}
                        </small>
                      </div>
                      <div>
                        <span>第 {s.round} 轮</span>
                        <span>
                          {result.escaped}/{result.total} 人撤离
                        </span>
                        <b>
                          {ended
                            ? result.grade
                            : humans.length === 0
                              ? '观战'
                              : humans.length > 1
                                ? '同屏轮流'
                                : '单人'}
                        </b>
                      </div>
                    </div>
                    <div className="slot-actions">
                      {deleting === entry ? (
                        <>
                          <span>移除此局？</span>
                          <button onClick={() => ask(null)}>取消</button>
                          <button
                            className="remove-yes"
                            onClick={() => {
                              remove(entry)
                              ask(null)
                            }}
                          >
                            确认移除
                          </button>
                        </>
                      ) : (
                        <>
                          <time dateTime={new Date(entry.at).toISOString()}>{calendar.format(entry.at)}</time>
                          <button
                            className="remove-slot"
                            aria-label={'移除' + title + '存档'}
                            onClick={() => ask(entry)}
                          >
                            <Trash2 size={14} />
                          </button>
                          {ended ? (
                            <button
                              className="revisit"
                              disabled={!history?.steps.length}
                              onClick={() => watch(entry)}
                            >
                              <Film size={15} />
                              {history?.steps.length ? '复盘' : '无轨迹'}
                            </button>
                          ) : (
                            <button className="resume-game" onClick={() => resume(entry)}>
                              继续
                              <ArrowRight size={15} />
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )
        })}
      </section>
      <div className="dialog-foot">
        <button className="link-btn" onClick={close}>
          <ArrowLeft size={15} />
          {backLabel}
        </button>
      </div>
    </Dialog>
  )
}
