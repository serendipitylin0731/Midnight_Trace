import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { mkdir, readFile, readdir, rename, rmdir, unlink, writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { parseArgs, promisify } from 'node:util'
import { boards } from '../src/maps/catalog'
import { sizeReport } from './sizeReport'
import { teamSetup } from '../src/teamSizes'
import { report } from './report'
import type { batch } from './sample'

// CLI workers isolate each board's topology caches. Only counts and aggregates
// travel through stdout, so the disk cost is independent of tournament length.
const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '4000' },
    special: { type: 'string', default: '2000' },
    guard: { type: 'string', default: '1000' },
    sizes: { type: 'boolean' },
    'all-guards': { type: 'boolean' },
    jobs: { type: 'string', default: String(Math.min(6, availableParallelism())) },
    seed: { type: 'string', default: '3560128' },
    report: { type: 'string' },
    resume: { type: 'boolean' },
    json: { type: 'boolean' },
  },
})
const { games, special, guard, jobs, seed } = Object.fromEntries(
  ['games', 'special', 'guard', 'jobs', 'seed'].map((key) => [
    key,
    Number(values[key as keyof typeof values]),
  ]),
)
if (
  ![games, special, guard, jobs, seed].every(Number.isSafeInteger) ||
  Math.min(games, special, guard, jobs) < 1 ||
  jobs > 12 ||
  seed < 0 ||
  seed > 0xffffffff
)
  throw Error('需要正整数局数、1 到 12 个进程，以及 32 位无符号种子')
const tasks = boards.flatMap(({ board, mode }, i) => {
  const base = mode === 'full'
  if (values.sizes && !base) return []
  const groups = values.sizes ? ([2, 4] as const) : ([null] as const)
  const scenarios =
    base || values['all-guards'] ? ['preset', 'draft', 'guard', 'central'] : ['preset', 'draft']
  return groups.flatMap((runners) =>
    scenarios.map((set, k) => {
      const n = k < 2 ? (base ? games : special) : guard
      // Independent series for each table cell. Keep seed mapping stable
      // if only the job count or the number of games per cell is changed.
      const series =
        runners === null
          ? i
          : boards.length +
            2 * boards.slice(0, i).filter((b) => b.mode === 'full').length +
            Number(runners === 4)
      const offset = (seed + Math.imul(series * 4 + k, 0x45d9f3b)) >>> 0
      return [
        '--map',
        board.id,
        '--rules',
        mode,
        '--games',
        String(n),
        '--seed',
        String(offset),
        '--mode',
        k < 2 ? 'base' : set,
        ...(runners ? ['--settings', JSON.stringify(teamSetup(board, runners))] : []),
        ...(k === 0 ? [] : ['--draft']),
        '--json',
      ]
    }),
  )
})
const rows: Array<ReturnType<typeof batch>> = []
// Optional bounded recovery for long studies. Disallow mixing snapshots from
// different rules, seeds or study sizes. Changing only parallelism is safe.
async function signature() {
  const hash = createHash('sha256').update(JSON.stringify([process.version, tasks]))
  const files = ['scripts/balance.ts', 'scripts/sample.ts', 'scripts/simulate.ts', 'scripts/trips.ts']
  if (values.sizes) files.push('src/teamSizes.ts')
  for (const folder of ['src/game', 'src/maps']) {
    for (const name of (await readdir(folder)).sort()) {
      if (/\.(ts|json)$/.test(name)) files.push(folder + '/' + name)
    }
  }
  for (const file of files) hash.update(file).update(await readFile(file))
  return 'tmp/balance-' + hash.digest('hex').slice(0, 24)
}
const cache = values.resume ? await signature() : ''
if (cache) await mkdir(cache, { recursive: true })
async function readGroup(index: number) {
  if (!cache) return
  try {
    const r = JSON.parse(await readFile(cache + '/' + index + '.json', 'utf8'))
    const args = tasks[index]
    if (
      r.id === args[1] &&
      r.n === Number(args[5]) &&
      r.seed === Number(args[7]) &&
      r.strategy === args[9] &&
      r.draft === args.includes('--draft')
    )
      return r
  } catch (error) {
    if (!(error instanceof SyntaxError) && (error as NodeJS.ErrnoException).code !== 'ENOENT') throw error
  }
}
const exec = promisify(execFile)
let cursor = 0,
  finished = 0
async function runGroup(index: number) {
  const previous = await readGroup(index)
  if (previous) return previous
  const { stdout } = await exec(process.execPath, [
    '--max-old-space-size=768',
    '--import',
    'tsx',
    'scripts/simulate.ts',
    ...tasks[index],
  ])
  const result = JSON.parse(stdout)
  if (result.length !== 1) throw Error('需要恰好一个赛制的模拟结果')
  if (cache) {
    const file = cache + '/' + index + '.json'
    await writeFile(file + '.part', JSON.stringify(result[0]))
    await rename(file + '.part', file)
  }
  return result[0]
}
async function worker() {
  while (cursor < tasks.length) {
    const index = cursor++
    rows[index] = await runGroup(index)
    if (++finished % 16 === 0) console.error('完成 ' + finished + ' / ' + tasks.length + ' 组')
  }
}
await Promise.all(Array.from({ length: jobs }, () => worker()))
if (cache && cache !== (await signature())) throw Error('测试期间规则有变化，请使用同一版本重新运行')
const summary = values.sizes
  ? sizeReport(rows, { games, guard, seed })
  : report(rows, { games, special, guard, seed })
if (values.report) await writeFile(values.report, summary)
if (values.json) console.log(JSON.stringify(rows))
else if (!values.report) console.log(summary)
else console.log('汇总保存至 ' + values.report)
if (cache) {
  await Promise.all(tasks.map((_, index) => unlink(cache + '/' + index + '.json')))
  await rmdir(cache)
}
