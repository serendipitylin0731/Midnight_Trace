import { readFile, writeFile } from 'node:fs/promises'
import { boards, modes } from '../src/maps/catalog'
import { teamSetup } from '../src/teamSizes'
import { projectedSeconds, type Pace } from '../src/pace'
import type { batch } from './sample'

type Row = ReturnType<typeof batch>
const paths = process.argv.slice(2)
if (paths.length !== 2) throw Error('需要标准队和小队大队的两份 balance --json 汇总文件')
const rows: Row[] = (await Promise.all(paths.map(async (p) => JSON.parse(await readFile(p, 'utf8'))))).flat()
const source = rows.filter((r) => r.strategy === 'base')
const table: Record<string, Pace> = {}
const report = [
  '# 一局大概多久',
  '',
  '这里统计从第一人掷骰到最终结算的对局。先离场的人无需继续操作，队友会把这局打完。以下按每次真人操作 30 秒、电脑 1 倍速估算，选角、教学、暂停和交接另计。实际真人用时尚无样本。',
  '',
  '游戏内可在「新对局 → 阵容与技能」查看当前预估。结算页列本局实际用时。相同棋盘、数值规则和真人席位有两局以上有效计时时，还会显示本局与本机最近三份已结束存档中相符对局的平均值。',
  '',
  '## 估算方法',
  '',
  '每名追方行动时恰好探测一次。用探测总数除以追方人数得到每人平均操作次数，剩余的角色行动按逃方人数均分。表中单人用时假设只控制一席，其余交给电脑。全员同屏假设每一席都是真人。全 AI 观战按每步 1.12 秒计，混合对局按每步 0.78 秒计，加速只影响电脑。界面绘制和设备延迟可能延长时间。',
  '',
  '各城取推荐阵容和随机阵容的普通追捕局，等量合并。按规则预设、队伍规模分别估计。角色、座次、战术会影响实际长度。所有估计都基于程序代理的轨迹，不设强制倒计时。',
  '',
]
const f = (v: number) => v.toFixed(1)
function summary(p: Pace) {
  return [
    p.rounds,
    p.actions,
    (p.actions - p.hunterActions) / p.runners,
    p.hunterActions / p.hunters,
    projectedSeconds(p, ['runner1']) / 60,
    projectedSeconds(p, ['hunter1']) / 60,
    p.actions / 2,
  ]
}
for (const kind of ['full', 'small', 'large', 'express', 'night', 'relay', 'orbit']) {
  const mode = kind === 'small' || kind === 'large' ? 'full' : kind
  const values: number[][] = []
  const body: string[] = []
  let games = 0
  for (const { board, id, mode: scenario } of boards) {
    if (scenario !== mode) continue
    const settings =
      kind === 'small' || kind === 'large' ? teamSetup(board, kind === 'small' ? 2 : 4) : board.settings
    const { runners, hunters } = settings
    const pair = source.filter((r) => r.id === id && r.completed.length === runners + 1)
    if (
      pair.length !== 2 ||
      pair[0].draft === pair[1].draft ||
      pair.some((r) => r.n !== pair[0].n || r.sensors.length !== hunters)
    )
      throw Error('缺少配对汇总 ' + id + ' ' + runners)
    games += 2 * pair[0].n
    const mean = (key: 'avg' | 'avgMoves' | 'probes') =>
      Number(((pair[0][key] + pair[1][key]) / 2).toFixed(3))
    const p: Pace = {
      runners,
      hunters,
      rounds: mean('avg'),
      actions: mean('avgMoves'),
      hunterActions: mean('probes'),
    }
    table[id + '/' + runners] = p
    const data = summary(p)
    values.push(data)
    body.push('|' + [board.name + ' ' + runners + ' 对 ' + hunters, ...data.map(f)].join('|') + '|')
  }
  const average = values[0].map((_, i) => f(values.reduce((sum, line) => sum + line[i], 0) / values.length))
  report.push(
    '## ' +
      (kind === 'small'
        ? '全网小队'
        : kind === 'large'
          ? '全网大队'
          : modes[mode as keyof typeof modes].name),
    '',
    '共 ' + games.toLocaleString('en-US') + ' 局。末三列单位为分钟。',
    '',
    '|城市与队伍|平均轮数|全桌行动|每名逃方|每名追方|单人逃|单人追|全员同屏|',
    '|---|---:|---:|---:|---:|---:|---:|---:|',
    '|各城平均|' + average.join('|') + '|',
    ...body,
    '',
  )
}
if (source.length !== Object.keys(table).length * 2) throw Error('存在未使用的汇总')
report.push(
  '## 复现',
  '',
  '使用[标准队伍](balance.md)和[其他队伍](sizes.md)中的相同参数。先用 `mkdir -p tmp` 建立临时目录。用 `node --import tsx scripts/balance.ts` 运行，第二次加 `--sizes`，分别添加 `--json > tmp/standard.json` 和 `--json > tmp/sizes.json`。之后运行 `npm run pace -- tmp/standard.json tmp/sizes.json`。仅用各组的汇总计数，不保存逐局记录。',
  '',
)
await writeFile('src/paceData.json', JSON.stringify(table, null, 2) + '\n')
await writeFile('docs/pace.md', report.join('\n'))
