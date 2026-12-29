import { chromium } from 'playwright'
import { existsSync, readdirSync } from 'node:fs'
import { resolve, dirname, relative } from 'node:path'
// Exercise the same browser preview that players open. A file: URL is still
// accepted for testing a standalone build when one has been requested.
// Automated browser checks never consume the owner's inference quota.
const preview = new URL(process.env.SMOKE_URL || 'http://127.0.0.1:4173/')
if (preview.protocol !== 'file:') preview.searchParams.set('ai', 'local')
export const previewUrl = preview.href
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
