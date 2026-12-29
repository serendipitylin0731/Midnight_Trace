import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { Plugin } from 'vite'

// The preview serves only the linked captures. Keep documentation outside
// the playable bundle and do not let the SPA fallback return HTML as an image.
export function previewGallery(): Plugin {
  return {
    name: 'preview-gallery',
    async configurePreviewServer(server) {
      const root = resolve(server.config.root, 'docs')
      const index = await readFile(resolve(root, 'gallery.html'), 'utf8')
      const allowed = new Set(Array.from(index.matchAll(/src="([a-z0-9-]+\.(?:jpg|png))"/g), (m) => m[1]))
      server.middlewares.use('/docs/', async (req, res, next) => {
        const file = req.url?.split('?')[0].slice(1)
        if (!file || !['GET', 'HEAD'].includes(req.method ?? '')) return next()
        const html = file === 'gallery.html'
        if (!html && !allowed.has(file)) return next()
        try {
          const body = await readFile(resolve(root, file))
          const imageType = file.endsWith('.png') ? 'image/png' : 'image/jpeg'
          res.setHeader('Content-Type', html ? 'text/html; charset=utf-8' : imageType)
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
