import { execFileSync } from 'node:child_process'
import { readdir, readFile } from 'node:fs/promises'
import type { Plugin } from 'vite'

// Share one asset manifest between the browser build and the standalone
// edition. Only re-encode the large lossless portrait sheets, at their
// original dimensions. Never overwrite the master images in public/.
export function publicAssets(): Plugin {
  return {
    name: 'metro-public-assets',
    apply: 'build',
    async generateBundle() {
      let encoder = true
      for (const file of (await readdir('public')).sort()) {
        if (!/\.(webp|svg|mp3)$/.test(file)) continue
        let source = await readFile('public/' + file)
        if (
          encoder &&
          /^(agents|crew|squad-\d+)\.webp$/.test(file) &&
          source.toString('ascii', 12, 16) === 'VP8L'
        ) {
          try {
            const encoded = execFileSync(
              'ffmpeg',
              [
                '-v',
                'error',
                '-nostdin',
                '-i',
                'public/' + file,
                '-c:v',
                'libwebp',
                '-frames:v',
                '1',
                '-q:v',
                '98',
                '-compression_level',
                '6', // image2pipe retains the single frame's RIFF length on a non-seekable stream.
                '-f',
                'image2pipe',
                'pipe:1',
              ],
              { maxBuffer: 8 * 1024 * 1024, windowsHide: true },
            )
            if (
              encoded.toString('ascii', 0, 4) === 'RIFF' &&
              encoded.toString('ascii', 8, 12) === 'WEBP' &&
              encoded.readUInt32LE(4) === encoded.length - 8 &&
              encoded.length < source.length
            )
              source = encoded
          } catch {
            encoder = false
            this.info('Optional WebP encoder unavailable. Using the original portrait sheets.')
          }
        }
        this.emitFile({ type: 'asset', fileName: file, source })
      }
    },
  }
}
