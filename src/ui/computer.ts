import { useEffect, useState } from 'react'
import { deepSeekTurn, IllegalDecision, type Ask } from '../game/deepseek'
import type { GameState } from '../game/types'
import type { SeatMemory } from '../game/strategy/memory'
import { read, save } from './session'

export type Computer = ReturnType<typeof useComputer>
const endpoint = '/api/seat'

// An offline file and a static host have no local API. The readiness
// check never submits a game or asks the provider for a completion.
export function useComputer() {
  const [available, setAvailable] = useState<boolean | null>(null)
  const [enabled, enable] = useState(() => read<boolean>('deepseek', true) !== false)
  useEffect(() => {
    if (
      (!window.nightline && !['127.0.0.1', 'localhost', '[::1]'].includes(location.hostname)) ||
      new URLSearchParams(location.search).get('ai') === 'local'
    ) {
      setAvailable(false)
      return
    }
    const controller = new AbortController()
    fetch(endpoint, {
      cache: 'no-store',
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(3500)]),
    })
      .then(async (res) => res.ok && (await res.json()).ready === true)
      .catch(() => false)
      .then((ready) => {
        if (!controller.signal.aborted) setAvailable(ready)
      })
    return () => controller.abort()
  }, [])
  return {
    available,
    remote: enabled && available === true,
    change(value: boolean) {
      enable(value)
      save('deepseek', value)
    },
  }
}

class RequestError extends Error {}
const failures: Record<number, string> = {
  401: '授权失败',
  402: '额度不足',
  429: '请求过多',
  502: '响应异常',
  503: '服务未配置',
  504: '响应超时',
}
export function failureText(error: unknown) {
  return error instanceof IllegalDecision || error instanceof RequestError ? error.message : '连接失败'
}

export function requestDecision(signal: AbortSignal): Ask {
  return async (prompt) => {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.any([signal, AbortSignal.timeout(18000)]),
      body: JSON.stringify({ prompt }),
    })
    if (!response.ok) throw new RequestError(failures[response.status] ?? '请求失败')
    return response.json()
  }
}

// A pause or modal detaches the UI from the pending decision. Only a
// different turn, a closed match or a provider change discards the task.
export function remoteJob(s: GameState, memory?: SeatMemory) {
  const controller = new AbortController()
  return {
    run: deepSeekTurn(s, requestDecision(controller.signal), undefined, memory),
    cancel: () => controller.abort(),
  }
}
