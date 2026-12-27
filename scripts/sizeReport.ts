import { openingReport } from './openingReport'
import { boards } from '../src/maps/catalog'
import { teamSetup } from '../src/teamSizes'
import { roles } from '../src/game/roles'
import { abilities, equipped } from '../src/game/abilities'
import { deploymentZone } from '../src/game/setup'
import type { batch } from './sample'

type Row = ReturnType<typeof batch>

// Score is a descriptive statistic for balance checks. A draw remains
// a separate result throughout the game and in the win/draw/loss columns.
export function estimate(row: Pick<Row, 'wins' | 'draws' | 'n'>) {
  const { n, wins, draws } = row
  if (
    !Number.isSafeInteger(n) ||
    n < 1 ||
    wins + draws > n ||
    [wins, draws].some((x) => !Number.isInteger(x) || x < 0)
  )
    throw Error('无法计算分数，胜平负数据有误')
  const p = (wins + 0.5 * draws) / n
  const v = (wins + 0.25 * draws) / n - p * p
  const margin = n < 2 ? 1 : 1.96 * Math.sqrt(Math.max(0, v) / (n - 1))
  return { score: p, low: Math.max(0, p - margin), high: Math.min(1, p + margin) }
}

const pct = (share: number) => (share * 100).toFixed(1) + '%'
const rate = (row: Row) => pct(estimate(row).score)
const summary = (r: Row) => [r.wins, r.draws, r.n - r.draws - r.wins].map((n) => pct(n / r.n)).join(' / ')
const count = (n: number) => n.toLocaleString('en-US')

export function sizeReport(rows: Row[], options: { games: number; guard: number; seed: number }) {
  const { games, guard, seed } = options
  const cities = boards.filter((e) => e.mode === 'full')
  const lines = [
    '# 小队与大队对照',
    '',
    '仅针对全网追逃，标准队伍另见[全赛制复测](balance.md)。小队两人都撤离获胜，撤离一人打平。大队至少三人撤离获胜，撤离两人打平。所有对局都等到最后一人离场或到达轮数上限才结算。',
    '',
    '每个城市、每个规模分别用推荐阵容和随机选角配技各跑 ' +
      count(games) +
      ' 局。再用随机阵容测试两种守点策略，各 ' +
      count(guard) +
      ' 局。合计 ' +
      count(rows.reduce((n, r) => n + r.n, 0)) +
      ' 局。每一席由单独的程序角色按自身可见信息决策。所有测试采用公开固定参数，不根据胜负中途干预。',
    '',
    '胜、平、负均从逃方视角统计。为比较含平局的配置，另列逃方得分率，即胜率加上平局率的一半。50% 表示两方获胜次数相近。游戏实际结算仍单列平局。括号内是得分率的单组 95% 正态近似区间，使用每局得分的样本方差，未校正多重比较。百分比独立四舍五入。',
  ]
  for (const n of [2, 4] as const) {
    const title = n === 2 ? '小队' : '大队'
    const fields = (draft: boolean) => {
      const series = rows.filter(
        (r) => r.completed.length === n + 1 && r.strategy === 'base' && r.draft === draft,
      )
      if (series.length !== cities.length || series.some((r) => r.n !== games))
        throw Error('规模对照局数有误')
      const total = series.reduce(
        (sum, r) => ({ wins: sum.wins + r.wins, draws: sum.draws + r.draws, n: sum.n + r.n }),
        { wins: 0, draws: 0, n: 0 },
      )
      const score = series.map((r) => estimate(r).score)
      return (
        '得分率 ' +
        pct(estimate(total).score) +
        '，各城范围 ' +
        pct(Math.min(...score)) +
        '–' +
        pct(Math.max(...score)) +
        '，平局占 ' +
        pct(total.draws / total.n)
      )
    }
    lines.push(
      '',
      '## ' + title,
      '',
      '正常追捕时，推荐阵容' + fields(false) + '。随机阵容' + fields(true) + '。',
      '',
      '|城市|人数|骰面 逃 / 追|探测|出口|推荐 胜 / 平 / 负|得分率|随机 胜 / 平 / 负|得分率|',
      '|---|---:|---:|---:|---:|---|---|---|---|',
    )
    const alt = [
      '',
      '### ' + title + '的节奏与守点测试',
      '',
      '平均轮数、撤离人数分布和出口用量来自随机阵容的机动追踪组。分布从零人一直列到全员撤离。热门出口列出被使用最多的站和占全部成功撤离的比例。末三列是逃方得分率。守点时，追方各自前往不同的目标出口，到达后守住该站。就近守点以追方出生站为准，优先守中心近端则选择从逃方中心区最容易抵达的出口。',
      '',
      '|城市|平均轮数|实际撤离人数分布（局）|热门出口|机动追踪|就近守点|优先守中心近端|',
      '|---|---:|---|---|---:|---:|---:|',
    ]
    const lineups = [
      '',
      '<details><summary>展开' + title + '开局阵容和外围集结距离</summary>',
      '',
      '括号中列出替代专属主动的技能。距离以每座城市的首个中心站为原点。青岛大队采用更远的追方集结区。玩家自己修改后的阵容与技能不会随规模改变。',
      '',
      '|城市|追方距离|逃方|追方|',
      '|---|---|---|---|',
    ]
    const label = (row: Row) => {
      const { low, high } = estimate(row)
      return rate(row) + '（' + pct(low) + '–' + pct(high) + '）'
    }
    for (const { board } of cities) {
      const s = teamSetup(board, n)
      const zone = deploymentZone(board, s)!
      const lineup = (side: 'runner' | 'hunter') => {
        const order = side === 'runner' ? s.runnerRoles! : s.hunterRoles!
        return order
          .slice(0, side === 'runner' ? s.runners : s.hunters)
          .map((id, i) => {
            const a = equipped(id, s.abilities?.[side + (i + 1)])
            return roles[id].name + (a === id ? '' : '（' + abilities[a].name + '）')
          })
          .join('、')
      }
      lineups.push(
        '|' +
          [board.name, zone.min + '–' + zone.max + ' 站', lineup('runner'), lineup('hunter')].join('|') +
          '|',
      )
      const group = rows.filter((r) => r.id === board.id && r.completed.length === n + 1)
      const [suggested, draft, near, inner] = group
      if (
        group.length !== 4 ||
        suggested.draft ||
        !draft.draft ||
        !near.draft ||
        !inner.draft ||
        suggested.strategy !== 'base' ||
        draft.strategy !== 'base' ||
        near.n !== guard ||
        inner.n !== guard ||
        near.strategy !== 'guard' ||
        inner.strategy !== 'central'
      )
        throw Error('规模对照组不完整 ' + board.id + ' ' + n)
      lines.push(
        '|' +
          [
            board.name,
            s.runners + ' 对 ' + s.hunters,
            s.runnerDie + ' / ' + s.hunterDie,
            s.radius,
            s.gates,
            summary(suggested),
            label(suggested),
            summary(draft),
            label(draft),
          ].join('|') +
          '|',
      )
      const popular = Object.entries(draft.uses).sort((a, b) => b[1] - a[1])[0]
      const out = Object.values(draft.uses).reduce((a, b) => a + b, 0)
      alt.push(
        '|' +
          [
            board.name,
            draft.avg.toFixed(2),
            draft.completed.map(count).join(' / '),
            popular ? popular[0] + ' ' + pct(popular[1] / out) : '—',
            rate(draft),
            rate(near),
            rate(inner),
          ].join('|') +
          '|',
      )
    }
    lines.push(...alt, ...lineups, '', '</details>')
  }
  lines.push(
    '',
    ...openingReport(rows),
    '## 复现',
    '',
    '```sh',
    'npm run sizes -- --games ' +
      games +
      ' --guard ' +
      guard +
      ' --seed ' +
      seed +
      ' --report docs/sizes.md --resume',
    '```',
    '',
    '每张棋盘按小队、大队顺序，各有推荐、随机、就近、中心四组。从序号 320 起，种子串和步长见 [balance.ts](../scripts/balance.ts) 与 [sample.ts](../scripts/sample.ts)。这些测试用于比较规则对既定程序策略的影响，不能直接预测真人的表现。',
    '',
  )
  return lines.join('\n')
}
