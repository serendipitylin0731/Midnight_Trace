import { localCast } from './casts'
import data from './networks.json'
import { termini } from '../game/setup'
import type { BoardMap, Settings, Mode } from '../game/types'

const base: Settings = {
  runners: 3,
  hunters: 5,
  runnerDie: 3,
  hunterDie: 3,
  rounds: 22,
  radius: 2,
  chances: 44,
  refresh: 3,
  transfer: 0,
  gates: 12,
  contacts: 1,
  interval: 2,
}
type City = [
  key: string,
  name: string,
  title: string,
  description: string,
  center: string,
  ring: [number, number],
  knobs: Partial<Settings>,
  rule: [mode: Mode, rounds: number, contacts: number, interval: number],
  compact?: BoardMap['compact'],
]
const cities: City[] = [
  [
    'shanghai',
    '上海',
    '浦江纵横',
    '借 4 号环线调头，或在龙阳路赌一趟磁浮。西南还有金山铁路与松江电车。',
    '人民广场 老西门 陕西南路 静安寺 陆家嘴 南京西路 一大会址·新天地 南京东路',
    [7, 11],
    { chances: 54, runnerDie: 3, hunterDie: 5, hunters: 5, radius: 2, transfer: 0, gates: 12 },
    ['full', 22, 1, 2],
  ],
  [
    'guangzhou',
    '广州',
    '羊城夜行',
    '11 号环线围住珠江两岸，琶洲可以切入东环或琶莲城际。',
    '珠江新城 大剧院 烈士陵园 杨箕 体育西路 五羊邨 东山口 广州塔',
    [7, 11],
    { runnerDie: 3, hunterDie: 5, hunters: 4, radius: 4, transfer: 0, gates: 10 },
    ['night', 23, 1, 2],
  ],
  [
    'beijing',
    '北京',
    '双环围猎',
    '内外环适合换向。留心西直门通往怀密线的步行口，还有延庆接驳。',
    '金鱼胡同 西四 王府井 南锣鼓巷 灯市口 东四 北海北 和平门',
    [7, 11],
    { chances: 52, runnerDie: 3, hunterDie: 5, hunters: 4, radius: 3, transfer: 0, gates: 10 },
    ['express', 24, 2, 3],
  ],
  [
    'shenzhen',
    '深圳',
    '深湾疾行',
    '从福田沿 2 / 8 号贯通线贴海疾行，或借机场快线西进。',
    '市民中心 岗厦 会展中心 华强北 科学馆 福田 购物公园 少年宫',
    [7, 18],
    { runnerDie: 3, hunterDie: 5, hunters: 5, radius: 2, transfer: 0, gates: 12 },
    ['full', 22, 1, 3],
  ],
  [
    'chengdu',
    '成都',
    '蓉城双翼',
    '双机场之间有快速通道。向西还可经犀浦进入成灌铁路。',
    '天府广场 春熙路 宽窄巷子 人民公园 骡马市 市二医院 东门大桥 太升南路',
    [7, 11],
    { chances: 50, runnerDie: 3, hunterDie: 3, hunters: 4, radius: 2, transfer: 0, gates: 10 },
    ['orbit', 22, 2, 2],
  ],
  [
    'chongqing',
    '重庆',
    '山城叠影',
    '沿环线组织包抄，提防从两江之间绕去璧铜线或江跳线的对手。',
    '较场口 小什字 大剧院 临江门 七星岗 两路口 上新街 朝天门',
    [10, 14],
    { chances: 36, runnerDie: 4, hunterDie: 4, hunters: 4, radius: 2, transfer: 0, gates: 11 },
    ['orbit', 21, 1, 3],
  ],
  [
    'hangzhou',
    '杭州',
    '湖山穿梭',
    '19 号线穿过铁路枢纽。3、6 号线在共线路段可改选支线。',
    '龙翔桥 凤起路 定安路 武林广场 万安桥 城站 中河北路 建国北路',
    [8, 13],
    { chances: 34, runnerDie: 3, hunterDie: 5, hunters: 5, radius: 2, transfer: 0, gates: 12 },
    ['relay', 24, 1, 2],
  ],
  [
    'wuhan',
    '武汉',
    '两江合围',
    '12 号环线串联三镇。可走汉孝城际北上，也可在光谷换电车。',
    '江汉路 循礼门 积玉桥 大智路 六渡桥 中山公园 利济北路 友谊路',
    [7, 11],
    { runnerDie: 3, hunterDie: 3, hunters: 4, radius: 2, transfer: 0, gates: 9 },
    ['orbit', 23, 2, 3],
  ],
  [
    'nanjing',
    '南京',
    '金陵岔路',
    '机场、宁溧、宁高在城南分流。也可借宁马线突围。',
    '新街口 大行宫 珠江路 上海路 张府园 夫子庙 浮桥 常府街',
    [7, 11],
    { chances: 36, runnerDie: 3, hunterDie: 4, hunters: 4, radius: 1, transfer: 0, gates: 15 },
    ['express', 21, 1, 2],
  ],
  [
    'xian',
    '西安',
    '长安绕城',
    '8 号环线连接多条放射线。西户铁路和机场线可从两翼撤离。',
    '钟楼 北大街 广济街 五路口 永宁门 大差市 洒金桥 安定门',
    [9, 13],
    { chances: 30, runnerDie: 3, hunterDie: 4, hunters: 5, radius: 1, transfer: 0, gates: 11 },
    ['night', 21, 1, 2],
  ],
  [
    'changsha',
    '长沙',
    '湘江竞渡',
    '线路紧凑，长沙火车南站可以换磁浮，长株潭城际贯穿南北。',
    '五一广场 芙蓉广场 黄兴广场 湘江中路 文昌阁 迎宾路口 东塘 袁家岭',
    [6, 11],
    { chances: 22, runnerDie: 3, hunterDie: 5, hunters: 5, radius: 4, transfer: 0, gates: 9 },
    ['full', 19, 1, 3],
  ],
  [
    'zhengzhou',
    '郑州',
    '中原枢纽',
    '5 号环线和东站多次改变追击方向。城郊线与郑机城际连接机场。',
    '二七广场 郑州火车站 紫荆山 燕庄 医学院 西大街 人民公园 黄河路',
    [7, 13],
    { chances: 30, runnerDie: 3, hunterDie: 5, hunters: 5, radius: 1, transfer: 0, gates: 13 },
    ['express', 20, 1, 2],
  ],
  [
    'suzhou',
    '苏州',
    '姑苏水巷',
    '在唯亭从 3 号线换乘 11 号线，向东可抵花桥。唯亭不设撤离点，出发前先看花桥是否开放。',
    '乐桥 临顿路 三元坊 察院场 相门 养育巷 南门 北寺塔',
    [8, 12],
    { chances: 30, runnerDie: 3, hunterDie: 4, hunters: 4, radius: 2, transfer: 0, gates: 11 },
    ['relay', 22, 1, 3],
  ],
  [
    'tianjin',
    '天津',
    '海河追风',
    '4 号线分段运营。津滨轻轨通往东海路，经地面接驳可抵达 Z4 线北段。',
    '和平路 天津站 鼓楼 营口道 东南角 金街 津湾广场 西康路',
    [6, 11],
    { chances: 30, runnerDie: 3, hunterDie: 4, hunters: 5, radius: 3, transfer: 0, gates: 11 },
    ['night', 20, 1, 3],
  ],
  [
    'qingdao',
    '青岛',
    '跨海跃迁',
    '沿 1 号线穿过海底隧道，或搭乘 8 号线赶往胶东机场。农业大学站可以换乘城阳电车。',
    '五四广场 芝泉路 浮山所 宁夏路 延安三路 江西路 海信桥 敦化路',
    [8, 12],
    { chances: 26, runnerDie: 6, hunterDie: 4, hunters: 4, radius: 4, transfer: 0, gates: 9 },
    ['full', 20, 1, 2],
  ],
  [
    'ningbo',
    '宁波',
    '三江疾渡',
    '从鼓楼穿向两岸，或经孔浦、小洋江换乘 10、12 号市域线。宁波火车站还有通往余姚的城际列车。',
    '鼓楼 城隍庙 东门口(天一广场) 西门口 江厦桥东 外滩大桥 正大路 大卿桥',
    [6, 10],
    { chances: 26, runnerDie: 3, hunterDie: 4, hunters: 4, radius: 3, transfer: 0, gates: 11 },
    ['relay', 21, 1, 2],
  ],

  [
    'shijiazhuang',
    '石家庄',
    '三角突围',
    '新百广场、北国商城和石家庄站连接三条线路。六个末端随机开五处，末班车每次换一扇门。',
    '解放广场 新百广场 平安大街 北国商城 烈士陵园',
    [5, 9],
    { runners: 2, hunters: 3, runnerDie: 2, hunterDie: 4, chances: 9, refresh: 2, gates: 5, radius: 1 },
    ['night', 12, 1, 2],
    { starts: 6, scanStops: 4, meetings: 6, hunters: 3 },
  ],
  [
    'xuzhou',
    '徐州',
    '彭城回转',
    '1、2、3 号线在老城区形成三角，6 号线从南侧接回徐州东站。换乘优惠适合中途改道。',
    '彭城广场 民主北路 徐医附院 庆云桥 户部山',
    [5, 9],
    { runners: 2, hunters: 3, runnerDie: 2, hunterDie: 5, chances: 12, refresh: 2, gates: 5, radius: 1 },
    ['express', 13, 1, 3],
    { starts: 7, scanStops: 5, meetings: 7, hunters: 3 },
  ],
  [
    'wuxi',
    '无锡',
    '锡澄南北',
    '1 号线南抵南方泉，堰桥可换市域 S1 直达江阴外滩。4 号线经无锡新区站到锡士路。',
    '三阳广场 五爱广场 东林广场 胜利门 南禅寺',
    [6, 11],
    { runners: 2, hunters: 4, runnerDie: 2, hunterDie: 4, chances: 14, refresh: 3, gates: 6, radius: 2 },
    ['full', 15, 1, 2],
    { starts: 8, scanStops: 6, meetings: 8, hunters: 4 },
  ],
  [
    'nanning',
    '南宁',
    '邕江换岸',
    '1、2 号线在火车站与朝阳广场连续相交。经大沙田或总部基地换乘 4 号线，向东西两翼转移。',
    '朝阳广场 火车站 新民路 白苍岭 南宁剧场',
    [6, 10],
    { runners: 3, hunters: 4, runnerDie: 3, hunterDie: 4, chances: 16, refresh: 2, gates: 8, radius: 2 },
    ['night', 16, 1, 3],
    { starts: 9, scanStops: 6, meetings: 9, hunters: 5 },
  ],
  [
    'nanchang',
    '南昌',
    '赣江接力',
    '八一广场和八一馆相邻。穿过中心验票后，1 号线可北上昌北机场，2 号线向东抵达南昌东站。',
    '八一馆 八一广场 青山路口 绳金塔 六眼井',
    [6, 11],
    { runners: 3, hunters: 4, runnerDie: 3, hunterDie: 4, chances: 18, refresh: 3, gates: 7, radius: 2 },
    ['relay', 18, 1, 2],
    { starts: 10, scanStops: 6, meetings: 9, hunters: 5 },
  ],
]
// The commuter line makes two Changsha termini reachable too early.
// In Qingdao, Sichuan Road drew almost half the escapes. These stations
// remain playable, but do not host gates in the standard draw.
const shortRuns: Record<string, string[]> = {
  changsha: ['长沙西', '暮云'],
  qingdao: ['四川路(轮渡)'],
}
export const fullMaps: BoardMap[] = cities.map(
  ([
    key,
    name,
    title,
    description,
    center,
    [min, max],
    knobs,
    [mode, rounds, contacts, interval],
    compact,
  ]) => {
    const id = key + '-' + mode
    // Two contacts plus discounted orbital services already bring both teams
    // together frequently. Keep a smaller bonus on these networks.
    const sightBonus = mode === 'orbit' && contacts === 2 ? 1 : 2
    const map: BoardMap = {
      id,
      name,
      title,
      description,
      ...(data[(key + '-full') as keyof typeof data] as unknown as Pick<BoardMap, 'stations' | 'lines'>),
      settings: { ...base, ...knobs, rounds, contacts, interval, ...localCast(key) },
      mode,
      compact,
      runnerStarts: center.split(' '),
      hunterStarts: [],
      chanceStarts: [],
      exits: [],
      recon: { sightBonus, scanCost: 1, patrol: compact ? 0.4 : 0.57 },
      deployment: {
        min,
        max,
        buffer: compact ? 2 : ['shenzhen', 'changsha'].includes(key) ? 5 : 4,
        minGap: (compact ? 2 : 3) + sightBonus + 1,
      },
    }
    if (mode === 'orbit') {
      // The discounted ring runs on an actual circular service. No extra
      // stops, tracks or shortcuts are added to the city's graph.
      map.lines = map.lines.map((line) => (line.loop ? { ...line, service: 'orbit' } : line))
      if (!map.lines.some((l) => l.loop)) throw Error(name + ' 没有运营环线')
    }
    // Paying for transfers and contact stops should still leave room
    // for multi-leg journeys on the large networks.
    if (Object.keys(map.stations).length >= 300) map.settings.runnerDie = Math.max(4, map.settings.runnerDie)
    map.exits = termini(map).filter((n) => !shortRuns[key]?.includes(n))
    if (map.settings.gates >= map.exits.length) throw Error(name + ' 末端候选不足 ' + map.exits.join('/'))
    return map
  },
)
