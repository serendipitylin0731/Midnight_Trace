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
    // See docs/maps.md for time bands and station layout sources. These
    // values are game prices, not live walking times or accessible routes.
    ['铜川路', '14', '15', 1],
    ['真如', '11', '14', 1],
    ['曹杨路', '3', '14', 3],
    ['曹杨路', '4', '14', 3],
    ['曹杨路', '11', '14', 3],
    ['武宁路', '13', '14', 2],
    ['静安寺', '2', '14', 2],
    ['静安寺', '7', '14', 3],
    ['一大会址·黄陂南路', '1', '14', 2],
    ['大世界', '8', '14', 2],
    ['豫园', '10', '14', 3],
    ['陆家嘴', '2', '14', 3],
    ['浦东大道', '4', '14', 1],
    ['昌邑路', '14', '18', 1],
    ['云山路', '6', '14', 2],
    ['蓝天路', '9', '14', 1],
    ['中春路', '9', '机场', 3],
    ['景洪路', '15', '机场', 3],
    ['娄山关路', '2', '15', 3],
  ],
  广州: [
    ['嘉禾望岗', '2', '3', 1],
    ['广州南站', '2', '7', 1],
    ['镇龙', '14支', '21', 1],
    ['磨碟沙', '8', '18', 3],
  ],
  北京: [
    ['国家图书馆', '4', '9', 1],
    ['平安里', '4', '19', 3],
    ['东单', '1', '5', 3],
    ['南锣鼓巷', '6', '8', 2],
  ],
  深圳: [
    ['车公庙', '7', '9', 1],
    ['岗厦北', '11', '14', 1],
  ],
  成都: [
    ['中医大·省医院', '2', '4', 1],
    ['犀浦', '2', '成灌', 1],
    ['太平园', '3', '10', 1],
    ['西北桥', '5', '6', 1],
  ],
  重庆: [
    ['民安大道', '4', '环', 1],
    ['重庆西站', '5', '环', 1],
  ],
  杭州: [
    ['火车西站', '3', '19', 1],
    ['钱江路', '2', '4', 1],
  ],
  武汉: [['中南路 洪山广场', '2', '4', 1]],
  南京: [
    ['南京南站', '1', '3', 1],
    ['南京南站', 'S1', 'S3', 1],
    ['翔宇路南', 'S1', 'S9', 1],
    ['空港新城江宁', 'S1', 'S7', 1],
  ],
  西安: [
    ['西安北站', '4', '14', 1],
    ['纺织城', '6', '9', 1],
    ['省体育馆', '6', '8', 1],
  ],
  长沙: [
    ['长沙火车南站', '2', 'S2', 3],
    ['长沙火车南站', '4', 'S2', 3],
  ],
  郑州: [
    ['郑州东站', '5', '8', 1],
    ['张家村', '4', '7', 1],
  ],
  苏州: [
    ['西津桥 唐庄', '3', '8', 1],
    ['红庄', '4', '7', 1],
  ],
  天津: [['肿瘤医院 天津宾馆', '5', '6', 1]],
  青岛: [
    ['五四广场', '2', '3', 1],
    ['青岛北站', '3', '8', 1],
    ['王家港', '1', '6', 1],
  ],
  宁波: [['小洋江', '7', '12', 1]],
  // Compact boards mainly contain two-line interchanges. Treat walking
  // through a passage as a distinct cost even at a two-line station.
  石家庄: [
    ['新百广场', '1', '3', 1],
    ['石家庄站', '2', '3', 2],
  ],
  徐州: [
    ['彭城广场', '1', '2', 1],
    ['徐州火车站', '1', '3', 2],
    ['徐州东站', '1', '6', 2],
  ],
  无锡: [
    ['三阳广场', '1', '2', 1],
    ['无锡火车站', '1', '3', 2],
    ['无锡新区站', '3', '4', 2],
  ],
  南宁: [
    ['火车站 朝阳广场', '1', '2', 1],
    ['金湖广场', '1', '3', 2],
    ['明秀路', '2', '5', 2],
  ],
  南昌: [
    ['丁公路北', '1', '4', 2],
    ['丁公路南', '2', '4', 2],
    ['八一广场', '1', '2', 1],
  ],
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
