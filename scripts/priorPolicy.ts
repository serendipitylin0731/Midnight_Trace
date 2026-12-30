// Compare with a fixed historical revision without switching the working tree.
// Only the referee may import this module. Nothing is loaded into the game.
import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { dirname, resolve, sep } from 'node:path'

export const baseline = 'b62c04b'
export async function priorPolicy() {
  const base = resolve('tmp')
  await mkdir(base, { recursive: true })
  const dir = await mkdtemp(base + '/prior-')
  try {
    const paths = execFileSync(
      'git',
      [
        'ls-tree',
        '-r',
        '--name-only',
        baseline,
        '--',
        'src/game',
        'src/maps/passages.ts',
        'src/teamSizes.ts',
        'scripts/liveAi.ts',
      ],
      { encoding: 'utf8' },
    )
    for (const path of paths.trim().split('\n')) {
      const to = resolve(dir, path)
      if (!to.startsWith(dir + sep) || !path.endsWith('.ts')) throw Error('不支持的历史文件')
      await mkdir(dirname(to), { recursive: true })
      await writeFile(to, execFileSync('git', ['show', baseline + ':' + path]))
    }
    const load = (name: string) => import(pathToFileURL(resolve(dir, name + '.ts')).href)
    const ai: typeof import('../src/game/ai') = await load('src/game/ai')
    const api: typeof import('../src/game/deepseek') = await load('src/game/deepseek')
    const { liveRules }: typeof import('./liveAi') = await load('scripts/liveAi')
    return { ai, api, liveRules }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
