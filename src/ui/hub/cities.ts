// A map is always visible in the concourse. An equipped theme dresses the
// near side of the platform while the skyline still belongs to this city.
const scenes: Record<string,string>={
 shanghai:'浦江暮色',
 guangzhou:'珠江流光',
 beijing:'京华初雪',
 shijiazhuang:'正太晨钟',
 xuzhou:'云龙晓渡',
 wuxi:'运河灯火',
 nanning:'邕江花信',
 nanchang:'滕阁秋霞',
 shenzhen:'鹏城天际',
 chengdu:'锦城双塔',
 chongqing:'山城穿楼',
 hangzhou:'西湖雨歇',
 wuhan:'江城飞虹',
 nanjing:'金陵梧桐',
 xian:'长安更鼓',
 changsha:'湘江焰火',
 zhengzhou:'如意金环',
 suzhou:'金鸡湖月',
 tianjin:'海河之眼',
 qingdao:'栈桥潮声',
 ningbo:'三江夜航',
}
export function cityScene(city:string){
 const key=city.split('-')[0]
 return {name:scenes[key]??scenes.shanghai,file:key!=='shanghai'&&Object.hasOwn(scenes,key)?'city-'+key+'.webp':'concourse.webp'}
}
