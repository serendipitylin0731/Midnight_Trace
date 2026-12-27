import type { BoardMap, Settings } from '../game/types'

export const variants: Record<'standard' | 'express' | 'detour', { name: string; desc: string }> = {
  standard: { name: '标准追逃', desc: '各城市的经典开局，沿外围线路突围。' },
  express: { name: '换乘狂潮', desc: '起始线路没有出口。换乘更省点，首批机会都在换乘站。' },
  detour: { name: '末班改道', desc: '双方改从其他站出发，只开放 6 个边缘出口。' },
}

type Scenario = Pick<BoardMap, 'runnerStarts' | 'hunterStarts' | 'exits' | 'description'> & {
  chanceStarts?: string[]
  settings?: Partial<Settings>
}

const express: Record<string, Scenario> = {
  shanghai: {
    runnerStarts: ['南京西路', '陆家嘴'],
    hunterStarts: ['曹杨路', '四平路', '耀华路', '世纪大道', '宜山路'],
    exits: ['富锦路', '市光路', '曹路', '迪士尼', '沈杜公路', '莘庄', '嘉定北', '美兰湖', '松江南站'],
    chanceStarts: [
      '静安寺',
      '人民广场',
      '江苏路',
      '中山公园',
      '南京东路',
      '常熟路',
      '徐家汇',
      '陕西南路',
      '上海火车站',
      '老西门',
      '陆家浜路',
      '镇坪路',
      '西藏南路',
      '交通大学',
      '海伦路',
      '东安路',
    ],
    description: '从 2 号线出发。虹桥和浦东两端均已关闭，优先在静安寺或人民广场换线。',
  },
  guangzhou: {
    runnerStarts: ['中大', '赤岗'],
    hunterStarts: ['萝岗', '芳村', '西村', '燕塘', '南洲'],
    exits: ['西塱', '滘口', '浔峰岗', '机场北', '香雪', '黄埔新港', '南沙客运港', '美的大道'],
    chanceStarts: [
      '昌岗',
      '客村',
      '琶洲',
      '万胜围',
      '江泰路',
      '大塘',
      '海傍',
      '员村',
      '广州南站',
      '大学城南',
      '汉溪长隆',
      '珠江新城',
      '文化公园',
      '海珠广场',
      '公园前',
      '中山八',
    ],
    description: '8 号线两端均不可撤离。往西到昌岗换乘南北干线，往东可从万胜围直奔南沙。',
  },
  beijing: {
    runnerStarts: ['阜成门', '和平门'],
    hunterStarts: ['北土城', '双井', '角门西', '呼家楼', '慈寿寺'],
    exits: [
      '金安桥',
      '安河桥北',
      '朱辛庄',
      '天通苑北',
      '东坝北',
      '潞阳',
      '环球度假区',
      '瀛海',
      '天宫院',
      '郭公庄',
    ],
    chanceStarts: [
      '车公庄',
      '复兴门',
      '西直门',
      '宣武门',
      '前门',
      '崇文门',
      '雍和宫',
      '鼓楼大街',
      '东四十条',
      '朝阳门',
      '建国门',
      '军事博物馆',
      '平安里',
      '西单',
      '菜市口',
      '珠市口',
    ],
    description: '两人同在 2 号线起跑。沿内环收集道具，换线错开追踪者的包围圈。',
    settings: { hunterDie: 6, radius: 3 },
  },
}

const detour: Record<string, Scenario> = {
  shanghai: {
    runnerStarts: ['黄陂南路', '曲阜路'],
    hunterStarts: ['镇坪路', '海伦路', '东安路', '中山公园', '世纪大道'],
    exits: ['航中路', '嘉定北', '新江湾城', '曹路', '迪士尼', '莘庄'],
    description: '10 号线两端开放撤离。可往陕西南路换线，也可以选择沿 1 号线直下莘庄。',
  },
  guangzhou: {
    runnerStarts: ['广州塔', '五羊邨'],
    hunterStarts: ['天河公园', '如意坊', '天河客运站', '万胜围', '海傍'],
    exits: ['浔峰岗', '滘心', '燕山', '黄埔新港', '南沙客运港', '美的大道'],
    description: '机场方向关闭，燕山开启。可在客村沿江改道，或从汉溪长隆换乘 7 号线。',
  },
  beijing: {
    runnerStarts: ['金鱼胡同', '天安门东'],
    hunterStarts: ['海淀黄庄', '亮马桥', '六里桥', '国贸', '宋家庄'],
    exits: ['金安桥', '朱辛庄', '东坝北', '环球度假区', '瀛海', '郭公庄'],
    description: '王府井两侧分头出发。南北出口集中在 8 号线，东西两侧仍可转线突围。',
  },
}

export function variantMap(map: BoardMap, mode: keyof typeof variants): BoardMap {
  if (mode === 'standard') return map
  const config = (mode === 'express' ? express : detour)[map.id]
  if (!config) return map
  const settings = {
    ...map.settings,
    ...(mode === 'express' ? { transfer: -1, chances: 16, refresh: 2 } : {}),
    ...config.settings,
  }
  const occupied = new Set([...config.runnerStarts, ...config.hunterStarts, ...config.exits])
  return {
    ...map,
    ...config,
    settings,
    runnerStarts: [...config.runnerStarts],
    hunterStarts: [...config.hunterStarts],
    exits: [...config.exits],
    chanceStarts: (config.chanceStarts ?? map.chanceStarts).filter((station) => !occupied.has(station)),
  }
}
