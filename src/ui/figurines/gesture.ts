import { MathUtils } from 'three'
import type { V } from './tubes'

// Hand targets are displacements from the illustrated grip, in centimetres,
// followed by the wrist's roll, pitch and yaw in degrees. Right is anatomical.
export type Cue = [x: number, y: number, z: number, roll?: number, pitch?: number, yaw?: number]
type Rhythm = 'show' | 'sweep' | 'salute' | 'toss' | 'jab' | 'read' | 'beat' | 'sight' | 'wave'
export interface Action {
  label: string
  duration: number
  rhythm: Rhythm
  body: V
  head: V
  right: Cue
  left: Cue
}
const rest: Cue = [0, 0, 0]
function act(
  label: string,
  duration: number,
  rhythm: Rhythm,
  body: V,
  head: V,
  right: Cue,
  left: Cue = rest,
): Action {
  return { label, duration, rhythm, body, head, right, left }
}
// The hands stay parallel for a two-handed grip. Turns come from the waist.
function cradle(label: string, duration: number, rhythm: Rhythm, body: V, head: V, hands: Cue) {
  return act(label, duration, rhythm, body, head, hands, hands)
}
export const actions: Record<string, Action> = {
  swift: act('亮出车票', 2.25, 'show', [-5, 8, 3], [5, 7, -4], [-6, 17, 7, -24, -8, -11]),
  guide: act('指引方向', 2.45, 'sweep', [-3, 10, 3], [-5, 10, 4], [-2, 7, 3, -8], [7, 4, 1, -13, -4, 6]),
  lucky: act('幸运节拍', 2.6, 'beat', [-3, -7, 5], [-5, -6, -8], [-7, 9, 5, 23], [1, 1, 0, -6]),
  medic: act('递出药箱', 2.35, 'show', [4, -6, -2], [9, -4, 5], [-8, 6, 3, -7], [-4, 18, 14, 5, -6]),
  scout: act('监听风声', 2.5, 'read', [3, -10, -3], [7, -11, 7], [-8, 4, 5], [-1, 1, 1, 9]),
  comet: act('起跑校时', 2.15, 'read', [6, 7, -3], [14, 9, -3], [-4, 4, -5], [-1, 14, 4, 12, -11]),
  skater: act('翻板致意', 2.35, 'sweep', [-6, -8, 4], [-5, -10, -3], [1, 13, 1, 9], [1, 13, 7, -33, 7, -9]),
  kite: act('抖线放飞', 2.55, 'wave', [-4, -5, 2], [-11, -6, 6], [-8, 15, 3, -21, -13], [4, 3, 4]),
  pilot: act('放飞侦察机', 2.95, 'toss', [-3, 8, 2], [-11, 9, 6], [-4, 3, 4], [1, 5, 5, -3]),
  ink: act('挥毫落笔', 2.6, 'sweep', [4, 5, -4], [12, 6, 3], [7, -9, 7, 24, 16], [-4, 6, 1, 2]),
  bridge: act('挥手示意', 2.2, 'wave', [-2, 6, -4], [-4, -7, 5], [-13, 6, 6, 18], [1, 5, 5]),
  compass: act('展开勘查', 2.55, 'read', [4, -8, 3], [11, -8, 4], [3, 12, 4, -14], [4, 15, 3, 21, -8]),
  ferry: act('高举船桨', 2.6, 'sweep', [-4, 11, 2], [-6, 12, -5], [-3, 3, 4], [6, 19, 8, -14, 6]),
  amber: act('细看吊坠', 2.75, 'read', [-3, -8, 2], [8, -11, -6], [-3, 4, 2], [-2, 12, 5, -5]),
  lark: act('举麦献唱', 2.7, 'beat', [-4, 7, 5], [-8, -6, 6], [-3, 17, 10, 13], [-8, 3, -4, 32, -4]),
  mint: act('举杯碰饮', 2.2, 'show', [-3, 6, -4], [-5, 5, 5], [-2, 12, 13, -9], [2, 6, 6]),
  dealer: act('抛掷骰子', 2.5, 'toss', [-4, 8, -3], [-7, 10, 6], [-5, 6, 4], [-13, 11, 1, 3]),
  bandage: act('检查绷带', 2.35, 'read', [4, -5, 3], [14, -6, -4], [-2, 20, 1, 12, -9], [-5, 2, 2, -7]),
  swallow: act('扬票出发', 2.1, 'sweep', [6, -7, -3], [-3, -6, -4], [-10, 10, 7, 29, -7], [1, 1, -6]),
  lamp: act('提灯引路', 2.6, 'show', [-4, 8, 3], [-6, 9, 3], [-2, 6, 4], [4, 21, 4, -4]),
  clock: act('核对怀表', 2.8, 'read', [3, 9, 2], [12, 11, -5], [4, 12, -4, -14, -16], [2, 5, 3]),
  moon: cradle('托起月光', 3.05, 'show', [-5, 7, -2], [8, 6, -5], [0, 27, 6]),
  rime: act('迎风遮雪', 2.4, 'sweep', [5, 7, -4], [6, 7, 4], [-3, 34, -5, -21, -14], [1, 6, 4]),
  crane: act('放飞纸鹤', 3.05, 'toss', [-4, 6, 4], [-10, 9, -6], [-4, 4, 4], [3, 8, 3, -4]),
  tide: act('举灯搜索', 2.7, 'sight', [4, -8, -4], [5, -7, 6], [6, 16, 10, 9, 6], [6, 3, 4]),
  hound: act('核验信号', 2.4, 'read', [4, -9, 2], [11, -9, -4], [-3, 6, 3], [-5, 13, 2, -12, -23]),
  dispatch: cradle('调度确认', 2.6, 'read', [3, -7, 2], [11, -8, 4], [1, 11, 3]),
  ace: act('赛前致意', 2.15, 'jab', [-4, 7, 3], [-5, 8, -4], [-7, 13, 11, -24, 4], [2, 8, 6, 6]),
  guard: act('警戒封锁', 2.5, 'sweep', [5, 9, -1], [-4, 11, 4], [-6, 11, 7], [8, 4, 12, -16, 4]),
  radar: act('信号定位', 2.7, 'sight', [1, -11, -2], [4, -10, 6], [4, 18, 0, -6], [-5, 9, 8, 12, -12]),
  lynx: act('举镜侦察', 2.9, 'sight', [-5, 9, -3], [-3, 8, 5], [4, 41, -1, -4, -6], [4, 6, 2]),
  ram: act('左右直拳', 2.1, 'jab', [7, 10, -6], [-2, -8, 4], [6, 4, 24, 10], [1, 5, 20, -10]),
  vanguard: act('挥棒放行', 2.35, 'sweep', [-6, -9, 2], [-4, 6, -3], [-4, 7, 4], [6, 21, 5, 26, 5]),
  falcon: act('前哨手势', 2.05, 'jab', [4, 9, 3], [-4, 8, -5], [-2, 4, -3], [-5, 13, 14, 16]),
  matrix: cradle('演算校准', 2.7, 'sight', [-3, -7, 3], [7, 6, -3], [-2, 13, 6]),
  helm: act('舰长致礼', 2.5, 'salute', [-3, -7, -2], [6, -7, -2], [-11, -20, 11, 33, -15], [1, 3, 4]),
  sleeper: act('巡夜探照', 2.95, 'sight', [3, 8, 3], [-4, 10, -5], [1, 33, 15, 7], [-1, 7, 4]),
  engineer: act('扳手紧固', 2.45, 'beat', [5, 9, -4], [7, 10, -4], [-5, 5, 8], [5, 3, 9, 29, -6]),
  judge: act('落槌裁决', 2.25, 'jab', [5, 8, -4], [8, 5, 3], [-18, 8, 3, 18], [-1, 6, 3, 6]),
  fox: act('折扇掩面', 2.75, 'wave', [-3, 6, 5], [-4, 9, -6], [4, 17, 4, -21, 4], [-1, 5, 3]),
  doctor: act('查验试剂', 2.7, 'read', [-3, 6, 4], [6, 8, -6], [4, 10, 1, -8, -9], [1, 5, 2]),
  heart: act('红桃亮牌', 2.55, 'wave', [-3, 8, -2], [-5, 9, -6], [-3, 11, 4], [6, 9, 9, -22, 8]),
  bastion: act('立盾掩护', 2.2, 'show', [6, -10, 3], [-2, -8, -4], [0, 6, 8], [-7, 9, 13, 7, -4]),
  copper: cradle('巡检读数', 2.5, 'read', [5, -8, -3], [13, 6, 2], [-1, 10, 4]),
  flame: act('抬管接应', 2.4, 'sweep', [4, -7, -2], [4, -7, 4], [-4, 8, 14, 27, -9], [1, 6, 2]),
  outpost: act('哨站呼叫', 2.35, 'read', [2, 6, -3], [8, 7, -4], [6, 4, -2, -7, -14], [4, 6, 5]),
  infra: act('夜视调焦', 2.8, 'sight', [2, 10, -4], [3, 10, 4], [-1, 2, 0, 11], [-4, 24, 13, 9, -6]),
  nova: act('点亮星芒', 2.85, 'toss', [-4, 6, 5], [-8, 10, -7], [-4, 7, 6], [8, 13, 4, 4]),
  sonar: act('侧耳辨声', 2.6, 'sight', [3, 8, -5], [5, 10, 8], [0, 12, 0, 6], [-1, 1, 0, 8]),
  lens: cradle('举机定格', 2.8, 'sight', [-3, -6, 2], [4, -6, 3], [0, 32, -7]),
  courier: act('夜行递票', 2.2, 'show', [5, 7, -3], [5, 9, -3], [-4, 11, 14, 17], [2, 4, 2]),
  sunrise: act('迎光检票', 2.6, 'read', [-4, -6, 4], [-5, -7, 6], [-2, 18, 4, -19], [1, 8, 5]),
  tracker: act('赤隼敬礼', 2.35, 'salute', [-3, 8, 3], [6, 7, 2], [-2, 3, 3], [13, -17, 13, -32, -13]),
  violet: act('霓虹联络', 2.55, 'read', [4, -7, -2], [9, -8, 6], [-2, 2, 1, -8], [-8, 29, 5, 12, -18]),
  'skin-lucky': act('游园招手', 2.4, 'wave', [-2, 7, 6], [-6, 8, -6], [-14, 11, 5, 20], [6, 6, 6, -8]),
  'skin-scout': act('雪线眺望', 2.9, 'sight', [4, -8, -3], [-4, -9, -2], [-7, 2, 6, 11], [1, 10, 5]),
  'skin-ace': act('午夜出牌', 2.15, 'jab', [4, 8, -4], [4, 7, 6], [-5, 4, 3], [-1, 4, 23, -17, 9]),
  'skin-nova': act('星轨推演', 3.15, 'show', [-3, -8, 2], [-4, -7, 5], [-2, 7, 6, 2, 1, -7], [1, 3, 1, -4]),
  'skin-mint': act('举叶迎光', 2.65, 'sight', [-3, 5, 4], [-7, 4, -3], [-1, 4, 3, 4], [6, 8, 7, -14]),
  'skin-clock': act('挥旗起跑', 2.12, 'sweep', [6, -5, -6], [5, -9, 1], [-13, 15, 6, -61], [1, 3, 2]),
  'skin-dealer': act('飞马将军', 2.55, 'jab', [7, 8, -4], [6, 4, -2], [2, -10, 5, -9], [-2, 3, 1, 3]),
  'skin-lens': act('迎光显影', 2.8, 'sight', [-3, -6, 4], [-6, -8, 3], [-5, 9, 4, 14, -8], [2, 1, 2, 1]),
  'skin-engineer': cradle('机车试展', 3.05, 'show', [-4, 7, 0], [4, 8, 2], [4, 5, 5]),
  'skin-radar': act(
    '海雾致意',
    2.55,
    'salute',
    [-3, -7, 3],
    [5, -8, -5],
    [-15, -19, 10, 35, -12],
    [2, 10, 4],
  ),
  'skin-crane': act('金鹤呈祥', 3.1, 'toss', [-4, 5, 3], [-9, 9, 3], [-5, 6, 5, 14], [-3, 11, 7, 2, -6]),
  'skin-guide': act(
    '醒狮拜年',
    2.5,
    'beat',
    [7, -11, 4],
    [-3, -5, 4],
    [-4, 9, 2, 15],
    [1, 16, 7, -12, 6, -4],
  ),
  'skin-ink': act('落笔生春', 2.9, 'sweep', [4, 8, -3], [6, 8, 3], [14, -4, 10, 31, 4], [-6, 7, 3, 4]),
  'skin-fox': act('绛灯照路', 3.05, 'sight', [-1, -9, -3], [5, -4, 2], [-1, 16, 5, 3, 5], [8, 7, 6, 12]),
  'skin-copper': act('擂鼓迎岁', 2.45, 'beat', [4, 2, -5], [9, -4, -3], [13, -28, -3, -80], [-1, 1, -8, 19]),
  'skin-dispatch': act('整点授时', 2.7, 'read', [5, -8, 3], [7, -8, -4], [5, 11, 3, 5, -10], [0, -2, 3, -6]),
}

// A lead-in, an accented motion and a longer release. All tracks settle
// with zero velocity; posing at an arbitrary clock time is deterministic.
const step = MathUtils.smoothstep
function pulse(t: number, a: number, b: number, c: number, d: number) {
  return step(t, a, b) * (1 - step(t, c, d))
}
export function timing(id: string) {
  const action = actions[id]
  const { duration } = action
  const seed = Array.from(id).reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 997, 0) / 997
  const period = duration + 4 + 2.4 * seed
  const delay = 0.74 + seed * 0.56
  function auto(t: number) {
    return (t - delay) % period
  }
  return { action, auto, seed }
}
export function timeline(id: string) {
  const { action, auto, seed } = timing(id)
  const { rhythm, duration } = action
  const motion = { body: 0, head: 0, reach: 0, other: 0, twist: 0, flight: 0, arc: 0, follow: 0 }
  function sample(seconds: number, scale: number) {
    const t = MathUtils.clamp(seconds / duration, 0, 1)
    const lift = pulse(t, 0.09, 0.38, 0.61, 1)
    const beat = pulse(t, 0.04, 0.23, 0.24, 0.45)
    const echo = pulse(t, 0.44, 0.59, 0.61, 0.79)
    const check = rhythm === 'read'
    const sweep = rhythm === 'sight' || rhythm === 'sweep'
    const flick = rhythm === 'wave' || rhythm === 'beat'
    const hit = rhythm === 'jab'
    const launch = rhythm === 'toss'
    const salute = rhythm === 'salute'
    const nod = pulse(t, 0, 0.3, 0.63, 0.94)
    const scan = sweep ? 2 * step(t, 0.34, 0.71) - 1 : 1
    const swing = Math.sin((t - 0.24) * Math.PI * 5.4)
    const cast = launch
      ? pulse(t, 0.17, 0.31, 0.32, 0.5) + pulse(t, 0.68, 0.77, 0.8, 0.99) * 0.48 - 0.32 * beat
      : 0
    motion.head = scale * (check ? pulse(t, 0.16, 0.49, 0.67, 1) : nod * (salute ? 1 - 1.42 * beat : scan))
    motion.body = scale * (sweep ? lift * scan : hit ? 0.92 * beat - 0.86 * echo : lift)
    const hand = hit
      ? beat + echo
      : launch
        ? cast
        : salute
          ? beat * 0.63 + pulse(t, 0.64, 0.8, 0.82, 1)
          : lift * (flick ? 0.78 + 0.22 * swing : 1) - 0.11 * beat
    motion.reach = scale * hand
    motion.other = scale * (id === 'ram' ? echo : hand)
    if (id === 'ram') motion.reach = scale * beat
    motion.arc = scale * (sweep ? lift * scan : flick ? lift * swing : check ? echo : 0)
    motion.twist = scale * (flick ? lift * swing : hand)
    if (id === 'skin-copper') {
      // Alternate stick contacts on the tilted drumhead with a short recoil.
      motion.reach = scale * (pulse(t, 0.08, 0.22, 0.23, 0.42) + pulse(t, 0.55, 0.7, 0.71, 0.94))
      motion.other = scale * (pulse(t, 0.32, 0.43, 0.44, 0.57) + pulse(t, 0.71, 0.82, 0.83, 0.98))
    }
    // Hovering accessories ease gently into and out of flight.
    const air = launch ? step(t, 0.28, 0.78) : 0
    motion.flight = 4 * air * (1 - air) * scale
    motion.follow = air === 1 ? 0 : air
    return motion
  }
  return { action, auto, sample, seed }
}
