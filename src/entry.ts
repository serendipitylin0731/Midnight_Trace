import { openLandscape } from './ui/phone'
import { syncGameClock } from './ui/gameClock'
import { loadPage } from './ui/transit'
import './ui/fonts.css'
import './ui/landscape.css'

const root = document.getElementById('root')!
if (openLandscape(root)) {
  document.getElementById('route-loading')?.remove()
} else {
  // Only the actual game viewport draws a card. Wait for the first image
  // before letting renderer and map downloads compete with it.
  let mount: typeof import('./main').mount
  loadPage(
    'boot',
    () => mount(root),
    undefined,
    async () => {
      try {
        const [game] = await Promise.all([import('./main'), syncGameClock()])
        mount = game.mount
      } catch {
        // A player might load an outdated web entry while a build is being replaced.
        mount = (target) => {
          const retry = document.createElement('button')
          retry.className = 'loading-retry'
          retry.textContent = '游戏资源加载失败，点击重试'
          retry.onclick = () => location.reload()
          target.replaceChildren(retry)
        }
      }
    },
  )
}
