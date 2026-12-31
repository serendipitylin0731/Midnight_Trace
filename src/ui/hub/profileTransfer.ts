import { emptyPassport } from '../passport'
import { checkedProfile, creditMultiplier, mapCredits, refundRetiredSkies } from './profileStore'
import { profileVersion, type Profile } from './progress'

const format = 'midnight-trace-career-v' + profileVersion
export const maxBackupBytes = 128 * 1024

// A transfer contains only the public summary and the local collection.
// Do not export current sessions, route history, seeds of pending games or settings.
export function backupData(source: Profile, at: number) {
  const profile = checkedProfile(source, emptyPassport(), at)
  return JSON.stringify({ format, at, profile })
}

// Field order changed between exports. Compare the complete JSON structure,
// including extra fields, without depending on an object's insertion order.
function canonical(data: unknown) {
  return JSON.stringify(data, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(
          Object.keys(value)
            .sort()
            .map((k) => [k, value[k]]),
        )
      : value,
  )
}

export function parseBackup(text: string) {
  if (!text || text.length > maxBackupBytes) return null
  try {
    const data = JSON.parse(text)
    const version = data?.profile?.version
    const prior = data?.format === 'metro-chase-career-v1' && version === 1
    const previous = (version === 3 || version === 4) && data.format === 'midnight-trace-career-v' + version
    if (
      (!prior && !previous && (data?.format !== format || version !== profileVersion)) ||
      !Number.isSafeInteger(data.at) ||
      data.at < 0 ||
      data.at > 8640000000000000
    )
      return null
    const profile = checkedProfile(data.profile, emptyPassport(), data.at)
    // Require a complete export. Partial local recovery is useful on startup
    // but a file missing fields should never silently replace a working career.
    const { heroes, story, ...shared } = profile
    // Validate older exports in their original units while returning the migrated profile.
    const expected = prior
      ? { ...shared, version: 1 }
      : previous
        ? { ...mapCredits(profile, (n) => n / creditMultiplier(version)), version }
        : profile
    const oldWardrobe =
      data.profile.items && !('skins' in data.profile.items) && !('showcase' in data.profile.items)
    const { skins, showcase, ...oldItems } = expected.items
    const comparable = oldWardrobe ? { ...expected, items: oldItems } : expected
    const original = data.profile.version === 4 ? refundRetiredSkies(data.profile) : data.profile
    // Older exports stored a daily material counter in place of stamina.
    if (!Object.hasOwn(original, 'staminaFullAt')) {
      original.staminaFullAt = 0
      if (
        Number.isInteger(original.day?.replayDrops) &&
        original.day.replayDrops >= 0 &&
        original.day.replayDrops <= 8
      )
        delete original.day.replayDrops
    }
    if (!prior && original.story?.flags && !Object.hasOwn(original.story, 'claimed'))
      original.story.claimed = story.claimed
    // Pre-trade exports have no voucher balance.
    if (!prior && original.heroes && !Object.hasOwn(original.heroes, 'vouchers')) original.heroes.vouchers = 0
    if (
      !prior &&
      original.story &&
      !Object.hasOwn(original.story, 'course') &&
      Number.isInteger(original.story.lesson) &&
      original.story.lesson >= 0 &&
      original.story.lesson <= 4
    ) {
      original.story.course = 2
      original.story.lesson *= 2
    }
    if (canonical(comparable) !== canonical(original)) return null
    return { at: Number(data.at), profile }
  } catch {
    return null
  }
}
