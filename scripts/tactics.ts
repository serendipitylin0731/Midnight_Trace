import { execFile } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { createGame } from '../src/game/engine'
import { createAgents, clearRouteCache, takeTurn } from '../src/game/ai'
import { draftLineup } from '../src/game/lineup'
import { cityBoard } from '../src/maps/catalog'
import { fullMaps } from '../src/maps/full'
import { teamSetup } from '../src/teamSizes'
import { junctionTable, assignJunctions } from './junctions'
import { feeTable, sentries, postPolicies } from './sentries'
import { checkpoints } from './checkpoint'

const { values } = parseArgs({
  options: {
    map: { type: 'string', default: 'all' },
    size: { type: 'string', default: '2,3,4' },
    games: { type: 'string', default: '1000' },
    jobs: { type: 'string', default: '1' },
    seed: { type: 'string', default: '69726103' },
    report: { type: 'string' },
    json: { type: 'boolean' },
    resume: { type: 'boolean' },
  },
})
const n = Number(values.games),
  jobs = Number(values.jobs),
  seed = Number(values.seed)
const cities = fullMaps
  .map((m) => m.id.split('-')[0])
  .filter((id) => values.map === 'all' || values.map.split(',').includes(id))
const sizes = values.size.split(',').map(Number)
if (
  !Number.isSafeInteger(jobs) ||
  jobs < 1 ||
  jobs > 16 ||
  !Number.isSafeInteger(n) ||
  n < 2 ||
  !Number.isSafeInteger(seed) ||
  !cities.length ||
  !sizes.every((v) => [2, 3, 4].includes(v))
)
  throw Error('请选择城市、至少两局、整数种子与人数 2、3、4')
const num = (v: number) => (100 * v).toFixed(1)
const fmt = (v: number) => (v > 0 ? '+' : '') + num(v)
function play(city: string) {
  const rows = []
  const m = cityBoard(city, 'full')
  const table = feeTable(m, m.settings.transfer)
  const junctions = junctionTable(m, m.settings.transfer)
  for (const size of sizes) {
    if (size !== 2 && size !== 3 && size !== 4) throw Error('无效规模')
    const settings = { ...m.settings, ...teamSetup(m, size) }
    const crews = [0, 1, 2, 3, 4].map((posts) => ({ posts, filled: 0, won: 0, tied: 0, net: 0, sq: 0 }))
    for (let i = 0; i < n; i++) {
      const turnSeed = (seed + Math.imul(0x9e3779b1, i)) >>> 0
      const draft = draftLineup(settings, turnSeed)
      const opening = createGame(m, draft, turnSeed)
      let base = 0
      for (const arm of crews) {
        let s = opening
        const bots = createAgents(s)
        const overrides =
          arm.posts < 3
            ? sentries(s, table, arm.posts, bots)
            : postPolicies(s, bots, assignJunctions(s, junctions, arm.posts - 2))
        if (overrides.size === (arm.posts > 2 ? arm.posts - 2 : arm.posts)) arm.filled++
        while (!s.winner) {
          const p = s.players[s.turn]
          s = takeTurn(s, bots[p.id], overrides.get(p.id)).next
        }
        if (s.winner === 'runner') arm.won++
        if (s.winner === 'draw') arm.tied++
        const score = s.winner === 'runner' ? 1 : s.winner === 'draw' ? 0.5 : 0
        if (arm.posts === 0) base = score
        arm.net += score - base
        arm.sq += (score - base) ** 2
      }
    }
    const arms = crews.map((row) => {
      const mean = row.net / n
      const margin = 1.96 * Math.sqrt(Math.max(0, (row.sq / n - mean * mean) / (n - 1)))
      return { ...row, score: (row.won + row.tied / 2) / n, mean, margin }
    })
    const args = { city: m.name, size, hunters: settings.hunters, n, seed, arms }
    rows.push(args)
    if (!values.json) console.log(m.name, size, arms.map((r) => num(r.score)).join(' / '))
  }
  clearRouteCache(m)
  return rows
}
const grouped: ReturnType<typeof play>[] = []
const cache = await checkpoints<ReturnType<typeof play>>(values.resume, 'tactics', [n, seed, cities, sizes])
let cursor = 0
async function processCities() {
  while (cursor < cities.length) {
    const index = cursor++
    const city = cities[index]
    grouped[index] = await cache.group(index, async () => {
      if (jobs === 1 || cities.length === 1) return play(city)
      const { stdout } = await promisify(execFile)(process.execPath, [
        '--import',
        'tsx',
        'scripts/tactics.ts',
        '--map',
        city,
        '--size',
        values.size,
        '--games',
        String(n),
        '--seed',
        String(seed),
        '--json',
      ])
      return JSON.parse(stdout)
    })
    if (!values.json) console.log(city, 'done')
  }
}
await Promise.all(Array.from({ length: Math.min(jobs, cities.length) }, processCities))
await cache.finish()
const rows = grouped.flat()
if (values.report) {
  const output = [
    '# 混合守点对照',
    '',
    '追方能否用少数人守住最好走的出口，让其他人继续搜索？全网追逃另作五组配对试验。仅使用公开的中央候选区、追方位置、实际开局出口与基础乘车费用。',
    '',
    '1. 基准组全员正常追捕。',
    '2. 一人守点组把各个开放出口按中心候选区到达所需的最低行动点排序，派最容易到达第一处的追方驻守。',
    '3. 两人守点组再从剩下的追方里派一人去第二处。两人各守一个出口。',
    '',
    '4. 一人堵换乘站组从每个可能的中央出生站出发，按基础费用预测经过中途换乘站的三条近路，权重分别为 1、1/2 和 1/3。只使用开局实际开放的出口。排除出生候选站和开放出口。用乘车费用除以基础骰面均值估算时间，追方晚动一轮，晚到的路线降低权重。选择能覆盖最多加权路线的追方与站点组合。',
    '5. 两人堵换乘站组移除前一人已覆盖的路线，给第二人选点。没有合适的站点时该席继续正常搜索。表里另列成功分配足额守点人员的比例。',
    '',
    '守点者每次照常独立探测、选技能和出牌。能在本次行动抓到已经显形的逃方时优先抓人，所防的出口全部被消耗后恢复正常追捕。其余成员继续按本席信息搜索。这组试验无法涵盖所有中途封锁与协同策略。',
    '',
    '每行每组 ' +
      n.toLocaleString('en-US') +
      ' 局，共 ' +
      (rows.length * 5 * n).toLocaleString('en-US') +
      ' 局。五组的相同局次使用相同种子、同一随机阵容和初始局面，之后各自行进。数值为逃方得分率，胜计 1，平计 0.5，负计 0。差值按每个种子的配对结果计算，单位为百分点。负数表示守点让追方得分上升。括号内是以配对差样本方差计算的单组 95% 正态近似区间，没有校正多重比较。',
    '',
    ...[1, 3].flatMap((k) => [
      k === 1 ? '## 守出口' : '## 堵中途换乘站',
      '',
      '|城市|队伍|正常|一人守|差值|两人守|差值|分配足额 1 / 2|',
      '|---|---|---:|---:|---|---:|---|---:|',
      ...rows.map(({ city, size, hunters, arms }) => {
        const delta = (i: number) =>
          fmt(arms[i].mean) +
          '（' +
          fmt(arms[i].mean - arms[i].margin) +
          ' 至 ' +
          fmt(arms[i].mean + arms[i].margin) +
          '）'
        return (
          '|' +
          [
            city,
            size + ' 对 ' + hunters,
            num(arms[0].score) + '%',
            num(arms[k].score) + '%',
            delta(k),
            num(arms[k + 1].score) + '%',
            delta(k + 1),
            num(arms[k].filled / n) + '% / ' + num(arms[k + 1].filled / n) + '%',
          ].join('|') +
          '|'
        )
      }),
      '',
    ]),
    '## 复现',
    '',
    '```sh',
    'npm run tactics -- --map ' +
      values.map +
      ' --size ' +
      values.size +
      ' --games ' +
      n +
      ' --seed ' +
      seed +
      ' --jobs ' +
      jobs +
      ' --report docs/tactics.md',
    '```',
    '',
  ]
  await writeFile(values.report, output.join('\n'))
}
if (values.json) console.log(JSON.stringify(rows))
