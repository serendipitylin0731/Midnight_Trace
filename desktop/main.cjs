'use strict'

const { app, BrowserWindow, Menu, ipcMain, protocol, session, screen, dialog, net } = require('electron')
const { readFileSync } = require('node:fs')
const { dirname, join } = require('node:path')
const { pathToFileURL } = require('node:url')
const { parseEnv } = require('node:util')
const { seatService } = require('../scripts/seatService.ts')

const scheme = 'nightline'
const home = 'nightline://game/'
const title = '零时暗线'
const site = join(__dirname, 'game')
const windows = process.platform === 'win32'
const checking = windows && process.argv.includes('--verify-install')
app.setName(title)
if (windows) app.setAppUserModelId('MidnightTrace.Game')
app.setPath(
  'userData',
  checking
    ? join(app.getPath('temp'), 'midnight-check-' + process.pid)
    : join(app.getPath('appData'), 'midnight-trace'),
)
app.enableSandbox()
app.commandLine.appendSwitch('lang', 'zh-CN')
if (!windows && process.env.WSL_DISTRO_NAME && process.env.DISPLAY) {
  // XWayland honours window sizes and keyboard focus on WSLg.
  app.commandLine.appendSwitch('ozone-platform', 'x11')
}
protocol.registerSchemesAsPrivileged([
  {
    scheme,
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true, stream: true },
  },
])

function credential() {
  const find = (env) => env.DEEPSEEK_API?.trim() || env.DEEPSEEK_API_KEY?.trim()
  const provided = find(process.env)
  delete process.env.DEEPSEEK_API
  delete process.env.DEEPSEEK_API_KEY
  if (provided) return provided
  // An AppImage is mounted read-only at a new path on each launch.
  // Read the owner's sidecar next to the real executable, never from cwd.
  const base = dirname(process.env.APPIMAGE || process.execPath)
  for (const dir of [base, app.getPath('userData')]) {
    try {
      const token = find(parseEnv(readFileSync(join(dir, '.env'), 'utf8')))
      if (token) return token
    } catch {
      // Credentials are optional. Local opponents work without a network.
    }
  }
}

function serve() {
  const service = seatService(checking ? undefined : credential())
  app.once('will-quit', () => void service.close())
  const noStore = { 'Cache-Control': 'no-store' }
  const refuse = (status) => new Response(null, { status })
  protocol.handle(scheme, async (req) => {
    const url = new URL(req.url)
    if (url.host !== 'game' || url.username || url.password) return refuse(403)
    const origin = req.headers.get('origin')
    if (origin && origin !== home.slice(0, -1)) return refuse(403)
    if (url.pathname === '/api/seat') {
      const { status, body } = await service.handle(
        req.method,
        req.headers.get('content-type'),
        Number(req.headers.get('content-length')),
        () => req.text(),
        req.signal,
      )
      return Response.json(body, { status, headers: noStore })
    }
    if (req.method !== 'GET') return refuse(405)
    if (url.pathname === '/api/time') return Response.json({ now: Date.now() }, { headers: noStore })
    if (url.pathname === '/' || url.pathname === '/index.html') {
      return new Response(readFileSync(join(site, 'index.html')), {
        headers: {
          ...noStore,
          'Content-Type': 'text/html; charset=utf-8',
          'Content-Security-Policy': [
            "default-src 'self'",
            "base-uri 'none'",
            "object-src 'none'",
            "frame-src 'none'",
            "style-src 'self' 'unsafe-inline'",
            "img-src 'self' data: blob:",
            "font-src 'self' data:",
            "media-src 'self' blob:",
            "form-action 'none'",
            "frame-ancestors 'none'",
          ].join('; '),
        },
      })
    }
    // No general filesystem bridge. Serve only known asset names in the bundle.
    if (
      !/^\/(?:assets\/|faces\/|loading\/)?[\w.-]+\.(?:js|css|svg|webp|png|jpg|woff2?|mp3)$/.test(url.pathname)
    )
      return refuse(404)
    const range = req.headers.get('range')
    return net
      .fetch(pathToFileURL(join(site, url.pathname)).href, {
        headers: range ? { range } : {},
      })
      .catch(() => refuse(404))
  })
}

let win
function present() {
  if (!win || win.isDestroyed()) return
  if (win.isMinimized()) win.restore()
  win.show()
  win.focus()
}

function createWindow() {
  const { width, height } = screen.getPrimaryDisplay().workAreaSize
  const minWidth = Math.min(width, 1024)
  const minHeight = Math.min(height, 576)
  const wide = Math.max(minWidth, Math.min(1536, Math.floor(width * 0.79)))
  const tall = Math.max(minHeight, Math.min(Math.round((wide * 9) / 16), height - 64))
  win = new BrowserWindow({
    title,
    icon: join(__dirname, 'icon.png'),
    backgroundColor: '#0c121b',
    width: wide,
    height: tall,
    minWidth,
    minHeight,
    useContentSize: true,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: join(__dirname, 'preload.cjs'),
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      backgroundThrottling: !checking,
      spellcheck: false,
      devTools: false,
      webviewTag: false,
    },
  })
  const contents = win.webContents
  contents.setWindowOpenHandler(() => ({ action: 'deny' }))
  contents.on('will-navigate', (e) => e.preventDefault())
  contents.on('will-attach-webview', (e) => e.preventDefault())
  const report = () => {
    if (!contents.isDestroyed()) contents.send('window:full', win.isFullScreen())
  }
  win.on('enter-full-screen', report)
  win.on('leave-full-screen', report)
  // A tall, narrow desktop window cannot fit the board and its action bar.
  win.on('resize', () => {
    if (win.isFullScreen() || win.isMaximized() || win.isMinimized()) return
    const [w, h] = win.getContentSize()
    if (w * 5 < h * 6 && w >= minWidth) win.setContentSize(w, Math.max(minHeight, Math.floor((w * 5) / 6)))
  })
  ipcMain.handle('window:action', (event, action) => {
    if (event.sender !== contents || event.senderFrame !== contents.mainFrame || contents.getURL() !== home)
      return false
    if (action === 'toggle') win.setFullScreen(!win.isFullScreen())
    if (action === 'minimize') win.minimize()
    if (action === 'quit') {
      win.close()
      return
    }
    return win.isFullScreen()
  })
  // Exercise the shipped protocol, preload, game and illustrations without
  // presenting a window, touching the player's career or submitting AI turns.
  if (checking) {
    setTimeout(() => app.exit(12), 30000)
    contents.once('render-process-gone', () => app.exit(13))
    win
      .loadURL(home)
      .then(() =>
        contents.executeJavaScript(`(async () => {
          const panel = document.getElementById('route-loading')
          while (!panel.hidden) await new Promise(done => setTimeout(done, 60))
          const clock = await (await fetch('./api/time')).json()
          return Boolean(
            window.nightline && clock.now && panel.dataset.scene &&
            document.querySelector('.page-hall .launch-game') &&
            document.querySelector('.hall-settings') &&
            document.querySelector('.station-setting[data-built]')
          )
        })()`),
      )
      .then((ready) => app.exit(ready ? 0 : 14))
      .catch(() => app.exit(15))
    return
  }
  win.once('ready-to-show', () => {
    if (!process.argv.includes('--windowed')) win.setFullScreen(true)
    present()
    report()
  })
  win.loadURL(home).catch(() => {
    dialog.showErrorBox(title, '游戏资源加载失败，请重新构建桌面版。')
    app.quit()
  })
}

if (!checking && !app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', present)
  app.on('window-all-closed', () => app.quit())
  app.whenReady().then(() => {
    Menu.setApplicationMenu(null)
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, done) => done(false))
    session.defaultSession.setPermissionCheckHandler(() => false)
    serve()
    createWindow()
  })
}
