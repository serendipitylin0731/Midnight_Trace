import { chromium } from 'playwright'
import { existsSync, readdirSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
const fullChrome = chromium.executablePath()
function cachedChrome() {
  if (existsSync(fullChrome)) return fullChrome
  // Playwright may be installed separately from the user's cached Chromium.
  const root = dirname(dirname(dirname(fullChrome)))
  if (!existsSync(root)) return
  const suffix = relative(dirname(dirname(fullChrome)), fullChrome)
  return readdirSync(root)
    .filter((name) => /^chromium-\d+$/.test(name))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    .map((dir) => resolve(root, dir, suffix))
    .find((file) => existsSync(file))
}
export const launchBrowser = () =>
  chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || cachedChrome(),
    args: ['--enable-unsafe-swiftshader'],
  })
