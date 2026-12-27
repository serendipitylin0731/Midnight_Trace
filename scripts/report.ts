import { openingReport } from './openingReport'
import { fullMaps } from '../src/maps/full'
import { modes, modeIds } from '../src/maps/catalog'
import { links, linkNames } from '../src/game/links'
import { roles, organizations } from '../src/game/roles'
import { abilities } from '../src/game/abilities'
import { cards } from '../src/game/cards'
import { incidents } from '../src/game/operations'
import { events, stories } from '../src/game/stories'
import { ci, type batch } from './sample'
type Observation = ReturnType<typeof batch>
type Group = 'roster' | 'techniques' | 'pairs'
type Options = { games: number; special: number; guard: number; seed: number }
function sum(rows: Observation[], key: 'n' | 'wins') {
  return rows.reduce((a, r) => a + r[key], 0)
}
function merge(rows: Observation[], group: Group, id: string) {
  const out: Record<string, number> = { n: 0, wins: 0, uses: 0, used: 0, catches: 0, escaped: 0 }
  for (const r of rows) for (const [key, value] of Object.entries(r[group][id] ?? {})) out[key] += value
  return out
}
function rate(w: number, n: number) {
  return n ? ((100 * w) / n).toFixed(1) + '%' : '—'
}
function avg(x: number, n: number) {
  return n ? (x / n).toFixed(2) : '—'
}
const count = (n: number) => n.toLocaleString('en-US')
function range(rows: Observation[]) {
  const rates = rows.map((r) => r.runner)
  return Math.min(...rates).toFixed(1) + '% 至 ' + Math.max(...rates).toFixed(1) + '%'
}
function total(rows: Observation[]) {
  return rate(sum(rows, 'wins'), sum(rows, 'n'))
}
function cell(r: Observation) {
  return r.runner.toFixed(1) + '%'
}
export function report(rows: Observation[], { games, special, guard, seed }: Options) {
  const main = rows.filter((r) => r.strategy === 'base')
  const normal = main.filter((r) => r.scenario === 'full')
  const draft = normal.filter((r) => r.draft)
  const preset = normal.filter((r) => !r.draft)
  const page: string[] = []
  function line(...p: string[]) {
    page.push(...p, '')
  }
  function table(titles: string[], lines: Array<Array<string | number>>) {
    line(
      '| ' + titles.join(' | ') + ' |',
      '|---|' + '---:|'.repeat(titles.length - 1),
      ...lines.map((row) => '| ' + row.join(' | ') + ' |'),
    )
  }
  function series(name: string) {
    return rows.filter((r) => r.strategy === name && r.scenario === 'full')
  }
  function get(city: string, scenario = 'full', draft = true, strategy = 'base') {
    return rows.find(
      (r) => r.map === city && r.scenario === scenario && r.draft === draft && r.strategy === strategy,
    )!
  }
  const full = (fn: (r: Observation, m: string) => Array<string | number>) =>
    fullMaps.map(({ name }) => fn(get(name), name))
  line(
    '# 平衡验证',
    '本轮共 ' +
      count(sum(rows, 'n')) +
      ' 局。其中 ' +
      count(sum(main, 'n')) +
      ' 局为正常追捕，另有 ' +
      count(sum(rows, 'n') - sum(main, 'n')) +
      ' 局检验守出口的收益。所有胜率按结算阵营统计，标准阵容中的三名逃方至少要撤离两名。',
  )
  line(
    '全网追逃的推荐阵容逃方总胜率为 ' +
      total(preset) +
      '，各城市在 ' +
      range(preset) +
      ' 之间。随机阵容总胜率为 ' +
      total(draft) +
      '，各城市在 ' +
      range(draft) +
      ' 之间。',
  )
  line(
    '## 如何读这些数字',
    '每名角色由一位独立程序代理操作。决策只能读取自己可见的信息，追方先各自探测再走。同一规则引擎负责浏览器对局和模拟。推荐阵容使用各城市预设角色与技能。随机阵容双方分别无放回抽取角色，再为每席等概率选择一个可用主动技能。',
  )
  line(
    '这里衡量的是当前程序策略之间的胜率，真人打法、针对性选角、熟练配合和手动改参都可能改变结果。另一组[逐席子智能体实战](playtest.md)单独统计。[扩展前基线](baseline.md)记录较早规则。',
  )
  line(
    '## 全网追逃',
    '每种阵容每城 ' +
      count(games) +
      ' 局。区间为单组逃方胜率的 95% Wilson 区间，未对多重比较做校正。最后四列为随机阵容按实际撤离人数分组的局数。',
  )
  table(
    ['城市', '推荐', '区间 %', '随机', '区间 %', '0 人', '1 人', '2 人', '3 人'],
    full((r, m) => {
      const p = get(m, 'full', false)
      return [m, cell(p), p.ci95, cell(r), r.ci95, ...r.completed]
    }),
  )
  line(
    '## 局长与节奏',
    '以下按全网随机阵容统计。首轮被捕和两轮被捕按逃方人数计算。速结为前两轮结束的对局比例，超时为回合耗尽还有逃方在场的比例。P90 为至少九成对局能结束的轮数。',
  )
  table(
    [
      '城市',
      '均轮数',
      'P90',
      '首轮被捕 %',
      '两轮被捕 %',
      '两轮撤离 %',
      '速结 %',
      '超时 %',
      '有效行动轮数 / 逃方',
    ],
    full((r) => [
      r.map,
      r.avg,
      r.p90,
      r.firstLoss,
      r.lossByTwo,
      r.escapeByTwo,
      r.early,
      r.timeout,
      r.activeRounds,
    ]),
  )
  line('下表为每局均值。途中换线统计实际越过第一个换乘站的行程次数，含起步换线的单段行程不计。')
  table(
    ['城市', '行动', '途中换线', '探测', '目标锁定', '技能', '用牌', '机会点'],
    full((r) => [r.map, r.avgMoves, r.changes, r.probes, r.locks, r.skills, r.cards, r.finds]),
  )
  line(
    '## 探测后能知道什么',
    '全网随机阵容。每次探测后对每名仍在场的逃方做一次检查。已知指近距离锁定或其他效果已公开位置。唯一候选还包括队友线索交叉后只能在一站的情况。隐身列只统计处于隐身状态的目标。每条检查都验证候选中有真实位置，未将检查结果交给决策代理。',
    '首席与末席面对的在场人数可能不同。隐身时机由角色选择，各列的差距无法单独证明隐身的因果效果。',
  )
  table(
    ['城市', '核对次数', '首席唯一', '末席已知', '末席唯一', '末席隐身唯一'],
    full((r) => {
      const first = r.sensors[0],
        last = r.sensors.at(-1)!
      return [
        r.map,
        count(r.sensors.reduce((n, z) => n + z.reports, 0)),
        rate(first.unique, first.reports),
        rate(last.known, last.reports),
        rate(last.unique, last.reports),
        rate(last.inferredVeiled, last.veiled),
      ]
    }),
  )
  line(
    '## 赛制交叉验证',
    '每格依次为推荐阵容和随机阵容的逃方胜率，特殊赛制每种阵容每城 ' +
      count(special) +
      ' 局。各赛制使用独立的开局距离、人数、骰面、探测半径和出口数量参数。',
  )
  const extra = modeIds.slice(1)
  table(
    ['城市', ...extra.map((k) => modes[k].name)],
    full((r, m) => [m, ...extra.map((k) => cell(get(m, k, false)) + ' / ' + cell(get(m, k)))]),
  )
  table(
    ['赛制', '推荐合计', '推荐范围', '随机合计', '随机范围'],
    modeIds.map((k) => {
      const a = main.filter((r) => r.scenario === k && !r.draft)
      const b = main.filter((r) => r.scenario === k && r.draft)
      return [modes[k].name, total(a), range(a), total(b), range(b)]
    }),
  )
  line(
    '## 谁在乘坐星环',
    '星环专列随机阵容，按阵营分别统计至少搭乘一次的对局比例，以及该阵营每局有几次行动实际乘坐了星环。必须乘车跨过至少一站。途经换乘站、只换站台或途中抓到人而没进入星环均不计入。',
  )
  table(
    ['城市', '逃方搭乘局占比', '追方搭乘局占比', '逃方次 / 局', '追方次 / 局'],
    full((_, city) => {
      const {
        orbital: { runner, hunter },
        n,
      } = get(city, 'orbit')
      return [city, rate(runner.games, n), rate(hunter.games, n), avg(runner.rides, n), avg(hunter.rides, n)]
    }),
  )
  line(
    '## 固守反例',
    '全网随机阵容，每城每种守法 ' +
      count(guard) +
      ' 局。就近把守让每位追方走向距自己较近的不同出口。优先堵近路先选出离中心出生区最近的若干出口，再分配给各个追方。两种策略都保留探测、技能和用牌，抵达后停止移动。下表仍为逃方胜率，数值越高，固定守点的效果越差。',
  )
  table(
    ['城市', '机动追捕', '就近把守', '优先堵近路'],
    [
      ...full((r, m) => [
        m,
        cell(r),
        cell(get(m, 'full', true, 'guard')),
        cell(get(m, 'full', true, 'central')),
      ]),
      ['全网合计', total(draft), total(series('guard')), total(series('central'))],
    ],
  )
  const allGuards = rows.some((r) => r.scenario !== 'full' && r.strategy === 'guard')
  if (allGuards) {
    line('特殊赛制也进行了同样的检验。各格依次为就近把守和优先堵近路时，随机阵容的逃方胜率。')
    table(
      ['城市', ...extra.map((k) => modes[k].name)],
      full((_, m) => [
        m,
        ...extra.map((k) => cell(get(m, k, true, 'guard')) + ' / ' + cell(get(m, k, true, 'central'))),
      ]),
    )
  }
  line(
    '## 角色表现',
    '以下只汇总全网随机阵容。随队胜率以角色所在阵营为准。个人数据是逃方撤离率或追方每局抓获人数。不同地图、座次、队友和角色风格会影响结果，关联强弱不等同于单一技能的因果效果。',
  )
  table(
    ['角色', '阵营', '组织', '出场', '随队胜率', '个人数据', '每局技能'],
    Object.entries(roles).map(([id, r]) => {
      const u = merge(draft, 'roster', id),
        runner = r.side === 'runner'
      return [
        r.name,
        runner ? '逃' : '追',
        organizations[r.org].name,
        count(u.n),
        rate(u.wins, u.n),
        runner ? rate(u.escaped, u.n) : avg(u.catches, u.n),
        avg(u.used, u.n),
      ]
    }),
  )
  line('## 组织联动', '以席位为单位统计与下一席的组织组合。双向组合同名，同局中的多个联动席位相关。')
  table(
    ['联动', '搭档', '席位数', '随队胜率'],
    links.map((l) => {
      const x = merge(draft, 'pairs', [...l.orgs].sort().join('+'))
      return [l.name, linkNames(l), count(x.n), rate(x.wins, x.n)]
    }),
  )
  line('## 内容覆盖', '统计全网随机阵容中实际使用过的内容。道具按打出计数，抉择事件按做出选择计数。')
  const used = Object.keys(cards).filter((k) => draft.some((r) => r.plays[k])).length
  const chosen = stories.filter((s) => draft.some((r) => r.stories[s.id])).length
  const activated = Object.keys(abilities).filter((k) => draft.some((r) => r.techniques[k]?.uses)).length
  table(
    ['类别', '触发过', '总数'],
    [
      ['技能', activated, Object.keys(abilities).length],
      ['道具', used, Object.keys(cards).length],
      ['抉择', chosen, stories.length],
      ['偶遇', events.filter((e) => draft.some((r) => r.events[e.id])).length, events.length],
      [
        '全城',
        Object.keys(incidents).filter((k) => draft.some((r) => r.incidents[k])).length,
        Object.keys(incidents).length,
      ],
    ],
  )
  line(
    ...openingReport(rows),
    '## 复现',
    '使用与当前报告同一次提交中的规则。工作进程仅返回计数，结束后不保留单局日志。可用 `--jobs 2` 减少并发。',
  )
  line(
    '```bash',
    'npm run balance -- --games ' +
      games +
      ' --special ' +
      special +
      ' --guard ' +
      guard +
      (allGuards ? ' --all-guards' : '') +
      ' --seed ' +
      seed +
      ' --report docs/balance.md',
    '```',
  )
  return page.join('\n')
}
