import type { Parcel } from './types'

export type Site = 'supply' | 'event' | 'choice' | 'market'
export const sites = {
  supply: {
    name: '补给站',
    symbol: '＋',
    color: '#54bbff',
    desc: '停靠抽一张专属或通用道具。手牌已满时触发随机事件。',
  },
  event: {
    name: '偶遇站',
    symbol: '?',
    color: '#b185ff',
    desc: '随机触发一次现场事件。可能有意外收获，也可能遇到麻烦。',
  },
  choice: {
    name: '岔路站',
    symbol: '◇',
    color: '#f4a65c',
    desc: '面对一个小故事，自己选择两种解决办法中的一种。',
  },
  market: {
    name: '交换站',
    symbol: '≡',
    color: '#64d9aa',
    desc: '两张道具择一，或放弃道具换下次 1 点。满手牌时替换最后一张。',
  },
} as const
export interface Reward extends Parcel {
  bad?: boolean
  alert?: boolean
  cover?: boolean
  lock?: number
  discard?: boolean
  takeShield?: boolean
  gift?: Parcel
  team?: Parcel
  delay?: number
  risk?: [Reward, Reward]
  vest?: boolean
}
export interface Event {
  id: string
  name: string
  desc: string
  bad: boolean
  effect: Reward
}
type Entry = [id: string, name: string, desc: string, effect: Reward]
const street: Entry[] = [
  ['express', '临时快车', '下次行动点 +2。', { bonus: 2 }],
  ['green', '绿灯放行', '下次行动点 +1。', { bonus: 1 }],
  ['vest', '应急物资', '补充护盾。已有护盾时改为下次行动点 +1。', { vest: true }],
  ['crowd', '客流高峰', '下次行动点 −1。', { bad: true, bonus: -1 }],
  ['delay', '列车晚点', '下次行动点 −2。', { bad: true, bonus: -2 }],
  ['alert', '站台广播', '暴露位置至下次行动。若已公开则下次 −1 点。', { bad: true, alert: true }],
  ['coupon', '遗落的车票', '下次首次付费换乘免费。', { savePass: 1 }],
  ['nightwatch', '守夜人', '下一名队友获得护盾和一张重掷卡。', { gift: { card: 'reroll', shield: true } }],
  ['pair', '双人座', '自己和下家下次行动点各 +1。', { bonus: 1, gift: { bonus: 1 } }],
  ['lift', '电梯直达', '下次免两次付费换乘。', { savePass: 2 }],
  ['street', '街头演出', '自己主动技能提前 1 轮，下家提前 2 轮。', { charge: 1, gift: { charge: 2 } }],
  [
    'thermos',
    '暖水壶',
    '全体在场队友及自己清除减速。自己获得护盾。',
    { team: { clean: true }, shield: true },
  ],
  ['black', '隧道熄灯', '夜渡盟隐身，巡轨署下次扫描增幅 +2。', { cover: true }],
  [
    'tunnel',
    '错层通道',
    '下次行动点 −1，补偿一次下次免费换乘。护盾可抵消整件事。',
    { bad: true, bonus: -1, savePass: 1 },
  ],
  ['snow', '信号积雪', '主动技能延后 1 轮。', { bad: true, lock: 1 }],
  ['reset', '应急充电', '主动技能提前 2 轮，另获得护盾。', { charge: 2, shield: true }],
  ['rush', '失物招领', '下家获得一张加速卡。', { gift: { card: 'boost' } }],
  ['swipe', '刷卡失败', '主动技能延后 1 轮，下次行动点 −1。', { bad: true, lock: 1, bonus: -1 }],
  ['junction', '调度支援', '本方全员下次免一次付费换乘。', { team: { savePass: 1 } }],
  ['delayline', '错发时刻表', '对方下一名行动者下次 −1 点。', { delay: 1 }],
  ['artist', '速写摊', '获得一张镜面骰。满手牌改为下次 +1 点。', { card: 'mirror' }],
  [
    'carnival',
    '街区嘉年华',
    '自己和下家各抽一张道具，手牌满时转为下次行动点。',
    { draw: 1, gift: { draw: 1 } },
  ],
  ['coil', '维护窗口', '主动技能延后 2 轮。', { bad: true, lock: 2 }],
  [
    'blessing',
    '车站猫咪',
    '获得一张时间储罐，下家下次免一次付费换乘。',
    { card: 'wallet', gift: { savePass: 1 } },
  ],
]
export const events: Event[] = street.map(([id, name, desc, effect]) => ({
  id,
  name,
  desc,
  effect,
  bad: !!effect.bad,
}))
export interface Option {
  label: string
  desc: string
  effect: Reward
}
export interface Story {
  id: string
  name: string
  scene: string
  options: Option[]
}
type Branch = [string, string, Reward]
type Twist = [string, string, string, Branch, Branch]
const scenes: Twist[] = [
  [
    'last',
    '关门铃',
    '最后一节车厢的门还开着。要冲过去吗？',
    ['赶车', '下次 +2 点，技能延后 1 轮。', { bonus: 2, lock: 1 }],
    ['等下一班', '下次免一次换乘，获得护盾。', { savePass: 1, shield: true }],
  ],
  [
    'bouquet',
    '天桥花店',
    '店主认出你的袖标，问你花束送给谁。',
    ['转交伙伴', '下家下次 +2 点。', { gift: { bonus: 2 } }],
    ['留给自己', '给自己补盾，技能提前 1 轮。', { shield: true, charge: 1 }],
  ],
  [
    'teapot',
    '旧茶摊',
    '老板递过来两只保温杯，杯底各压着一张票。',
    ['热茶', '下次 +1 点并清除减速。', { clean: true, bonus: 1 }],
    ['冰茶', '获得一张重掷卡。技能提前 1 轮。', { card: 'reroll', charge: 1 }],
  ],
  [
    'turnstile',
    '坏掉的闸机',
    '维修员还要一会儿才到，栏杆边却有一扇小门。',
    ['钻过去', '一半概率下次 +3 点，否则下次 −1 点。', { risk: [{ bonus: 3 }, { bonus: -1, bad: true }] }],
    ['等维修', '获得一张万能月票。', { card: 'wild' }],
  ],
  [
    'longway',
    '出口的风',
    '一条老式通道在地图上没有名字。',
    ['进风道', '夜渡盟隐身，巡轨署下次扫描增幅 +2。', { cover: true }],
    ['过天桥', '下次免两次换乘。', { savePass: 2 }],
  ],
  [
    'press',
    '晚报记者',
    '记者想为你拍一张头版照片。',
    ['配合拍摄', '暴露或已公开扣 1 点，得到一张加速卡。', { alert: true, card: 'boost' }],
    ['悄悄离场', '技能提前 1 轮，下家获得换乘卡。', { charge: 1, gift: { card: 'transfer' } }],
  ],
  [
    'machine',
    '盲盒机器',
    '机器里只剩两个盒子，其中一个装了稀有补给。',
    ['摇一摇', '一半概率抽两张牌，否则技能延后 1 轮。', { risk: [{ draw: 2 }, { lock: 1, bad: true }] }],
    ['买固定款', '获得一张滑行扶梯。', { card: 'escalator' }],
  ],
  [
    'sprinkler',
    '水雾漫开',
    '站台边的喷雾把地砖打湿了一片。',
    ['走到水雾里', '夜渡盟隐身或巡轨署下次扫描增幅 +2，另获得护盾。', { cover: true, shield: true }],
    ['绕行', '下家也能用的联程通票一张。', { card: 'bus' }],
  ],
  [
    'out',
    '共享电源',
    '剩下的电量只够充一件装备。',
    ['激活技能', '主动技能提前 2 轮。', { charge: 2 }],
    ['带走电池', '获得一张蓄电池，便于以后使用。', { card: 'spark' }],
  ],
  [
    'kits',
    '储物柜',
    '寄存条上有两个号码，钥匙只能用一次。',
    ['开红柜', '获得黏胶轨枕，另给下家护盾。', { card: 'snare', gift: { shield: true } }],
    ['开蓝柜', '获得维修小站，下次免一次换乘。', { card: 'shelter', savePass: 1 }],
  ],
  [
    'radios',
    '对讲机',
    '队友在问，接下来的路线该怎么走。',
    ['约定接驳', '全体下次免一次付费换乘。', { team: { savePass: 1 } }],
    ['各自行动', '下次行动点 +2。', { bonus: 2 }],
  ],
  [
    'breakfast',
    '清晨面包车',
    '收摊前还剩两份不同的套餐。',
    ['带两份', '自己下次 +1 点，下家获得护盾。', { bonus: 1, gift: { shield: true } }],
    [
      '换购物券',
      '自己获得随车取货，下家获得时间储罐。',
      { card: 'collector', draw: 0, gift: { card: 'wallet' } },
    ],
  ],
  [
    'ladder',
    '检修梯',
    '有人用粉笔在阶梯上写了一个数字。',
    ['爬上去', '一半概率技能提前 2 轮，否则得到一次免费换乘。', { risk: [{ charge: 2 }, { savePass: 1 }] }],
    ['走平地', '获得一张疾行用的越站特快。', { card: 'express' }],
  ],
  [
    'fare',
    '临期车票',
    '手里的票明天就要作废，窗口还可以改签。',
    [
      '换新票',
      '若有牌，弃最后一张。获得一张空中连廊，下次 +1 点。',
      { discard: true, card: 'viaduct', bonus: 1 },
    ],
    ['帮队友改签', '下家下次 +1 点，技能提前 1 轮。', { gift: { bonus: 1, charge: 1 } }],
  ],
  [
    'vendor',
    '小摊主',
    '一位修伞匠把两件特别的零件藏在摊下。',
    ['拿天线', '收到讯号屏蔽，自己获得护盾。', { card: 'blackout', shield: true }],
    ['拿转盘', '获得一张超载引擎，技能提前 1 轮。', { card: 'rebel', charge: 1 }],
  ],
  [
    'bet',
    '站台硬币',
    '一枚硬币立在站台的白线上。你向哪一面祈愿？',
    [
      '赌正面',
      '一半概率下次 +3 点，否则暴露或已公开扣 1 点。',
      { risk: [{ bonus: 3 }, { alert: true, bad: true }] },
    ],
    ['收起硬币', '获得保底签。', { card: 'bottom' }],
  ],
  [
    'quiet',
    '静音车厢',
    '一排座位旁挂着禁止喧哗的告示。',
    ['坐下来', '下次 +1 点，主动技能提前 1 轮。', { bonus: 1, charge: 1 }],
    ['让给队友', '下家抽两张道具，自己补盾。', { gift: { draw: 2 }, shield: true }],
  ],
  [
    'lost',
    '寻人告示',
    '有人把失物信息写在本该张贴时刻表的位置。',
    ['挪走告示', '下一名对手下次 −2 点。', { delay: 2 }],
    ['归还物品', '全体队友与自己获得护盾。', { team: { shield: true } }],
  ],
  [
    'underpass',
    '地下商街',
    '店铺已经打烊，墙上的取件灯还亮着。',
    ['取自己的包裹', '抽一张道具，下次免费换乘一次。', { draw: 1, savePass: 1 }],
    ['代收快递', '自己和下家都获得重掷卡。', { card: 'reroll', gift: { card: 'reroll' } }],
  ],
  [
    'rain',
    '阵雨',
    '雨水流进阶梯。你能分给队友一把伞。',
    ['结伴而行', '全体解除减速，自己下次免费换乘一次。', { team: { clean: true }, savePass: 1 }],
    ['跑进雨里', '下次 +2 点，但解除现有护盾。', { takeShield: true, bonus: 2 }],
  ],
  [
    'busker',
    '隧道乐手',
    '乐手从琴盒里找出你昨天落下的东西。',
    ['要回零钱', '下次 +1 点，获得时间储罐。', { bonus: 1, card: 'wallet' }],
    ['给小费', '自己和下家主动技能都提前 1 轮，获得护盾。', { charge: 1, shield: true, gift: { charge: 1 } }],
  ],
  [
    'motor',
    '齿轮仓',
    '工程车上只剩最后两个可用的零件。',
    ['强化传动', '获得换乘返利，下家获得换乘卡。', { card: 'switchback', gift: { card: 'transfer' } }],
    ['强化发电', '获得感应线圈，主动技能提前 2 轮。', { card: 'coil', charge: 2 }],
  ],
  [
    'race',
    '站台裁判',
    '一位计时员邀请你和队友参加一场友谊赛。',
    ['接力跑', '获得接力棒，给下家下次行动点 +1。', { card: 'relay', gift: { bonus: 1 } }],
    ['计时赛', '获得寻宝券。补充护盾。', { card: 'search', shield: true }],
  ],
  [
    'tail',
    '末尾车厢',
    '车门缓缓关上。座位下有一个纸袋。',
    [
      '查看纸袋',
      '一半概率获得加速卡和护盾，否则获得临时限速。',
      { risk: [{ card: 'boost', shield: true }, { card: 'friction' }] },
    ],
    ['转送给队友', '自己技能提前 1 轮，下家获得加速卡。', { charge: 1, gift: { card: 'boost' } }],
  ],
]
export const stories: Story[] = scenes.map(([id, name, scene, ...choices]) => ({
  id,
  name,
  scene,
  options: choices.map(([label, desc, effect]) => ({ label, desc, effect })),
}))
