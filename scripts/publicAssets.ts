import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { readdir, readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'
import { scenes } from '../src/ui/loadingScenes'

// The old faction-coloured sheets are art references in the repository.
// Both production bundles use the individual cutouts. At 320 x 480 the
// entire 50-person grid needs about 29 MiB of decoded RGBA, versus 300 MiB
// for the full-height lobby illustrations.
const sources = /^(agents|crew|squad-\d+)\.webp$/
const portrait = /^(agent-\w+|skin-\w+|courier|tracker|sunrise|violet)\.webp$/
function thumbnail(file: string) {
  const encoded = execFileSync(
    'ffmpeg',
    [
      '-v',
      'error',
      '-nostdin',
      '-i',
      'public/' + file,
      '-vf',
      'scale=320:-2:flags=lanczos',
      '-map_metadata',
      '-1',
      '-c:v',
      'libwebp',
      '-frames:v',
      '1',
      '-q:v',
      '90',
      '-compression_level',
      '4',
      '-f',
      'image2pipe',
      'pipe:1',
    ],
    { maxBuffer: 4 * 1024 * 1024, windowsHide: true },
  )
  if (
    encoded.toString('ascii', 0, 4) !== 'RIFF' ||
    encoded.toString('ascii', 8, 12) !== 'WEBP' ||
    encoded.readUInt32LE(4) !== encoded.length - 8
  )
    throw Error('Invalid portrait preview for ' + file)
  return encoded
}
export function publicAssets(): Plugin {
  const thumbnails = new Map<string, Buffer>()
  return {
    name: 'metro-public-assets',
    apply: 'build',
    async config() {
      thumbnails.clear()
      const portraits = (await readdir('public')).filter((file) => portrait.test(file)).sort()
      try {
        for (const file of portraits) {
          thumbnails.set('faces/' + file, thumbnail(file))
        }
      } catch (error) {
        // Never ship missing faces or duplicate the full atlas if FFmpeg
        // isn't available on the build machine.
        thumbnails.clear()
        console.warn(
          'Could not create smaller portraits. Using original images.',
          String(error).split('\n')[0],
        )
      }
      // An illustration and its small portrait must change together, even
      // if the browser has cached the previous edition under the same name.
      const revisions: Record<string, string> = {}
      for (const file of portraits) {
        const hash = createHash('sha256').update(await readFile('public/' + file))
        const thumb = thumbnails.get('faces/' + file)
        if (thumb) hash.update(thumb)
        revisions[file] = hash.digest('hex').slice(0, 12)
      }
      return {
        define: {
          'import.meta.env.METRO_FACE_ROOT': JSON.stringify(thumbnails.size ? 'faces/' : ''),
          'import.meta.env.METRO_PORTRAITS': JSON.stringify(revisions),
        },
      }
    },
    async generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'licenses/SmileySans-OFL.txt',
        source: await readFile('src/ui/fonts/OFL.txt'),
      })
      for (const [id] of scenes) {
        const fileName = 'loading/' + id + '.webp'
        this.emitFile({ type: 'asset', fileName, source: await readFile('public/' + fileName) })
      }
      for (const file of (await readdir('public')).sort()) {
        if (!/\.(webp|svg|mp3)$/.test(file) || sources.test(file)) continue
        this.emitFile({ type: 'asset', fileName: file, source: await readFile('public/' + file) })
      }
      for (const [fileName, source] of thumbnails) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
