// Apply the game's icon and product metadata to a verified Windows runtime.
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Data, NtExecutable, NtExecutableResource, Resource } from 'resedit'

const directory = process.argv[2]
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const binary = NtExecutable.from(readFileSync(join(directory, 'electron.exe')), { ignoreCert: true })
const resources = NtExecutableResource.from(binary)
const groups = Resource.IconGroupEntry.fromEntries(resources.entries)
const versions = Resource.VersionInfo.fromEntries(resources.entries)
if (!groups.length || !versions.length) throw Error('Missing Windows application resources')

const icons = [16, 20, 24, 32, 40, 48, 64, 96, 128, 256].map((size) => {
  const png = execFileSync('ffmpeg', [
    '-v',
    'error',
    '-nostdin',
    '-width',
    String(size),
    '-height',
    String(size),
    '-i',
    'public/mark.svg',
    '-frames:v',
    '1',
    '-pix_fmt',
    'rgba',
    '-c:v',
    'png',
    '-f',
    'image2pipe',
    'pipe:1',
  ])
  if (png.readUInt32BE(16) !== size || png.readUInt32BE(20) !== size)
    throw Error('Unexpected icon dimensions')
  return Data.RawIconItem.from(png, size, size, 32)
})
for (const { id, lang } of groups)
  Resource.IconGroupEntry.replaceIconsForResource(resources.entries, id, lang, icons)

for (const info of versions) {
  for (const language of info.getAllLanguagesForStringValues()) {
    info.setFileVersion(version, language.lang)
    info.setProductVersion(version, language.lang)
    info.setStringValues(language, {
      ProductName: 'Midnight Trace',
      FileDescription: '零时暗线 · Midnight Trace',
      OriginalFilename: 'MidnightTrace.exe',
      InternalName: 'MidnightTrace',
      CompanyName: 'Midnight Trace',
    })
  }
  info.outputToResourceEntries(resources.entries)
}
resources.outputResource(binary)
writeFileSync(join(directory, 'MidnightTrace.exe'), Buffer.from(binary.generate()))
