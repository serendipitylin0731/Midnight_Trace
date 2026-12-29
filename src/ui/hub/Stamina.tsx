import { useCallback, useSyncExternalStore } from 'react'
import { Zap } from 'lucide-react'
import { staminaAt, staminaCap, staminaInterval } from './campaign'

// Only wake the view at the next point. A suspended tab always catches up
// from the absolute timestamp, including on a back-forward cache restore.
export function useStamina(fullAt: number) {
  const subscribe = useCallback(
    (notify: () => void) => {
      let timer: number | undefined
      const sync = () => {
        window.clearTimeout(timer)
        const now = Date.now()
        if (!document.hidden && fullAt > now)
          timer = window.setTimeout(sync, ((fullAt - now - 1) % staminaInterval) + 1)
        notify()
      }
      sync()
      window.addEventListener('focus', sync)
      window.addEventListener('pageshow', sync)
      document.addEventListener('visibilitychange', sync)
      return () => {
        window.clearTimeout(timer)
        window.removeEventListener('focus', sync)
        window.removeEventListener('pageshow', sync)
        document.removeEventListener('visibilitychange', sync)
      }
    },
    [fullAt],
  )
  return useSyncExternalStore(subscribe, () => staminaAt(fullAt, Date.now()))
}

export function Stamina({ current, fullAt }: { current: number; fullAt: number }) {
  const time =
    current < staminaCap
      ? new Date(fullAt - (staminaCap - current - 1) * staminaInterval).toTimeString().slice(0, 8)
      : undefined
  return (
    <div className="story-stamina" title={time ? '下一点体力恢复时间 ' + time : '体力已满'}>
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
