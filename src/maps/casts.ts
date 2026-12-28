import { roleIds, roles } from '../game/roles'
import type { Settings, Side } from '../game/types'

// Each roster is a starting suggestion. All characters remain available on
// every board. Extra names keep selections valid when a group adds seats.
const rosters: Record<string, [string, string]> = {
  shijiazhuang: ['swift tide lamp rime', 'sonar helm copper ace lens judge falcon'],
  xuzhou: ['guide ink swallow lucky', 'engineer radar ace matrix guard heart hound'],
  wuxi: ['skater ferry pilot crane', 'fox dispatch hound heart ram lynx nova'],
  nanning: ['bridge comet tide lamp', 'outpost lens sonar ace judge helm engineer'],
  nanchang: ['dealer clock mint lucky', 'dispatch vanguard infra bastion fox hound guard'],
  shanghai: ['swift guide crane lucky scout', 'hound dispatch ace falcon radar guard matrix'],
  guangzhou: ['scout compass medic kite', 'lens helm guard lynx doctor dispatch nova'],
  beijing: ['guide moon dealer amber', 'ace sonar engineer ram judge guard infra'],
  shenzhen: ['pilot ferry clock tide', 'lynx matrix nova bastion judge dispatch falcon'],
  chengdu: ['mint crane comet bandage', 'fox flame vanguard lens doctor guard dispatch'],
  chongqing: ['bridge lark swallow pilot', 'matrix outpost hound engineer radar copper lynx'],
  hangzhou: ['tide skater amber compass', 'nova heart lynx copper helm hound judge'],
  wuhan: ['lamp ink kite lark', 'helm radar judge outpost guard vanguard dispatch'],
  nanjing: ['rime bandage swift bridge', 'guard engineer sonar heart falcon copper lynx'],
  xian: ['crane clock dealer lucky', 'bastion ram fox ace infra vanguard engineer'],
  changsha: ['comet lucky rime skater', 'vanguard matrix copper infra heart hound sonar'],
  zhengzhou: ['compass lamp pilot ferry', 'judge sleeper radar guard lynx outpost flame'],
  suzhou: ['ink medic skater moon', 'heart helm bastion lens copper hound matrix'],
  tianjin: ['swallow ferry moon clock', 'copper infra doctor outpost ram ace helm'],
  qingdao: ['kite lark tide guide', 'falcon flame sonar dispatch judge heart fox'],
  ningbo: ['amber bridge bandage scout', 'doctor guard nova fox sleeper sonar hound'],
}
// Default skills are public and editable in the lobby. Unlisted seats
// keep their personal technique. These choices never change mid-match.
const kits: Record<string, NonNullable<Settings['abilities']>> = {
  guangzhou: { runner2: 'chart' },
  shenzhen: { runner1: 'rush' },
  chengdu: { runner2: 'assist', hunter2: 'wall' },
  chongqing: { runner2: 'pace', runner3: 'care', hunter2: 'assist' },
  hangzhou: { runner2: 'rush', runner3: 'assist' },
  xian: { runner1: 'assist', runner3: 'pace' },
  suzhou: { hunter2: 'tower' },
  qingdao: { runner1: 'assist', runner2: 'luck', hunter1: 'pace' },
  ningbo: { runner1: 'assist', runner3: 'pace' },
}
export function localCast(city: string): Pick<Settings, 'runnerRoles' | 'hunterRoles' | 'abilities'> {
  function pick(side: Side, extra: string) {
    const preferred = extra.split(' ')
    if (preferred.some((id) => roles[id]?.side !== side)) throw Error('无效的推荐角色 ' + city)
    return [...new Set([...preferred, ...roleIds(side)])]
  }
  const [r, h] = rosters[city]
  return { runnerRoles: pick('runner', r), hunterRoles: pick('hunter', h), abilities: { ...kits[city] } }
}
