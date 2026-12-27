import { execFile } from 'node:child_process'
import { parseArgs, promisify } from 'node:util'
import { writeFile } from 'node:fs/promises'
import { abilities } from '../src/game/abilities'
import { clearRouteCache } from '../src/game/ai'
import { roleIds, roles } from '../src/game/roles'
import { network } from '../src/game/rail'
import { fullMaps } from '../src/maps/full'
import { difference, runTrial, mergeTrials, type TrialRow } from './skillSample'
import { checkpoints } from './checkpoint'

const { values: v } = parseArgs({
  options: {
    roles: { type: 'string', default: 'all' },
    games: { type: 'string', default: '100' },
    seed: { type: 'string', default: '84624302' },
    jobs: { type: 'string', default: '2' },
    report: { type: 'string' },
    worker: { type: 'string' },
    resume: { type: 'boolean' },
    json: { type: 'boolean' },
  },
})
const selection = [...roleIds('runner'), ...roleIds('hunter')].filter(
  (id) => v.roles === 'all' || v.roles.split(',').includes(id),
)
const count = Number(v.games),
  seed = Number(v.seed),
  jobs = Number(v.jobs)
if (
  !selection.length ||
  ![count, seed, jobs].every(Number.isSafeInteger) ||
  count < 1 ||
  jobs < 1 ||
  jobs > 16
)
  throw Error('指定至少一个角色和每城试验数，最多 16 个工作进程')
function play(id: string) {
  const m = fullMaps.find((board) => board.id === id)
  if (!m) throw Error('Unknown board ' + id)
  const data = selection.map((role) => runTrial(m, role, count, seed))
  clearRouteCache(m)
  network(m).distances.clear()
  return data
}
if (v.worker) {
  console.log(JSON.stringify(play(v.worker)))
} else {
  const perCity: TrialRow[][] = []
  const cache = await checkpoints<TrialRow[]>(v.resume, 'skills', [count, seed, selection])
  let cursor = 0
  async function run() {
    while (cursor < fullMaps.length) {
      const index = cursor++,
        map = fullMaps[index]
      perCity[index] = await cache.group(index, async () => {
        if (jobs === 1) return play(map.id)
        const { stdout } = await promisify(execFile)(process.execPath, [
          '--import',
          'tsx',
          'scripts/skills.ts',
          '--worker',
          map.id,
          '--roles',
          v.roles,
          '--games',
          v.games,
          '--seed',
          v.seed,
        ])
        return JSON.parse(stdout)
      })
      console.error(map.name + ' 完成')
    }
  }
  await Promise.all(Array.from({ length: jobs }, run))
  await cache.finish()
  const rows = selection.map((_, i) => mergeTrials(perCity.map((g) => g[i])))
  const num = (value: number) => (100 * value).toFixed(1)
  const signed = (value: number) => (value > 0 ? '+' : '') + num(value)
  const countFmt = (value: number) => value.toLocaleString('en-US')
  const n = rows[0].n
  const doc = [
    '# 同一角色的四种主动技能',
    '',
    '在 16 座城市的全网追逃标准队伍中，固定其他席位，仅替换一个角色的主动技能。每个角色、每座城市运行 ' +
      countFmt(count) +
      ' 组，每组四局，共 ' +
      countFmt(n * rows.length * 4) +
      ' 局。阵容从随机选角开始，目标角色在本队轮换座次，其余队友和对手携带的技能随人保留。每组使用相同地图、出口、出生位置与随机种子，后续选择会影响随机数消耗。所有人按自己的视野决策。',
    '',
    '每个格子为该角色所在阵营的胜率与技能发动率，分母都是 ' +
      countFmt(n) +
      ' 局。比如 51% / 70% 表示队伍赢了 51% 的比赛，70% 的比赛中该角色至少用过一次对应技能。包括过早被捕、提前撤离、始终没有发动技能的对局。能否发动也取决于本地程序的用技时机。',
    '',
    '最后一列比较专属技能和通用技能「稳步」的随队胜率，按每组的配对差异计算，单位为百分点。括号里是单项 95% 正态近似区间，未校正多重比较。少量超出零点的区间可能来自抽样波动。各角色使用不同种子，这张表适合横向比较同一行的四种选择。',
    '',
  ]
  for (const side of ['runner', 'hunter']) {
    const group = rows.filter((r) => roles[r.role].side === side)
    if (!group.length) continue
    doc.push(
      side === 'runner' ? '## 逃方' : '## 追方',
      '',
      '|角色|专属 胜 / 用|组织 胜 / 用|稳步 胜 / 用|交棒 胜 / 用|专属减稳步|',
      '|---|---:|---:|---:|---:|---|',
    )
    for (const row of group) {
      const { delta, margin } = difference(row, 0, 2)
      doc.push(
        '|' +
          [
            roles[row.role].name,
            ...row.arms.map(
              ({ ability, wins, activated }, i) =>
                (i < 2 ? abilities[ability].name + ' ' : '') +
                num(wins / n) +
                '% / ' +
                num(activated / n) +
                '%',
            ),
            signed(delta) + '（' + signed(delta - margin) + ' 至 ' + signed(delta + margin) + '）',
          ].join('|') +
          '|',
      )
    }
    doc.push('')
  }
  doc.push(
    '## 复现',
    '',
    '各地图和角色使用独立起点。将基数加上对「棋盘编号/角色编号」计算的 daySeed 值，再按 0x9e3779b1 的步长推进，均以 32 位无符号整数回绕。各进程只返回分组计数和每对技能胜负不同的局数。',
    '',
    '```sh',
    'npm run skills -- --roles ' +
      v.roles +
      ' --games ' +
      count +
      ' --seed ' +
      seed +
      ' --jobs ' +
      jobs +
      ' --report docs/skills.md',
    '```',
    '',
  )
  if (v.report) await writeFile(v.report, doc.join('\n'))
  if (v.json) console.log(JSON.stringify(rows))
  else
    console.table(
      rows.map(({ role, arms }) => ({
        role,
        ...Object.fromEntries(
          arms.map(({ ability, wins }, i) => [
            ['personal', 'org', 'pace', 'assist'][i],
            abilities[ability].name + ' ' + num(wins / n),
          ]),
        ),
      })),
    )
}
