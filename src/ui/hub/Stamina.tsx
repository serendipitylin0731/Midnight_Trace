import { useCallback, useSyncExternalStore } from 'react'
import { Zap } from 'lucide-react'
import { gameNow, onClockSync } from '../gameClock'
import { beijingTime } from './calendar'
import { staminaAt, staminaCap, staminaInterval } from './campaign'

// Only wake the view at the next point. A suspended tab always catches up
// from the absolute timestamp, including on a back-forward cache restore.
export function useStamina(fullAt: number) {
  const subscribe = useCallback(
    (notify: () => void) => {
      let timer: number | undefined
      const sync = () => {
        window.clearTimeout(timer)
        const now = gameNow()
        if (!document.hidden && fullAt > now)
          timer = window.setTimeout(sync, ((fullAt - now - 1) % staminaInterval) + 1)
        notify()
      }
      sync()
      const unsubscribe = onClockSync(sync)
      window.addEventListener('focus', sync)
      window.addEventListener('pageshow', sync)
      document.addEventListener('visibilitychange', sync)
      return () => {
        unsubscribe()
        window.clearTimeout(timer)
        window.removeEventListener('focus', sync)
        window.removeEventListener('pageshow', sync)
        document.removeEventListener('visibilitychange', sync)
      }
    },
    [fullAt],
  )
  return useSyncExternalStore(subscribe, () => staminaAt(fullAt, gameNow()))
}

export function Stamina({ current, fullAt }: { current: number; fullAt: number }) {
  const time =
    current < staminaCap
      ? beijingTime(fullAt - (staminaCap - current - 1) * staminaInterval, true)
      : undefined
  return (
    <div className="story-stamina" title={time ? '下一点体力恢复于北京时间 ' + time : '体力已满'}>
      <Zap size={15} fill="currentColor" />
      体力 {current}/{staminaCap}
      <small>{time ? time + ' +1' : '已满'}</small>
    </div>
  )
}

export function HallStamina({ fullAt }: { fullAt: number }) {
  const current = useStamina(fullAt)
  return (
    <span className="hall-stamina" aria-label={`体力 ${current} / ${staminaCap}`}>
      <Zap fill="currentColor" />
      {current}/{staminaCap}
    </span>
  )
}
