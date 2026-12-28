import type { BoardMap, Mode, Settings } from '../game/types'

type Special = Exclude<Mode, 'full'>
type Profile = [
  runnerDie: number,
  hunterDie: number,
  hunters: number,
  gates: number,
  radius: number,
  minimumHops: number,
  maximumHops: number,
  openingBuffer: number,
]

// Values are public and fixed before any seats are dealt. Costs and probes
// never depend on a player's identity, level or whether their team is ahead.
const profiles: Record<string, Record<Special, Profile>> = {
  shanghai: {
    express: [3, 3, 5, 12, 2, 7, 12, 4],
    night: [3, 3, 5, 12, 2, 8, 11, 4],
    relay: [3, 3, 5, 12, 2, 8, 12, 4],
    orbit: [3, 3, 4, 14, 2, 8, 13, 4],
  },
  guangzhou: {
    express: [3, 3, 4, 8, 4, 8, 13, 4],
    night: [3, 3, 4, 10, 3, 8, 11, 4],
    relay: [3, 3, 4, 11, 3, 8, 12, 4],
    orbit: [4, 3, 4, 8, 3, 6, 10, 4],
  },
  beijing: {
    express: [3, 3, 4, 10, 3, 7, 10, 4],
    night: [3, 3, 4, 10, 3, 8, 12, 4],
    relay: [3, 3, 4, 12, 3, 7, 11, 4],
    orbit: [4, 3, 4, 11, 3, 8, 12, 4],
  },
  shenzhen: {
    express: [3, 3, 5, 12, 2, 7, 18, 5],
    night: [3, 3, 5, 12, 2, 9, 18, 5],
    relay: [3, 3, 5, 14, 2, 7, 18, 5],
    orbit: [3, 3, 5, 14, 1, 7, 17, 5],
  },
  chengdu: {
    express: [3, 3, 4, 9, 2, 6, 9, 4],
    night: [3, 3, 4, 10, 2, 8, 12, 4],
    relay: [4, 3, 5, 10, 3, 7, 10, 4],
    orbit: [4, 3, 5, 10, 2, 7, 11, 4],
  },
  chongqing: {
    express: [4, 3, 4, 10, 2, 8, 12, 4],
    night: [4, 3, 4, 11, 1, 9, 13, 4],
    relay: [5, 4, 4, 11, 2, 8, 12, 4],
    orbit: [4, 3, 4, 13, 2, 9, 14, 4],
  },
  hangzhou: {
    express: [3, 3, 5, 11, 2, 7, 11, 4],
    night: [3, 3, 5, 13, 2, 8, 13, 4],
    relay: [3, 3, 4, 10, 2, 8, 13, 4],
    orbit: [3, 3, 4, 12, 1, 10, 14, 5],
  },
  wuhan: {
    express: [3, 3, 4, 8, 2, 7, 10, 4],
    night: [3, 3, 4, 9, 2, 7, 12, 4],
    relay: [3, 3, 4, 11, 2, 7, 11, 4],
    orbit: [4, 4, 4, 11, 2, 7, 11, 4],
  },
  nanjing: {
    express: [3, 3, 4, 15, 1, 7, 10, 4],
    night: [3, 3, 4, 16, 1, 7, 11, 4],
    relay: [3, 3, 4, 14, 1, 7, 11, 4],
    orbit: [4, 4, 4, 15, 1, 7, 11, 4],
  },
  xian: {
    express: [3, 3, 5, 11, 2, 8, 12, 4],
    night: [3, 3, 5, 12, 1, 8, 14, 4],
    relay: [4, 4, 5, 12, 1, 8, 12, 4],
    orbit: [4, 3, 4, 11, 2, 8, 12, 4],
  },
  changsha: {
    express: [3, 3, 5, 10, 4, 6, 11, 5],
    night: [4, 4, 5, 9, 4, 7, 11, 5],
    relay: [3, 3, 5, 10, 4, 7, 11, 5],
    orbit: [3, 3, 4, 10, 2, 6, 12, 5],
  },
  zhengzhou: {
    express: [3, 4, 5, 14, 1, 7, 12, 4],
    night: [3, 4, 5, 14, 1, 7, 14, 4],
    relay: [3, 4, 5, 14, 1, 7, 12, 4],
    orbit: [4, 4, 5, 10, 2, 6, 11, 4],
  },
  suzhou: {
    express: [3, 3, 4, 12, 2, 7, 13, 4],
    night: [3, 3, 4, 12, 1, 9, 11, 4],
    relay: [3, 3, 4, 12, 2, 8, 11, 4],
    orbit: [4, 3, 4, 11, 2, 8, 11, 4],
  },
  tianjin: {
    express: [3, 3, 5, 11, 3, 6, 12, 4],
    night: [3, 3, 5, 13, 3, 6, 11, 4],
    relay: [3, 3, 5, 13, 3, 6, 11, 4],
    orbit: [4, 3, 5, 9, 3, 6, 11, 5],
  },
  qingdao: {
    express: [6, 3, 4, 8, 3, 8, 12, 4],
    night: [6, 3, 4, 8, 2, 8, 12, 4],
    relay: [6, 3, 4, 9, 3, 7, 13, 4],
    orbit: [4, 3, 4, 9, 1, 11, 17, 5],
  },
  ningbo: {
    express: [3, 3, 4, 11, 3, 6, 10, 4],
    night: [3, 3, 4, 11, 2, 6, 10, 4],
    relay: [4, 4, 4, 11, 4, 6, 11, 4],
    orbit: [4, 3, 4, 10, 4, 7, 10, 5],
  },
}

// Only the suggested lineup changes. All skills and characters remain
// selectable; reserve roles remain available if the player adds seats.
const suggestions: Record<string, Pick<Settings, 'runnerRoles' | 'hunterRoles' | 'abilities'>> = {
  'chongqing-express': {
    runnerRoles: ['bridge', 'lamp', 'swallow'],
    abilities: { runner3: 'care', runner1: 'chart', hunter4: 'pace' },
  },
  'wuhan-express': { abilities: { runner2: 'pace' } },
  'wuhan-night': { abilities: { runner2: 'pace' } },
  'xian-express': { abilities: { runner1: 'assist', runner3: 'pace', hunter1: 'wall' } },
  'xian-relay': { abilities: { runner1: 'assist', runner2: 'assist', runner3: 'pace' } },
  'xian-orbit': { abilities: { runner2: 'pace' } },
  'changsha-express': {
    runnerRoles: ['comet', 'bandage', 'rime'],
    abilities: { runner2: 'assist' },
  },
  'changsha-night': { abilities: { runner2: 'luck' } },
  'zhengzhou-express': { abilities: { runner2: 'pace', runner3: 'pace' } },
  'zhengzhou-orbit': { abilities: { runner1: 'pace', runner2: 'pace', runner3: 'pace' } },
  'qingdao-express': {
    runnerRoles: ['pilot', 'lark', 'tide'],
    abilities: { runner1: 'assist', runner2: 'luck', hunter1: 'pace' },
  },
  'qingdao-night': { abilities: { runner2: 'luck', runner3: 'pace' } },
  'qingdao-relay': { abilities: { runner2: 'luck', runner3: 'pace' } },
  'qingdao-orbit': { abilities: { runner2: 'luck', runner3: 'pace' } },
  'ningbo-orbit': { runnerRoles: ['amber', 'kite', 'bandage'] },
}
export function tuneScenario(map: BoardMap, city: string, mode: Special) {
  const settings = { ...map.settings }
  const selected = profiles[city]?.[mode]
  if (!selected) return { settings, deployment: map.deployment }
  const [runnerDie, hunterDie, hunters, gates, radius, min, max, buffer] = selected
  Object.assign(settings, {
    runnerDie: Math.max(runnerDie, Object.keys(map.stations).length >= 300 ? 4 : 3),
    hunterDie,
    hunters,
    gates,
    radius,
  })
  const suggested = suggestions[city + '-' + mode]
  if (suggested) {
    if (suggested.abilities) settings.abilities = { ...suggested.abilities }
    for (const key of ['runnerRoles', 'hunterRoles'] as const) {
      const first = suggested[key]
      if (first) settings[key] = [...new Set([...first, ...(settings[key] ?? [])])]
    }
  }
  return { settings, deployment: { min, max, buffer } }
}
