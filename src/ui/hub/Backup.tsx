import { ownedCount } from './heroes'
import { passed, tutorialParts } from './campaign'
import { useRef, useState } from 'react'
import { Download, Upload, CircleAlert } from 'lucide-react'
import { Dialog } from '../shared'
import type { HubState } from './Kit'
import { levelOf, type Profile } from './progress'
import { backupData, maxBackupBytes, parseBackup } from './profileTransfer'

function Snapshot({ profile: p, caption }: { profile: Profile; caption: string }) {
  return (
    <div className="backup-card">
      <small>{caption}</small>
      <b>
        {p.name}　Lv.{levelOf(p.xp).level}
      </b>
      <span>
        {p.record.played} 局　·　{p.items.owned.length} 件藏品　·　{p.items.passes} 张寻访券　·　
        {p.items.pieces} 星屑
      </span>
      <span>
        {ownedCount(p.heroes)} 名特员　·　{p.heroes.tickets} 张招募券　·　
        {p.story.lesson === tutorialParts
          ? '主线已过 ' + passed(p.story) + ' 关'
          : '教学 ' + p.story.lesson + ' / ' + tutorialParts}
      </span>
    </div>
  )
}

export function Backup({
  profile: p,
  apply,
  note,
  close,
}: Pick<HubState, 'profile' | 'apply' | 'note'> & { close: () => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [incoming, select] = useState<ReturnType<typeof parseBackup>>(null)
  const [error, report] = useState('')
  function download() {
    const now = Date.now()
    const payload = backupData(apply({ type: 'refresh' }).next, now)
    const uri = URL.createObjectURL(new Blob([payload], { type: 'application/json' }))
    const a = document.createElement('a')
    a.href = uri
    a.download = '地铁追逃-生涯-' + now + '.json'
    a.click()
    window.setTimeout(() => URL.revokeObjectURL(uri), 5000)
  }
  async function preview(source: File) {
    let next = null
    try {
      if (source.size <= maxBackupBytes) next = parseBackup(await source.text())
    } catch {
      /* Report a read failure below. */
    }
    select(next)
    report(next ? '' : '无法读取这份备份。请选择本游戏导出的完整生涯文件。')
  }
  function restore() {
    if (!incoming) return
    apply({ type: 'restore', profile: incoming.profile })
    close()
    note('已恢复生涯　' + incoming.profile.name)
  }
  return (
    <Dialog title="生涯备份" close={close}>
      <section className="scroll-inner backup">
        <p>网页和离线版各自存档。换设备或切换版本时，先导出文件，再到另一端导入。</p>
        <Snapshot profile={p} caption="当前生涯" />
        <div className="backup-actions">
          <button className="metal-btn" onClick={download}>
            <Download size={16} />
            导出备份
          </button>
          <button className="metal-btn" onClick={() => file.current?.click()}>
            <Upload size={16} />
            选择文件
          </button>
          <input
            hidden
            type="file"
            ref={file}
            accept="application/json,.json"
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void preview(f)
            }}
          />
        </div>
        {error && <p role="alert">{error}</p>}
        {incoming && (
          <>
            <Snapshot
              profile={incoming.profile}
              caption={'备份于 ' + new Date(incoming.at).toLocaleString('zh-CN', { hour12: false })}
            />
            <p className="overwrite">
              <CircleAlert size={17} />
              恢复会覆盖当前生涯，进度不会合并。可先导出当前备份。
            </p>
            <div className="backup-actions">
              <button className="metal-btn" onClick={() => select(null)}>
                取消
              </button>
              <button className="signal-btn" onClick={restore}>
                确认覆盖
              </button>
            </div>
          </>
        )}
        <small>
          备份包含昵称、等级、护照、任务、战绩摘要、主线、特员等级、同名卡、材料、招募和外观收藏。文件只在本机读取，当前对局、录像和常用阵容保持原样。
        </small>
      </section>
    </Dialog>
  )
}
