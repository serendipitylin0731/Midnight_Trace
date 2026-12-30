import type { Connect, Plugin } from 'vite'

// Send an absolute instant. Both the development site and the built preview
// use this endpoint regardless of the host's configured time zone.
const time: Connect.NextHandleFunction = (req, res, next) => {
  if (req.method !== 'GET' || req.url?.split('?')[0] !== '/api/time') return next()
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify({ now: Date.now() }))
}

export function gameTime(): Plugin {
  return {
    name: 'game-time',
    configureServer(server) {
      server.middlewares.use(time)
    },
    configurePreviewServer(server) {
      server.middlewares.use(time)
    },
  }
}
