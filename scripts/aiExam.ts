import { isDeepStrictEqual, parseArgs } from 'node:util'
import * as current from '../src/game/ai'
import { positions, type Position } from './tacticalCases'
import { baseline, priorPolicy } from './priorPolicy'

const { values } = parseArgs({ options: { compare: { type: 'boolean' }, verbose: { type: 'boolean' } } })
const before = values.compare ? (await priorPolicy()).ai : undefined
function check(ai: typeof current, test: Position) {
  const { state, accepts, twin } = test
  const seat = state.players[state.turn].id
  const agent = ai.createAgents(state)[seat]
  if (twin) {
    function intent(s: typeof state) {
      const x = ai.createAgents(s)[seat]
      return [x.chooseSkill(s), x.chooseCard(s), x.chooseScan(s), x.chooseMove(s)]
    }
    return { ok: isDeepStrictEqual(intent(state), intent(twin)), decision: '同等情报' }
  }
  const result = ai.takeTurn(state, agent)
  const p = result.next.players[state.turn]
  return {
    ok: accepts(result),
    decision: [p.station, ...(p.hand ?? []), p.stats.cards + '张', p.stats.skills + '技'].join('/'),
  }
}
const records = new Map<string, { cases: number; old: number; now: number }>()
let improved = 0,
  regressed = 0
for (const t of positions()) {
  const reference = before ? check(before, t) : undefined
  const result = check(current, t)
  const row = records.get(t.group) ?? { cases: 0, old: 0, now: 0 }
  row.cases++
  row.old += Number(reference?.ok ?? false)
  row.now += Number(result.ok)
  records.set(t.group, row)
  if (reference && reference.ok !== result.ok) {
    if (result.ok) improved++
    else regressed++
  }
  if (!result.ok || (values.verbose && reference && !reference.ok))
    console.log(
      result.ok ? '修复' : '未通过',
      t.group,
      t.name,
      reference ? reference.decision + ' → ' : '',
      result.decision,
    )
}
let total = 0,
  old = 0,
  now = 0
for (const [group, row] of records) {
  console.log(
    group,
    before ? baseline + ' ' + row.old + '/' + row.cases + ' → ' : '',
    row.now + '/' + row.cases,
  )
  total += row.cases
  old += row.old
  now += row.now
}
console.log(
  '固定决策',
  before ? old + '/' + total + ' → ' : '',
  now + '/' + total,
  before ? '改善 ' + improved + ' 退步 ' + regressed : '',
)
if (now !== total) process.exitCode = 1
