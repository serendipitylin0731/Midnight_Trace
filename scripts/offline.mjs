// Embed Vite's single-entry production build without keeping a second asset tree.
import { build } from 'vite'
import { writeFile } from 'node:fs/promises'
const { output } = await build({ mode: 'standalone', build: { write: false } })
const js = output.find((a) => a.type === 'chunk' && a.isEntry)?.code
const css = output.find((a) => a.fileName.endsWith('.css'))?.source
const html = output.find((a) => a.fileName === 'index.html')?.source
if (!js || !css || !html || output.filter((a) => a.type === 'chunk').length !== 1)
  throw Error('Expected a single-entry build.')
const images = {}
for (const asset of output) {
  const file = asset.fileName
  if (asset.type !== 'asset' || !/\.(webp|svg|mp3)$/.test(file)) continue
  const mime = file.endsWith('mp3') ? 'audio/mpeg' : file.endsWith('webp') ? 'image/webp' : 'image/svg+xml'
  images[file] = 'data:' + mime + ';base64,' + Buffer.from(asset.source).toString('base64')
}
const boot = 'window.metroImages=' + JSON.stringify(images) + ';'
const font = output.find((a) => a.fileName.endsWith('.woff2'))
const license = output.find((a) => a.fileName.endsWith('SmileySans-OFL.txt'))
if (!font || !license) throw Error('Missing display font or license')
const embedded = 'data:font/woff2;base64,' + Buffer.from(font.source).toString('base64')
const result = html
  .replace(/<link [^>]*as="font"[^>]*>/g, '')
  .replace('./mark.svg', images['mark.svg'])
  .replace(
    /<link rel="stylesheet"[^>]*>/,
    () =>
      '<style>/*' +
      license.source +
      '*/\n' +
      css.replaceAll('./' + font.fileName.split('/').at(-1), embedded) +
      '</style>',
  )
  .replace(
    /<script type="module"[^>]*><\/script>/,
    () => '<script type="module">' + boot + js.replace(/<\/script/gi, '<\\/script') + '</script>',
  )
await writeFile('MidnightTrace.html', result)
console.log('MidnightTrace.html · ' + (Buffer.byteLength(result) / 1048576).toFixed(1) + ' MiB')
