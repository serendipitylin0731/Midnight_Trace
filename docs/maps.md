# 线路收录与棋盘边界

[2026 年 12 月 30 日逐城核查记录](rail-audit.md)列出 21 张地图的站点变化与收录依据。广州、杭州按当日公告提前收录。

[全国选图页](map-drawer.jpg)先显示 7 个战区。进入战区后，右侧只标注本区地图，标签紧贴标记。点不同地图，左侧原地切换背景画、规则和线路，右侧仍可继续选择。Esc 返回全国图，再按一次关闭。[线路全景](map-detail.jpg)使用棋盘的站序和连线，可按交路高亮。背景缩景与地标位置为游戏示意。图形基于 [GeoJSON.CN 全国地图数据](https://geojson.cn/data/atlas/china)，经 [atlas.py](../scripts/atlas.py) 转换并简化后随网页提供。选图无需请求在线地图服务。[横屏预览](map-detail-phone.jpg)可通过双指缩放查看密集区域。

| 战区 | 地图 |
| --- | --- |
| 燕云战区 | 双环围猎、海河追风、三角突围 |
| 海岱战区 | 金陵岔路、彭城回转、跨海跃迁 |
| 东海战区 | 浦江纵横、姑苏水巷、锡澄南北、湖山穿梭、三江疾渡 |
| 岭南战区 | 羊城夜行、深湾疾行、邕江换岸 |
| 江汉战区 | 两江合围、湘江竞渡、赣江接力 |
| 巴蜀战区 | 蓉城双翼、山城叠影 |
| 关河战区 | 长安绕城、中原枢纽 |

每座城市各有一张完整线网棋盘和一套[本城规则](variants.md)。小型城市也从独立的完整站序生成。保留属于本城地铁系统的整条线路，跨过行政区界后仍可乘到终点。独立运营的相邻城市地铁不并入，跨城高铁干线不进入棋盘。市郊铁路、通勤城际、有轨电车和磁浮则作为补充交通。通勤城际主要选取本城内的区段。

比如上海地铁 11 号线完整连到花桥，在此不能跳到苏州 11 号线。苏州棋盘则可以从花桥前往唯亭。广州 7 号线保留至美的大道，未接入佛山 2、3 号线。杭州没有从姑娘桥接入整条绍兴地铁，也没有引入独立运营的海宁网络。

|地铁站序快照|棋盘站点|交路及连接|补充与特征|
|---|---:|---:|---|
|[上海](https://amap-pc-ssr.amap.com/ssr/subway/shanghai-3100)|465|28|1 至 18 号线、浦江、磁浮、市域机场、金山铁路、松江电车与会展中心步行连接|
|[广州](https://amap-pc-ssr.amap.com/ssr/subway/guangzhou-4401)|392|33|4 号线官桥、12 和 13 号线贯通、广佛、APM、广州东环、琶莲、广惠、穗深、广清的广州段及海珠、黄埔电车|
|[北京](https://amap-pc-ssr.amap.com/ssr/subway/beijing-1100)|463|37|首都和大兴两条机场线、四条市郊铁路及支线、亦庄电车。朱辛庄至延庆标为公交接驳|
|[深圳](https://amap-pc-ssr.amap.com/ssr/subway/shenzhen-4403)|381|20|2 / 8 贯通、11 号线、穗深深圳段、坪山云巴与龙华电车|
|[成都](https://amap-pc-ssr.amap.com/ssr/subway/chengdu-5101)|426|26|双机场、资阳线、成灌、成彭、成蒲、离堆支线、蓉 2 电车与龙泉驿火车站步行换乘|
|[重庆](https://amap-pc-ssr.amap.com/ssr/subway/chongqing-5000)|303|18|单轨、环线、空港支线、璧铜、江跳、璧山云巴和铁路枢纽东环|
|[杭州](https://amap-pc-ssr.amap.com/ssr/subway/hangzhou-3301)|269|14|3、6 号线分交路，10 号线杭德贯通、16 号线和 19 号线机场快线|
|[武汉](https://amap-pc-ssr.amap.com/ssr/subway/wuhan-4201)|367|28|12 号环线、阳逻线、汉孝、武咸、武石市内段、光谷电车 L1 至 L3 和车都电车|
|[南京](https://amap-pc-ssr.amap.com/ssr/subway/nanjing-3201)|282|17|机场、宁马、宁和、宁句、宁溧、宁天、宁高及河西、麒麟电车|
|[西安](https://amap-pc-ssr.amap.com/ssr/subway/xian-6101)|248|13|8 号环线、14 号线机场段和西户铁路|
|[长沙](https://amap-pc-ssr.amap.com/ssr/subway/changsha-4301)|160|8|磁浮快线、3 号线西环段和长株潭城际长沙段|
|[郑州](https://amap-pc-ssr.amap.com/ssr/subway/zhengzhou-4101)|237|16|城郊、郑许、郑机、郑开和郑焦郑州段|
|[苏州](https://amap-pc-ssr.amap.com/ssr/subway/suzhou-3205)|263|12|1 至 8 号线、苏州 11 号线、有轨电车 T1 和 T2 两种交路|
|[天津](https://amap-pc-ssr.amap.com/ssr/subway/tianjin-1200)|253|15|4 号线分段、津静线、津滨轻轨、Z4 线北段与滨海接驳|
|[青岛](https://amap-pc-ssr.amap.com/ssr/subway/qingdao-3702)|194|9|8 号线机场段、蓝谷与西海岸快线、城阳有轨电车|
|[宁波](https://amap-pc-ssr.amap.com/ssr/subway/ningbo-3302)|189|11|市域 10、12 号线，宁波至余姚城际延至牟山|
|[石家庄](https://amap-pc-ssr.amap.com/ssr/subway/shijiazhuang-1301)|64|3|1、2、3 号线，1 号线从槐安西路到东洋|
|[徐州](https://amap-pc-ssr.amap.com/ssr/subway/xuzhou-3203)|70|4|1、2、3、6 号线，1 号与 6 号共用徐州东站终点|
|[无锡](https://amap-pc-ssr.amap.com/ssr/subway/wuxi-3202)|94|5|1 至 4 号线与锡澄 S1，4 号线至锡士路，S1 至江阴外滩|
|[南宁](https://amap-pc-ssr.amap.com/ssr/subway/nanning-4501)|95|5|完整 1 至 5 号线，火车站与朝阳广场均可在 1、2 号线之间换乘|
|[南昌](https://amap-pc-ssr.amap.com/ssr/subway/nanchang-3601)|113|4|1 至 4 号线，含昌北机场、麻丘和南昌东站|

2026 年 12 月整理。21 座城市共 5,328 个棋盘站点、326 条交路及连接。交路数按实际可选路径计，含支线、贯通交路和单列的站外接驳。地铁底图采用高德城市线路的站序数据，额外通勤线按下列资料补充。每座城市在本地做坐标投影、间距调整和换乘节点合并，没有加载在线底图。线路颜色、不同站台之间的换乘费、车速、站外连接均有游戏化处理。番禺与广州南站、花都与广州北站等相邻换乘节点以地铁站名显示。棋盘静态收录，不跟踪新线分期开通、施工停运、列车单行限制、预留站或具体班表。仅供游戏使用。

## 小型城市的取舍

五张小图共有 436 个站点、21 条交路。分别以各城的站序快照生成，逐条对照了站名、顺序和首末站。同名枢纽在单城内合并，单条线路的原始站数包含换乘站。玩家可以从[逐线表](full-regions.md#石家庄)查看每一站。

- 石家庄保留 [1 号线两端延伸](https://www.hebtv.com/0/0rmhlm/qy/hbxwlb/lbhj/12664603.shtml)，三条线路共有 6 个末端。
- 徐州收录 [6 号线](https://www.xzdtjt.com/wap/1/54/timetable?1=&line=6)。[徐州东站](https://www.xzdtjt.com/wap/1/52/station?1=&station=18)连接 1 号线和 6 号线，仍可换线继续前进，不能撤离。
- 无锡收录[锡澄市域 S1](https://www.wuxi.gov.cn/doc/2024/01/31/4190309.shtml)与[4 号线二期](https://www.zgjssw.gov.cn/shixianchuanzhen/wuxi/202612/t20261215_8601110.shtml)。在棋盘上 S1 与 1 号线分开计价，堰桥相接，堰桥不参与出口抽签，往北可在江阴外滩撤离（以当局开放为准）。刘潭距中心太近，仍可乘车和换线，不参与出口抽签。
- 南宁按[全网站序](https://amap-pc-ssr.amap.com/ssr/subway/nanning-4501)收录，1、2 号线有[连续的两处换乘站](https://www.ngzb.com.cn/news/21394.html)。
- 南昌收录本地四条线，方向和站名参照[南昌轨道交通集团](https://www.ncmtr.com/dtxl/2.html)及上表站序。

## 补充线路资料

- 天津　[Z4 北段](https://www.tj.gov.cn/sy/tjxw/202601/t20260115_7223517.html) · [北塘站地面交通](https://tj.bendibao.com/traffic/2026114/164658.shtm) · [东海路出发的滨海公交](https://m.icauto.com.cn/chuxing/bl_68922.html)。东海路与北塘之间折算为一次游戏接驳，不能视作实际直达车次。
- 青岛　[8 号线全线](https://www.qingdao.gov.cn/zwgk/zdgk/zdlyzt/zdly/gzgqxx/qyyy/202610/t20261013_10752263.shtml) · [电车及农业大学换乘](https://m.dzplus.dzng.com/share/general/0/NEWS3722923BYZFICDQXYEBF) · [城阳电车站序](https://www.gzhphb.com/cx/bl_76826.html) · [东段](https://m.icauto.com.cn/chuxing/bl_76827.html)
- 宁波　[10 号线](https://zjnews.zjol.com.cn/zjnews/202612/t20261226_32112518.shtml?v=1.0) · [12 号线](https://news.cnnb.com.cn/system/2026/09/23/030817912.shtml) · [宁波至余姚](https://www.yynews.com.cn/yy/202607/t20260712_7551104.shtml) · [牟山站启用](https://www.cnnb.com.cn/yongpai/static_pages/news/2026/12/27/6b30c3c8e4b0bc9e120185e8.html)

- 上海　[机场联络线先开段](https://www.shanghai.gov.cn/nw31406/20261013/cbaf7d81fa8e45258e4f2ebef3c77a80.html) · [金山铁路](https://www.shanghai.gov.cn/nw17239/20260313/cc9fe6e3e47a47aca3a55b29cd0fb089.html) · [莘庄](https://www.shanghai.gov.cn/nw4411/20250105/e7e7af64896845e1af9f6bcd1453e7b2.html) · [松江 1](https://www.lucabus.com/shanghai/line/松江有轨电车1号线/) · [松江 2](https://www.lucabus.com/shanghai/line/松江有轨电车2号线/)
- 北京　[市郊铁路四线](https://jtw.beijing.gov.cn/sjtl/202111/t20211118_2540164.html) · [通密线](https://hsc.beijing.gov.cn/hsc/ywdt8/zxdt72/e1d91a4ce7c2454ebbdd/index.shtml) · [延庆接驳](https://www.beijing.gov.cn/fuwu/bmfw/sy/jrts/tzxx/202510/t20251021_4234624.html) · [亦庄电车](https://www.modiauto.com.cn/cx/ditie_10041.html)
- 广州与深圳　[广东城际路网](https://gzw.gz.gov.cn/qy/qydt/content/post_10911971.html) · [穗深广州段](https://jtj.gz.gov.cn/gkmlpt/content/10/10947/post_10947514.html) · [穗深深圳段](https://m.thepaper.cn/newsDetail_forward_5248303) · [广清南段](https://www.huadu.gov.cn/zwfw/bmts/content/mpost_10669612.html) · [广州东环和琶莲](https://www.hp.gov.cn/xwzx/zwzt/hpqygadwqjszl/wqzx/content/post_10456408.html) · [广惠](https://zh.wikipedia.org/wiki/%E5%B9%BF%E6%83%A0%E5%9F%8E%E9%99%85%E9%93%81%E8%B7%AF) · [海珠和黄埔](https://www.gz.gov.cn/attachment/7/7816/7816105/10265862.pdf#page=49) · [黄埔 2 号线北段](https://www.hp.gov.cn/xwzx/zwyw/content/post_10322477.html) · [龙华](https://zh.wikipedia.org/wiki/%E6%B7%B1%E5%9C%B3%E6%9C%89%E8%BD%A8%E7%94%B5%E8%BD%A6)
- 成都与重庆　[成灌](https://cd.bendibao.com/news/20191012/105394.shtm) · [成蒲](https://www.sohu.com/a/228623815_188535) · [蓉 2 支线](https://www.icauto.com.cn/chuxing/dt_1170.html) · [蓉 2 主线](https://www.modiauto.com.cn/cx/ditie_10596.html) · [重庆枢纽东环](https://jtj.cq.gov.cn/sy_240/bmdt/202505/t20250516_14628318.html)
- 武汉与长沙　[武汉环线](https://www.hubei.gov.cn/hbfb/rdgz/202610/t20261030_6043652.shtml) · [武咸](https://zh.wikipedia.org/wiki/%E6%AD%A6%E5%92%B8%E5%9F%8E%E9%99%85%E9%93%81%E8%B7%AF) · [汉孝](https://m.wuhan.com/life/21944.html) · [武石](https://www.hb-railway.cn/businessArea/railwayOperation/202409/t20240902_131671.shtml) · [光谷](https://www.wuhan.com/life/34936.html) · [车都](https://news.sina.cn/2017-07-26/detail-ifyinryq6276437.d.html) · [长株潭](https://cs.bendibao.com/traffic/20261210/139620.shtm)
- 南京、郑州与西安　[河西](https://zh.wikipedia.org/wiki/%E5%8D%97%E4%BA%AC%E6%9C%89%E8%BD%A8%E7%94%B5%E8%BD%A6) · [麒麟](https://sjw.nanjing.gov.cn/gdzsj/xydt/jddt/201710/t20171031_530814.html) · [郑开](https://www.youtube.com/watch?v=RgUVWvgAxOI) · [郑焦](https://zz.bendibao.com/traffic/201555/47933.shtm) · [郑机](https://wap.zzwb.cn/news/344458.html) · [西户](https://bkso.baidu.com/item/%E8%A5%BF%E6%88%B7%E9%93%81%E8%B7%AF/62052338?fromModule=lemma_inlink)
- 苏州　[T1 南京大学南](https://www.yzwb.net/news/jiangsu/suzhou/202508/t20250830_257026.html) · [T2 文昌路交路](https://www.modiauto.com.cn/cx/bus_43798.html) · [T2 南京大学东交路](https://www.modiauto.com.cn/cx/bus_79213.html)

## 维护

游戏直接使用版本库内的 `src/maps/networks.json`。运行 `python3 scripts/networks.py --download --check` 可将公开站序快照临时放在 `tmp/net`，按交路检查新增、移除、重排和环线变更，保留原棋盘文件。补充线路与公告仍需单独复核。若源数据交路变更，需核对标识、归属和支线，再运行 `python3 scripts/networks.py`。脚本检查站点唯一性、覆盖、交路和连通性。最后复核新旧站点差异，运行地图测试，用 `npm run lines` 和 `npm run formats` 更新目录，再用 `npm run check:docs` 核对。

## 站内换乘

五座小城市新增 15 项分线费用。参考[石家庄站的不同层站台](https://zh.wikipedia.org/wiki/石家庄站_%28地铁%29)、[无锡三阳广场和火车站的换乘路径](https://wx.bendibao.com/traffic/202213/59715.shtm)、[南宁朝阳广场同台换乘](https://news.gxnews.com.cn/staticpages/20130408/newgx5161fa53-7312813.shtml)、[南昌丁公路北与丁公路南的换乘通道](https://www.ncmtr.com/topic_detail_4/4025025.html)。同台、普通楼梯和经通道跨站厅采用不同的游戏档位。没有可靠步行时长的站按枢纽和换乘结构估算。徐州再按本城规则减 1 点，彭城广场可免费换线，徐州火车站换线需 1 点。

通道按短、中、长分为 1、2、3 点。基础档位由枢纽规模、站外换乘及长通道资料确定，部分枢纽细化到具体线路对。费用是游戏估算，没有实测所有站台的步行距离。方向不同的站台按同一档简化。快线换入附加费、当局赛制和技能减免另算。比如广州嘉禾望岗 2 号与 3B 是短通道，换入机场交路另付 1 点，反向不用。

- 上海参考了[市交通委的换乘说明](https://jtw.sh.gov.cn/zsk/20210707/e9b74f0f9aff4e70819586a5f0cefe11.html)、[徐家汇](https://zh.wikipedia.org/wiki/徐家汇站)、[东方体育中心](https://zh.wikipedia.org/wiki/东方体育中心站)、[3 与 4 号线共线段](https://zh.wikipedia.org/wiki/上海轨道交通4号线)、[虹口足球场实测](https://img1.xinmin.cn/xmwb/2025-07-16/70716.pdf#page=1)、[长清路](https://zh.wikipedia.org/wiki/长清路站)、[虹桥 2 号航站楼](https://www.metromap.me/zh/station/02-03)及[虹桥火车站](https://zh.wikipedia.org/wiki/虹桥火车站站)。
- 其他城市参考了[北京国家图书馆](https://ipr.pku.edu.cn/docs/2022-01/20220101154431209629.pdf#page=16)、[广州嘉禾望岗](https://static.nfnews.com/content/202609/21/c12840091.html)与[深圳车公庙](https://gzw.sz.gov.cn/hdjl/mxq/content/post_4712436.html)的站台布局。

### 线路对与资料

21 个城市共有 89 项按「车站、两条线路」指定的基础费用，详见[通道配置](../src/maps/passages.ts)。其中上海有 34 项。两条线能同台换乘的方向通常按 1 点，跨站厅或一般通道通常按 2 点，长距离、多层绕行通常按 3 点。地图对不同方向采用同一基础费用。在估算时只要有直达的短通道，就优先采用短通道的档位。以下资料说明定档依据，部分报道早于近期改造。游戏里的点数不适合作为现实出行时间。

- 上海 14 号线的 13 座换乘站细分到 16 组线路对。根据[开通时记者实测及示意图](https://news.sina.cn/2021-12-30/detail-ikyamrmz2118766.d.html?vt=4)，用时在 2 分钟内的按 1 点，超过 2 分钟、至多 5 分钟的按 2 点，超过 5 分钟的按 3 点。静安寺换 2 号线与换 7 号线的点数因此不同。另参考[娄山关路地下通道](https://www.shobserver.cn/staticsg/wap/newsDetail?id=836628)、[中春路至机场线](https://ep.shxwcb.com/2024/12/23/img/021223.pdf#page=1)、[景洪路地下通道](https://m.thepaper.cn/newsDetail_forward_31114507)和[步行记录](https://www.sina.cn/news/detail/5185749982118424.html)。
- 北京、广州参考[平安里站内换乘](https://xinwen.bjd.com.cn/content/s65f8e073e4b01e989cf13695.html)、[南锣鼓巷的通道](https://jtw.beijing.gov.cn/xxgk/dtxx/201312/t20131226_336719.html)和[长距离换乘及镇龙站改造实例](https://static.nfnews.com/content/202411/18/c10261826.html)。深圳的[岗厦北 11、14 号线](https://jtys.sz.gov.cn/gkmlpt/content/11/11718/post_11718261.html?jump=true)采用短通道。
- 成都[中医大·省医院](https://www.cdrx.net/cdrx/news/2016/1/2/44945_2.shtml)、重庆[民安大道](https://cq.bendibao.com/news/2019116/75553.shtm)与[重庆西站](https://www.sohu.com/a/446432955_120083964)、杭州[火车西站](https://www.hzzx.gov.cn/cshz/content/2022-09/19/content_8356753_0.htm)、武汉[中南路与洪山广场](https://news.cnhubei.com/content/2020-10/07/content_13376904.html)都有同台换乘的方向。
- 西安参考[三处同台站的换乘方向](https://www.sohu.com/a/845392883_122153004)，长沙参考[高铁南站地铁至磁浮路径](https://jtt.hunan.gov.cn/xxgk/gzdt/jtyw1/201508/t20150803_3753713.html)，苏州参考[红庄站布局](https://jsnews.jschina.com.cn/jsyw/201704/t20170418_374334.shtml)，天津参考[肿瘤医院站布局](https://news.enorth.com.cn/system/2016/01/23/030775192.shtml)，青岛参考[五四广场换乘研究](https://umt1998.tongji.edu.cn/cn/article/pdf/preview/10.16037/j.1007-869x.2022.07.032.pdf#page=1)，宁波参考[小洋江站三线布局](https://orientalningbo.zainanjing365.com/siteapp/gdmm/jsp?appscheme=gdmm-zainingbo&id=107903&method_name=shareJsp&service_name=gdmmArticle)。
- 南京南站的 1 与 3 号线、S1 与 S3，郑州东站的 5 与 8 号线等，结合[各城市同台换乘站汇总](https://zh.wikipedia.org/wiki/%E8%B7%A8%E6%9C%88%E5%8F%B0%E8%BD%89%E8%BB%8A%E7%AB%99)和棋盘内已有的站序核对。仅收录棋盘中两条线都停靠的组合。

上海在建项目与已运营线路分开处理。按[上海市政府公布的 21 号线建设进度](https://www.shanghai.gov.cn/nw17239/20261106/4a2c0c1be9fc42ea8e6caeec8b890f53.html)及[年末路网回顾](https://www.shobserver.cn/sgh/detail?id=4117404)，未把轨道铺通、结构贯通当作已经载客运营。
