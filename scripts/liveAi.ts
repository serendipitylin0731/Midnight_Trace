import type { IncomingMessage } from 'node:http'
import { loadEnv, type Plugin, type PreviewServer, type ViteDevServer } from 'vite'

import { maxBytes, seatService } from './seatService'
export { model, liveRules, readDecision } from './seatService'

function localRequest(req: IncomingMessage) {
  const host = req.headers.host ?? ''
  const protocol = 'encrypted' in req.socket && req.socket.encrypted ? 'https' : 'http'
  return (
    ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') &&
    /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/.test(host) &&
    ((req.method === 'GET' && !req.headers.origin) || req.headers.origin === protocol + '://' + host)
  )
}

async function readBody(req: IncomingMessage) {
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
  return Buffer.concat(chunks).toString('utf8')
}

function attach(server: ViteDevServer | PreviewServer) {
  const env = loadEnv(server.config.mode, server.config.root, 'DEEPSEEK_')
  const token = env.DEEPSEEK_API?.trim() || env.DEEPSEEK_API_KEY?.trim()
  const serverAI = seatService(token)
  server.httpServer?.once('close', () => void serverAI.close())

  server.middlewares.use(async (req, res, next) => {
    if (req.url?.split('?', 1)[0] !== '/api/seat') return next()
    function send(status: number, body: object = {}) {
      if (res.destroyed) return
      res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' })
      res.end(JSON.stringify(body))
    }
    if (!localRequest(req)) return send(403)
    const disconnect = new AbortController()
    res.once('close', () => disconnect.abort())
    const { status, body } = await serverAI.handle(
      req.method,
      req.headers['content-type'],
      Number(req.headers['content-length']),
      () => readBody(req),
      disconnect.signal,
    )
    send(status, body)
  })
}

export function liveAi(): Plugin {
  return { name: 'live-seat', configureServer: attach, configurePreviewServer: attach }
}
