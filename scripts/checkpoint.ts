import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rmdir, unlink, writeFile } from 'node:fs/promises'

// Long paired studies keep only aggregate counts. Never join groups from
// different rules, game data, Node versions or study parameters.
export async function checkpoints<T>(
  resume: boolean | undefined,
  kind: 'tactics' | 'skills',
  params: unknown,
) {
  async function signature() {
    const hash = createHash('sha256').update(JSON.stringify([process.version, params]))
    const files = [
      'src/teamSizes.ts',
      'scripts/checkpoint.ts',
      'scripts/' + kind + '.ts',
      kind === 'skills' ? 'scripts/skillSample.ts' : 'scripts/sentries.ts',
    ]
    if (kind === 'tactics') files.push('scripts/junctions.ts')
    for (const folder of ['src/game', 'src/maps']) {
      for (const name of (await readdir(folder)).sort()) {
        if (/\.(ts|json)$/.test(name)) files.push(folder + '/' + name)
      }
    }
    for (const file of files) hash.update(file).update(await readFile(file))
    return 'tmp/' + kind + '-' + hash.digest('hex').slice(0, 24)
  }
  const dir = resume ? await signature() : ''
  if (dir) await mkdir(dir, { recursive: true })
  const saved = new Set<string>()
  return {
    async group(index: number, run: () => Promise<T>): Promise<T> {
      if (!dir) return run()
      const path = dir + '/' + index + '.json'
      saved.add(path)
      try {
        const data = JSON.parse(await readFile(path, 'utf8'))
        if (data.index === index && Array.isArray(data.rows)) return data.rows
      } catch (e) {
        if (!(e instanceof SyntaxError) && (e as NodeJS.ErrnoException).code !== 'ENOENT') throw e
      }
      const rows = await run()
      await writeFile(path + '.part', JSON.stringify({ index, rows }))
      await rename(path + '.part', path)
      return rows
    },
    async finish() {
      if (!dir) return
      if (dir !== (await signature())) throw Error('测试期间规则有变化，请使用同一版本重新运行')
      await Promise.all(Array.from(saved, (path) => unlink(path)))
      await rmdir(dir)
    },
  }
}
