// Delays between computer decisions. The simulated game engine has no wall clock.
export const turnDelay = (watch: boolean, speed: number) => (watch ? 1120 : 780) / speed

export interface Pace {
  rounds: number
  actions: number
  hunterActions: number
  runners: number
  hunters: number
}

// Count actual actions, including staying put. A runner can leave before the
// first move of a round. Every hunter takes one probe per action.
export function projectedSeconds(p: Pace, players: string[], seconds = 30, speed = 1) {
  const runners = players.filter((id) => id.startsWith('runner')).length
  const hunters = players.length - runners
  const human =
    ((p.actions - p.hunterActions) * runners) / p.runners + (p.hunterActions * hunters) / p.hunters
  return human * seconds + (Math.max(0, p.actions - human) * turnDelay(!players.length, speed)) / 1000
}
