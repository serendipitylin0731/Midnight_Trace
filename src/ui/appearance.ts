import { roles } from '../game/roles'

// Lighting and materials are personal to the operative. Team identity is
// painted separately, on the insignia and the rim of the miniature base.
type Palette = [name: string, coat: number, trim: number, light: number, focus?: number, top?: number]
// Width in units of the square avatar. Some poses, in particular the
// full-length skater, include more of the character in the same canvas.
const framing: Record<string, number> = {
  guide: 1.84,
  bridge: 1.88,
  lark: 1.74,
  matrix: 1.97,
  lamp: 1.91,
  copper: 1.78,
  skater: 2.36,
  outpost: 1.82,
  radar: 1.73,
  amber: 1.68,
  doctor: 1.78,
  sonar: 1.77,
  pilot: 1.72,
  engineer: 1.74,
  judge: 1.82,
  lens: 1.7,
  heart: 1.7,
  fox: 1.65,
  tide: 1.96,
  courier: 1.68,
  sunrise: 1.84,
  'skin-ace': 1.8,
  'skin-crane': 1.84,
  'skin-guide': 1.88,
  'skin-ink': 1.94,
  'skin-fox': 1.77,
  'skin-copper': 1.86,
  'skin-dispatch': 1.96,
}
const signatures: Record<string, Palette> = {
  swift: ['蓝调快递', 0x244ab6, 0x171343, 0xffab3d, 35, 9],
  guide: ['信号公路', 0x2754ba, 0xffc835, 0x76c2ff, 39],
  lucky: ['汽水节拍', 0xdf4681, 0x563d97, 0xff95ca, 48, 3],
  medic: ['远航救援', 0xeaf5ff, 0x234fbd, 0x67b4ff, 62, 4],
  scout: ['月下访客', 0x6546a2, 0x291a53, 0xffdf58, 33, 11],
  comet: ['赤道快车', 0xd8491c, 0x882623, 0xffaa43, 36, 9],
  skater: ['街头滑轨', 0x047691, 0x2e215f, 0xb8f75d, 69],
  kite: ['晴空来信', 0x76beea, 0x256bbc, 0xffe282, 51],
  pilot: ['云端起降', 0xeee0c5, 0x24605f, 0x4ce1d2, 38],
  ink: ['水墨行旅', 0x18263b, 0x929bac, 0xbbdec9, 51, 5],
  bridge: ['桥上日落', 0x227275, 0x994818, 0xffbc59, 51],
  compass: ['北向微光', 0xac492d, 0x552f28, 0xffce78, 61],
  ferry: ['深水航道', 0x17539b, 0xd59528, 0x77d1ff, 40],
  amber: ['琥珀糖衣', 0x7b3825, 0xed9129, 0xffca5c, 45],
  lark: ['晴雨和声', 0x3e409d, 0x18769b, 0x51dfef, 49],
  mint: ['果园午后', 0xcbefdb, 0x188e65, 0xff99aa, 41],
  dealer: ['花色魔术', 0xf1e4cd, 0x522c4b, 0xe4ac4c, 61],
  bandage: ['春日急救', 0x598e45, 0xeee7d2, 0xb7ec6c, 57, 3],
  swallow: ['燕尾掠影', 0x373174, 0x8a71cb, 0xd6bdff, 37, 3],
  lamp: ['暖灯守望', 0xf6a453, 0x315247, 0xffdd8f, 52],
  clock: ['八点一刻', 0x653823, 0x218987, 0xffb65e, 40],
  moon: ['朔月潮汐', 0x2c305d, 0xb991ef, 0xd2c8ff, 49],
  rime: ['冰川足迹', 0xd4eaff, 0x5d87ad, 0x8fd2ff, 55, 7],
  crane: ['折纸春风', 0xa67ac9, 0xd86696, 0xffc3ed, 57],
  tide: ['潮汐暗涌', 0x103857, 0x167b81, 0x82eee8, 74, 26],
  hound: ['极昼追缉', 0xf3eee8, 0x222441, 0xf9f24b, 66, 5],
  dispatch: ['午间播报', 0xe1cfaa, 0x1d633f, 0x99ddaa, 60],
  ace: ['蓝焰超频', 0x2255bf, 0xf3f6ff, 0xff9d58, 33, 4],
  guard: ['重装巡线', 0x555d2b, 0x5f4824, 0xffc959, 47],
  radar: ['暮光测绘', 0x743773, 0xd38aad, 0xff99d0, 51],
  lynx: ['林间观测', 0x34624f, 0x293e46, 0xc5e888, 38, 4],
  ram: ['炽热擂台', 0x692839, 0x302334, 0xfd784f, 49],
  vanguard: ['沙砾疾行', 0xc88731, 0x763a23, 0xffda70, 62, 7],
  falcon: ['天穹截击', 0x263858, 0x406cc4, 0x6ed7ff, 33, 21],
  matrix: ['矩阵脉冲', 0x4e417e, 0x282045, 0xaa9afe, 47],
  helm: ['海风引航', 0x214e69, 0xb2904a, 0xffcd6e, 41],
  sleeper: ['灰轨检修', 0x637183, 0x344654, 0xbfe5ff, 40],
  engineer: ['齿轮工坊', 0xb4691e, 0x335462, 0xffcc52, 48],
  judge: ['庭审余音', 0x48303f, 0x732c44, 0xeac984, 44],
  fox: ['狐火巡游', 0xecddca, 0xb94722, 0xff8454, 60, 2],
  doctor: ['无菌光谱', 0xe8e7fd, 0x5d51a7, 0xc8acff, 51],
  heart: ['玫瑰假面', 0x982d66, 0x372441, 0xff8fbc, 65],
  bastion: ['极地屏障', 0xe2e5ea, 0x33415b, 0x7ccaff, 65],
  copper: ['铜城钟声', 0xa65c30, 0x1c525d, 0xffbb75, 40],
  flame: ['火场逆行', 0xc84122, 0x482335, 0xff9629, 49],
  outpost: ['远野警戒', 0x768148, 0x364831, 0xfbe09c, 36],
  infra: ['深夜热源', 0x402557, 0xd33d75, 0xff74a5, 63, 6],
  nova: ['星辰剧场', 0x59449b, 0xb483e0, 0xf3c6ff, 64, 4],
  sonar: ['海底回响', 0x2c5f9d, 0xd3f2fa, 0x5ce8ff, 52],
  lens: ['暗房记忆', 0x724051, 0x372941, 0xffc0a3, 63],
}
export const editions: Record<string, [role: string, ...Palette]> = {
  courier: ['swift', '夜行信使', 0x165c55, 0x101c31, 0x46f5d4],
  tracker: ['hound', '赤隼特勤', 0xc32b46, 0x361d38, 0xff6379, 57],
  sunrise: ['swift', '破晓特快', 0xffbe33, 0x392239, 0xffe18b, 54],
  violet: ['hound', '霓虹夜巡', 0x7633b5, 0x161842, 0xe499ff, 42],
  'skin-lucky': ['lucky', '灯火游园', 0xe64624, 0x6d1725, 0xffd575, 44],
  'skin-scout': ['scout', '雪线潜行', 0xe3f3ff, 0xff7832, 0x51edff, 45],
  'skin-ace': ['ace', '午夜牌局', 0x6a1635, 0x1f1937, 0xff909b, 44],
  'skin-radar': ['radar', '海雾领航', 0xf3e1bd, 0x1a2350, 0xffc76e, 42],
  'skin-crane': ['crane', '鹤衔春', 0xb81931, 0x074451, 0xffcd77, 57],
  'skin-guide': ['guide', '醒狮开道', 0xf8ae25, 0x272654, 0xffdf7c, 32],
  'skin-ink': ['ink', '金笔添春', 0x087059, 0xffedcd, 0x75ffd2, 47],
  'skin-fox': ['fox', '绛灯藏影', 0x612c8e, 0x26133e, 0xff9bdf, 31],
  'skin-copper': ['copper', '鼓震千门', 0x251c26, 0xb8202b, 0xff9259, 63],
  'skin-dispatch': ['dispatch', '零点钟声', 0x2553a8, 0xf6f1dc, 0x98dcff, 45],
}
export const colorHex = (c: number) => '#' + c.toString(16).padStart(6, '0')
export type Worn = Record<string, string>
export function appearance(role: string, skin?: string) {
  const variant = skin && Object.hasOwn(editions, skin) && editions[skin][0] === role ? skin : undefined
  const [name, coat, trim, light, focus = 50, top = 0] = variant
    ? (editions[variant].slice(1) as Palette)
    : signatures[role]
  const base = 'agent-' + role
  return {
    role,
    variant,
    name,
    coat,
    trim,
    light,
    accent: colorHex(light),
    file: (variant ?? base) + '.webp',
    focus,
    width: framing[variant ?? role] ?? 1.53,
    top,
    side: roles[role].side,
  }
}
export type Look = ReturnType<typeof appearance>
