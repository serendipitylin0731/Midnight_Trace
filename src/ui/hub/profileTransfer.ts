import { emptyPassport } from '../passport'
import { checkedProfile } from './profileStore'
import type { Profile } from './progress'

const format = 'metro-chase-career-v1'
export const maxBackupBytes = 128 * 1024

// A transfer contains only the public summary and the local collection.
// Do not export current sessions, route history, seeds of pending games or settings.
export function backupData(source: Profile, at: number) {
  const profile = checkedProfile(source, emptyPassport(), at)
  return JSON.stringify({ format, at, profile })
}

export function parseBackup(text: string) {
  if (!text || text.length > maxBackupBytes) return null
  try {
    const data = JSON.parse(text)
    if (
      data?.format !== format ||
      !Number.isSafeInteger(data.at) ||
      data.at < 0 ||
      data.at > 8640000000000000 ||
      data.profile?.version !== 1
    )
      return null
    const profile = checkedProfile(data.profile, emptyPassport(), data.at)
    // Require a complete export. Partial local recovery is useful on startup
    // but a file missing fields should never silently replace a working career.
    if (JSON.stringify(profile) !== JSON.stringify(data.profile)) return null
    return { at: Number(data.at), profile }
  } catch {
    return null
  }
}
