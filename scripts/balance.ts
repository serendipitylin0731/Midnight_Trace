import { execFile } from 'node:child_process'
import { writeFile } from 'node:fs/promises'
import { availableParallelism } from 'node:os'
import { parseArgs, promisify } from 'node:util'
import { boards } from '../src/maps/catalog'
import { report } from './report'
import type { batch } from './sample'

// CLI workers isolate each board's topology caches. Only counts and aggregates
// travel through stdout, so the disk cost is independent of tournament length.
const { values } = parseArgs({
  options: {
    games: { type: 'string', default: '4000' },
    special: { type: 'string', default: '2000' },
    guard: { type: 'string', default: '1000' },
    jobs: { type: 'string', default: String(Math.min(6, availableParallelism())) },
    seed: { type: 'string', default: '3560128' },
    report: { type: 'string' },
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
  const scenarios = base ? ['preset', 'draft', 'guard', 'central'] : ['preset', 'draft']
  return scenarios.map((set, k) => {
    const n = k < 2 ? (base ? games : special) : guard
    // Independent series for each table cell. Keep seed mapping stable
    // if only the job count or the number of games per cell is changed.
    const offset = (seed + Math.imul(i * 4 + k, 0x45d9f3b)) >>> 0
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
      ...(k === 0 ? [] : ['--draft']),
      '--json',
    ]
  })
})
const rows: Array<ReturnType<typeof batch>> = []
const exec = promisify(execFile)
let cursor = 0,
  finished = 0
async function worker() {
  while (cursor < tasks.length) {
    const index = cursor++
    const { stdout } = await exec(process.execPath, [
      '--max-old-space-size=768',
      '--import',
      'tsx',
      'scripts/simulate.ts',
      ...tasks[index],
    ])
    const result = JSON.parse(stdout)
    if (result.length !== 1) throw Error('需要恰好一个赛制的模拟结果')
    rows[index] = result[0]
    if (++finished % 16 === 0) console.error('完成 ' + finished + ' / ' + tasks.length + ' 组')
  }
}
await Promise.all(Array.from({ length: jobs }, () => worker()))
const summary = report(rows, { games, special, guard, seed })
if (values.report) await writeFile(values.report, summary)
if (values.json) console.log(JSON.stringify(rows))
else if (!values.report) console.log(summary)
else console.log('汇总保存至 ' + values.report)
