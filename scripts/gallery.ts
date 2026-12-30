import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// Serve only gallery captures and the bundled study reports.
// Keep all documentation outside the playable bundle.
export function previewGallery(): Plugin {
  return {
    name: 'preview-gallery',
    async configurePreviewServer(server) {
      const root = resolve(server.config.root, 'docs')
      const index = await readFile(resolve(root, 'gallery.html'), 'utf8')
      const allowed = new Set(Array.from(index.matchAll(/src="([a-z0-9-]+\.(?:jpg|png|mp4))"/g), (m) => m[1]))
      server.middlewares.use('/docs/', async (req, res, next) => {
        const file = req.url?.split('?')[0].slice(1)
        if (!file || !['GET', 'HEAD'].includes(req.method ?? '')) return next()
        const html = file === 'gallery.html' || file === 'vision-study.html' || file === 'patrol-study.html'
        const csv = file === 'vision-study.csv' || file === 'patrol-study.csv'
        if (!html && !csv && !allowed.has(file)) return next()
        try {
          let body = await readFile(resolve(root, file))
          const video = file.endsWith('.mp4')
          if (video) {
            res.setHeader('Accept-Ranges', 'bytes')
            // Mobile browsers probe the first bytes before playing or seeking.
            const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.range ?? '')
            if (range) {
              const first = Number(range[1])
              const last = Math.min(Number(range[2] || Infinity), body.length - 1)
              if (first > last) {
                res.statusCode = 416
                res.setHeader('Content-Range', 'bytes */' + body.length)
                return res.end()
              }
              res.statusCode = 206
              res.setHeader('Content-Range', `bytes ${first}-${last}/${body.length}`)
              body = body.subarray(first, last + 1)
            }
          }
          const imageType = file.endsWith('.png') ? 'image/png' : 'image/jpeg'
          const mediaType = video ? 'video/mp4' : imageType
          const format = html ? 'text/html; charset=utf-8' : csv ? 'text/csv; charset=utf-8' : mediaType
          res.setHeader('Content-Type', format)
          res.setHeader('Cache-Control', 'no-cache')
          res.setHeader('Content-Length', String(body.length))
          res.end(req.method === 'HEAD' ? undefined : body)
        } catch {
          res.statusCode = 404
          res.end()
        }
      })
    },
  }
}
