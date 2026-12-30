import type { IncomingMessage } from 'node:http'
import { EnvHttpProxyAgent, fetch } from 'undici'
import { loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'

export const model = 'deepseek-flash'
const maxBytes = 48 * 1024
export const liveRules =
  '你是《零时暗线》的一名玩家。只为当前席位选择行动，按提示返回严格 JSON，无解释。每轮夜渡盟先行动，巡轨署随后行动。过半撤离胜，恰半平。每人须完成自己的联络、验票要求，停在开放出口。每口限用一次。巡轨署路过即抓，站位可堵路。出发站和过往巡检都是历史记录。信号含假人，无法显示隐身。联络进度相互保密。路线和分工是推测，行动编号与优劣无关。'

function localRequest(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  const protocol = 'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'
  return (
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host) &&
    ((req.method === 'GET' && !req.headers.origin) || req.headers.origin === protocol + '://' + host)
  )
}

async function readPrompt(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length
    if (bytes > maxBytes) {
      req.resume()
      return null
    }
    chunks.push(chunk)
  }
  const data = JSON.parse(Buffer.concat(chunks).toString('utf8'))
  const prompt = data?.prompt
  if (
    typeof prompt !== 'string' ||
    Object.keys(data).length !== 1 ||
    !prompt.startsWith('零时暗线 · ') ||
    !/json/i.test(prompt.slice(-512))
  )
    return ''
  return prompt
}

// Do not pass through model text, metadata, or provider error messages.
export function readDecision(content: unknown) {
  if (typeof content !== 'string') return
  const data = JSON.parse(content)
  if (!data || typeof data !== 'object' || Array.isArray(data)) return
  const result: Record<string, number | boolean | number[]> = {}
  for (const key of ['start', 'move', 'scan', 'choice', 'pick'])
    if (Number.isSafeInteger(data[key])) result[key] = data[key]
  if (typeof data.skill === 'boolean') result.skill = data.skill
  if (Array.isArray(data.cards) && data.cards.every(Number.isSafeInteger)) result.cards = data.cards
  if (Object.keys(result).length) return result
}

function attach(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.root, 'DEEPSEEK_')
  const token = env.DEEPSEEK_API?.trim() || env.DEEPSEEK_API_KEY?.trim()
  const dispatcher = token ? new EnvHttpProxyAgent() : undefined
  server.httpServer?.once('close', () => void dispatcher?.close())
  const recent: number[] = []
  let pending = 0

  server.middlewares.use(async (req, res, next) => {
    if (req.url?.split('?', 1)[0] !== '/api/seat') return next()
    function send(status: number, body: object = {}) {
      if (res.destroyed) return
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (!localRequest(req)) return send(403)
    if (req.method === 'GET') return send(200, { ready: !!token, model })
    if (req.method !== 'POST') return send(405)
    if (!token) return send(503)
    if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json')
      return send(415)
    if (Number(req.headers['content-length']) > maxBytes) return send(413)
    const prompt = await readPrompt(req).catch(() => '')
    if (prompt === null) return send(413)
    if (!prompt || res.destroyed) return send(400)
    const now = Date.now()
    while (recent.length && recent[0] <= now - 60000) recent.shift()
    if (pending >= 2 || recent.length >= 90) return send(429)
    recent.push(now)
    pending++
    const disconnect = new AbortController()
    res.once('close', () => disconnect.abort())
    const timeout = AbortSignal.timeout(15000)
    try {
      const response = await fetch('https://api.deepseek.com/chat/completions', {
        method: 'POST',
        dispatcher,
        redirect: 'error',
        signal: AbortSignal.any([disconnect.signal, timeout]),
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          thinking: { type: 'disabled' },
          response_format: { type: 'json_object' },
          max_tokens: 120,
          messages: [
            { role: 'system', content: liveRules },
            { role: 'user', content: prompt },
          ],
        }),
      })
      if (!response.ok) {
        await response.body?.cancel()
        return send([401, 402, 429, 504].includes(response.status) ? response.status : 502)
      }
      const body = (await response.json()) as { choices?: { message?: { content?: unknown } }[] }
      const result = readDecision(body.choices?.[0]?.message?.content)
      if (!result) return send(502)
      send(200, result)
    } catch {
      send(timeout.aborted ? 504 : 502)
    } finally {
      pending--
    }
  })
}

export function liveAi(): Plugin {
  return { name: 'live-seat', configureServer: attach, configurePreviewServer: attach }
}
