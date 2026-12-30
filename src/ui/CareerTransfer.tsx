import { ArrowLeftRight, Copy, History } from 'lucide-react'
import { useRef, useState } from 'react'
import { gameNow } from './gameClock'
import { backupData, maxBackupBytes, parseBackup } from './hub/profileTransfer'
import { levelOf, type Profile } from './hub/progress'
import type { Apply } from './hub/useProfile'
import { read, save } from './session'
import { Dialog } from './shared'

export type Career = { profile: Profile; saved: boolean; apply: Apply }
const previous = 'previous-career'

function Summary({ profile }: { profile: Profile }) {
  return (
    <div className="travel-id">
      <b>{profile.name}</b>
      <span>Lv.{levelOf(profile.xp).level}</span>
      <span>特员 {Object.keys(profile.heroes.units).length}</span>
      <span>对局 {profile.stats.games}</span>
    </div>
  )
}

// Never read the clipboard automatically. WSLg and the browser can exchange
// text without sharing a filesystem, storage origin or in-progress match.
export function CareerTransfer({ career, back }: { career: Career; back: () => void }) {
  const { profile, saved, apply } = career
  const [mode, setMode] = useState<'send' | 'receive'>('send')
  const [incoming, preview] = useState<ReturnType<typeof parseBackup>>(null)
  const [text, edit] = useState('')
  const [note, status] = useState('')
  const box = useRef<HTMLTextAreaElement>(null)
  const [outgoing, refresh] = useState(() => backupData(profile, gameNow()))
  const backup = read<string>(previous, '')
  const sending = mode === 'send'
  function change(next: typeof mode) {
    setMode(next)
    if (next === 'send') refresh(backupData(profile, gameNow()))
    preview(null)
    status('')
  }
  async function copy() {
    box.current?.select()
    try {
      await navigator.clipboard.writeText(outgoing)
    } catch {
      if (!document.execCommand('copy')) return status('已选中生涯码，按 Ctrl+C 复制。')
    }
    status('已复制，请到另一端的「接收生涯」粘贴。')
  }
  function check(code: string) {
    const result = parseBackup(code.trim())
    preview(result)
    status(result ? '' : '无法识别，请重新复制完整的生涯码。')
  }
  function confirm() {
    if (!incoming) return
    if (!save(previous, backupData(profile, gameNow()))) {
      status('无法保留原进度，已取消此次迁移。')
      return
    }
    const { next } = apply({ type: 'restore', profile: incoming.profile })
    preview(null)
    edit('')
    refresh(backupData(next, gameNow()))
    status('已接收生涯。若选错进度，可恢复上一次迁移前的生涯。')
  }
  return (
    <Dialog title="迁移生涯" close={back}>
      <section className="scroll-inner transfer">
        <div className="light-picker">
          <button aria-pressed={sending} onClick={() => change('send')}>
            发送生涯
          </button>
          <button aria-pressed={!sending} onClick={() => change('receive')}>
            接收生涯
          </button>
        </div>
        <Summary profile={profile} />
        {incoming ? (
          <>
            <p>确认后，下方生涯将替换当前进度。两份生涯不会合并。</p>
            <Summary profile={incoming.profile} />
          </>
        ) : (
          <>
            <p>
              {sending
                ? '将特员、物资、主线和战绩复制到另一端。迁移后两端分别记录进度。请妥善保管生涯码。'
                : '在原来的游戏设置中复制生涯码，在这里粘贴并核对。'}
            </p>
            <textarea
              ref={box}
              aria-label="生涯码"
              rows={3}
              spellCheck={false}
              readOnly={sending}
              maxLength={maxBackupBytes}
              value={sending ? outgoing : text}
              onFocus={(e) => {
                if (sending) e.currentTarget.select()
              }}
              onChange={(e) => {
                edit(e.target.value)
                status('')
              }}
              placeholder="粘贴生涯码"
            />
            {!sending && !!backup && (
              <button className="link-btn" onClick={() => check(backup)}>
                <History size={14} /> 恢复迁移前的生涯
              </button>
            )}
          </>
        )}
        <div role="status">{saved ? note : '存储空间不足，请先复制生涯码以免进度丢失。'}</div>
      </section>
      <div className="dialog-foot">
        <button className="secondary" onClick={incoming ? () => change('receive') : back}>
          {incoming ? '取消' : '返回设置'}
        </button>
        {sending ? (
          <button className="primary" onClick={copy}>
            <Copy size={16} /> 复制生涯码
          </button>
        ) : incoming ? (
          <button className="primary" disabled={!saved} onClick={confirm}>
            <ArrowLeftRight size={16} /> 确认替换
          </button>
        ) : (
          <button className="primary" disabled={!text.trim()} onClick={() => check(text)}>
            核对生涯
          </button>
        )}
      </div>
    </Dialog>
  )
}
