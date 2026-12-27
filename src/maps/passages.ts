// Game point estimates for a particular pair of platforms at the same
// station. Group both directions and both branches. Service surcharges,
// actions and temporary conditions are applied later by changeFare.
type Passage = readonly [stations: string, from: string, to: string, points: number]
export const passages: Record<string, Passage[]> = {
  上海: [
    ['徐家汇', '9', '11', 1],
    ['东方体育中心', '6', '11', 1],
    ['宝山路 上海火车站 中潭路 镇坪路 曹杨路 金沙江路 中山公园 延安西路 虹桥路', '3', '4', 1],
    ['虹口足球场', '3', '8', 3],
    ['长清路', '7', '13', 3],
    ['虹桥2号航站楼', '2', '10', 2],
    ['虹桥火车站', '2', '17', 1],
  ],
  广州: [['嘉禾望岗', '2', '3', 1]],
  北京: [['国家图书馆', '4', '9', 1]],
  深圳: [['车公庙', '7', '9', 1]],
}

const pairs = new Map<string, Map<string, Map<string, number>>>()
for (const [city, links] of Object.entries(passages)) {
  const stations = new Map<string, Map<string, number>>()
  pairs.set(city, stations)
  for (const [names, a, b, fare] of links)
    for (const name of names.split(' ')) {
      if (!stations.has(name)) stations.set(name, new Map())
      const options = stations.get(name)!
      options.set(a + '|' + b, fare)
      options.set(b + '|' + a, fare)
    }
}

export function passageCost(city: string, station: string, a: string, b: string) {
  return pairs
    .get(city)
    ?.get(station)
    ?.get(a + '|' + b)
}
