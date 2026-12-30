// Only fixed-position checks need a referee fixture. Compile those tests in
// memory and route the private origin inside the disposable Playwright page.
// No production import, debug query parameter, disk checkpoint or dev server.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { build } from 'vite'
import react from '@vitejs/plugin-react'

const origin = 'http://fixture.invalid/'
export const fixtureRequest = (r) => r.url().startsWith(origin)
let bundle
const inputs = new WeakMap()
async function compile() {
  const { output } = await build({
    configFile: false,
    logLevel: 'error',
    base: './',
    publicDir: false,
    plugins: [
      {
        name: 'fixed-position',
        enforce: 'pre',
        transform(source, id) {
          if (!id.endsWith('/src/main.tsx')) return
          const init = 'const [session, setSession] = useState(lobbySession)'
          const home = 'const [home, setHome] = useState(true)'
          assert.ok(source.includes(init) && source.includes(home), 'Match initialization has changed')
          const inject = `const [session, setSession] = useState(() => {
          const g=resumeSession(window.__initialScene)
          if(!g)throw new Error('Invalid scene fixture')
          return g
        })
        window.__readScene=()=>packSession(session)`
          return (
            "import {packSession,resumeSession} from './ui/session'\n" +
            source.replace(init, inject).replace(home, 'const [home, setHome] = useState(false)')
          )
        },
      },
      react(),
    ],
    build: { write: false, cssCodeSplit: false, rollupOptions: { output: { inlineDynamicImports: true } } },
  })
  return new Map(output.map((f) => ['/' + f.fileName, f.type === 'asset' ? f.source : f.code]))
}
export async function fixedScene(page, scene, profile) {
  bundle ??= compile()
  const resources = await bundle
  if (!inputs.has(page)) {
    await page.route(origin + '**', async (route) => {
      const path = new URL(route.request().url()).pathname
      if (path === '/api/time') return route.fulfill({ json: { now: Date.now() } })
      let body = resources.get(path)
      if (path === '/') {
        const { scene, profile } = inputs.get(page)
        const data = JSON.stringify(scene).replaceAll('<', '\\u003c')
        const seed = profile
          ? 'localStorage.setItem(...' +
            JSON.stringify([profile[0], JSON.stringify(profile[1])]).replaceAll('<', '\\u003c') +
            ');'
          : ''
        body = resources
          .get('/index.html')
          .replace('<head>', () => '<head><script>' + seed + 'window.__initialScene=' + data + '</script>')
      }
      if (!body && /^\/(?:loading\/)?[\w.-]+\.(webp|svg|mp3)$/.test(path))
        body = await readFile('public' + path)
      if (!body) throw Error('Missing scene resource: ' + path)
      const kind = path.split('.').at(-1)
      const contentType =
        {
          js: 'text/javascript',
          css: 'text/css',
          woff2: 'font/woff2',
          svg: 'image/svg+xml',
          webp: 'image/webp',
          mp3: 'audio/mpeg',
        }[kind] ?? 'text/html'
      await route.fulfill({ body, contentType })
    })
  }
  inputs.set(page, { scene, profile })
  await page.goto(origin)
  await page.locator('#route-loading').waitFor({ state: 'hidden' })
}
export function snapshot(surface) {
  return surface.locator('body').evaluate(() => window.__readScene())
}
