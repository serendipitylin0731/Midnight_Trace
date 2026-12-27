import { parseArgs } from 'node:util'
import { clearRouteCache } from '../src/game/ai'
import { batch } from './sample'
import { boards } from '../src/maps/catalog'
import type { Settings } from '../src/game/types'

const { values: args } = parseArgs({
  options: {
    map: { type: 'string', default: 'full' },
    games: { type: 'string', default: '500' },
    seed: { type: 'string', default: '20261228' },
    mode: { type: 'string', default: 'base' },
    settings: { type: 'string', default: '{}' },
    idle: { type: 'string' },
    draft: { type: 'boolean' },
    rules: { type: 'string', default: 'full' },
    json: { type: 'boolean' },
  },
})
const n = Number(args.games),
  seed = Number(args.seed),
  overrides = JSON.parse(args.settings) as Partial<Settings>
const selected = boards
  .filter(
    ({ mode, board: m }) =>
      (args.rules === 'all' || args.rules.split(',').includes(mode)) &&
      (args.map === 'full' ||
        args.map.split(',').some((v) => [m.name, m.id, m.id.split('-')[0]].includes(v))),
  )
  .map((e) => e.board)
if (
  !Number.isSafeInteger(n) ||
  n < 1 ||
  !Number.isSafeInteger(seed) ||
  !selected.length ||
  !['base', 'guard', 'central', 'all'].includes(args.mode)
)
  throw Error('参数无效，请查 README')
const result = selected.flatMap((m) => {
  const rows = (args.mode === 'all' ? ['base', 'guard', 'central'] : [args.mode]).map((arm) =>
    batch(m, { n, seed, strategy: arm, draft: args.draft, idle: args.idle, overrides }),
  )
  clearRouteCache(m)
  return rows
})
if (args.json) console.log(JSON.stringify(result))
else
  console.table(
    result.map(
      ({
        map,
        scenario,
        strategy,
        n,
        runner,
        hunter,
        draw,
        completed,
        escape,
        avg,
        p90,
        early,
        timeout,
        changes,
        skills,
        cards,
      }) => ({
        城市: map,
        赛制: scenario,
        策略: strategy,
        局数: n,
        逃方胜率: runner,
        平局: draw,
        追方胜率: hunter,
        撤离人数分布: completed.join('/'),
        个人撤离率: escape,
        轮数: avg,
        P90: p90,
        两轮结束: early,
        超时: timeout,
        途中换线: changes,
        主动技能: skills,
        用牌: cards,
      }),
    ),
  )
