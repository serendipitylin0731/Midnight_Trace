"""Build the board topology from city stop lists and curated commuter routes.

Usage: python3 scripts/networks.py [--download]
Only the distilled game network is shipped. Downloaded snapshots stay in tmp/.
No operator maps, tiles, imagery or other external dependencies at runtime.
"""

from __future__ import annotations
from collections import defaultdict
from pathlib import Path
from math import hypot, sin, pi
from urllib.request import urlopen
import argparse
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "tmp" / "net"
CITIES = dict(
    shanghai=3100,
    guangzhou=4401,
    beijing=1100,
    shenzhen=4403,
    chengdu=5101,
    chongqing=5000,
    hangzhou=3301,
    wuhan=4201,
    nanjing=3201,
    xian=6101,
    changsha=4301,
    zhengzhou=4101,
    suzhou=3205,
    tianjin=1200,
    qingdao=3702,
    ningbo=3302,
    shijiazhuang=1301,
    xuzhou=3203,
    wuxi=3202,
    nanning=4501,
    nanchang=3601,
)
# Stable short identifiers follow the corresponding lines in each snapshot.
IDS = {
    "shijiazhuang": "1 2 3",
    "xuzhou": "1 2 3 6",
    "wuxi": "S1 1 2 3 4",
    "nanning": "1 2 3 4 5",
    "nanchang": "1 2 3 4",
    "tianjin": "1 2 3 Z4 4A 4B 5 6 7 8 9 10 11 津静",
    "qingdao": "1 2 3 4 6 8 11 13",
    "ningbo": "1 2 3 4 5 6 7 8 10 12",
    "shanghai": "1 2 3 4 5A 5B 6 7 8 9 10A 10B 11A 11B 12 13 14 15 16 17 18 磁浮 浦江 机场",
    "guangzhou": "1 佛2 2 3A 3B 4 5 6 7 8 9 10 11 12A 12B 13 14 14支 18 21 22 APM 广佛",
    "beijing": "S1 1 2 3 4 5 6 7 8 9 10 11 12 13 14 15 16 17 18 19 22 昌平 大兴 房山 首机 西郊 燕房 亦庄",
    "shenzhen": "1 云巴 2/8 3 4 5 6 6支 7 9 10 11 12 13 14 16 20",
    "chengdu": "1A 1B 2 S3 3 4 5 6 7 8 9 10 13 17 18 19 27 30",
    "chongqing": "1 2 3 3支 4 5 6 6支 9 10 15 18 国博 环 江跳 璧铜",
    "hangzhou": "1 绍1 2 3A 3B 4 5 6A 6B 7 8 9 10 16 19 杭海",
    "wuhan": "1 2 3 4 5 6 7 8 11 12 16 19 阳逻",
    "nanjing": "S1 1 S2 2 S3 3 4 5 S6 6 S7 7 S8 S9 10",
    "xian": "1 2 3 4 5 6 8 9 10 14 15 16",
    "changsha": "1 S2 2 3 4 5 6",
    "zhengzhou": "1 2 3 4 5 6 7 8 10 12 14 城郊 郑许",
    "suzhou": "1 2 3 4 5 6 7 8 11",
}
# Services are gameplay classes. Ordinary metro trains which happen to call
# at an airport retain their urban fare unless explicitly listed here.
CLASSES = {
    "wuxi": {"S1": "regional"},
    "tianjin": {"9":"regional", "Z4":"regional", "津静":"regional"},
    "qingdao": {"8":"airport","11":"regional","13":"regional"},
    "ningbo": {"10":"regional","12":"regional"},
    "shanghai": {"机场": "airport", "磁浮": "maglev", "16": "regional", "17": "regional"},
    "guangzhou": {"18": "regional", "22": "regional", "21": "regional", "14": "regional", "3B": "airport"},
    "beijing": {"大兴": "airport", "首机": "airport", "22": "regional", "西郊": "tram"},
    "shenzhen": {"11": "airport", "14": "regional", "云巴": "tram"},
    "chengdu": {"S3": "intercity", "18": "airport", "19": "airport", "10": "airport"},
    "chongqing": {"15": "regional", "江跳": "regional", "璧铜": "regional", "10": "airport"},
    "hangzhou": {"19": "airport", "16": "regional"},
    "nanjing": {"S1": "airport", "S2": "intercity", "S6": "intercity", **{"S" + n: "regional" for n in "3789"}},
    "wuhan": {"11": "regional", "16": "regional", "19": "regional", "阳逻": "regional"},
    "xian": {"14": "airport", "10": "regional"},
    "changsha": {"S2": "maglev", "3": "regional"},
    "zhengzhou": {"城郊": "airport", "郑许": "intercity"},
    "suzhou": {"11": "regional"},
}
# Equal names are not sufficient for interchange across cities. Conversely,
# long but walkable changes are a single hub with a higher in-game cost.
ALIASES = {
    "shanghai": {
        "浦东南路(原东昌路)": "浦东南路",
        "国家会展中心(2号线)": "国家会展中心·2",
        "国家会展中心(17号线)": "国家会展中心·17",
    },
    "guangzhou": {"林岳东(2号线)": "林岳东"},
    "shenzhen": {"坪山中心(云巴1号线)": "坪山中心"},
    "zhengzhou": {"南四环(贾河)": "南四环", "南四环(郑州航空港站)": "南四环", "新郑机场(郑许线)": "新郑机场"},
    "suzhou": {"唯亭(花桥)": "唯亭", "唯亭(苏州新区火车站)": "唯亭"},
    "changsha": {"磁浮高铁站": "长沙火车南站", "磁浮机场站": "黄花机场T1T2"},
    "hangzhou": {"火车东站(东广场)": "火车东站"},
}
LONG = set(
    "徐家汇 上海火车站 南京西路 世纪大道 巨峰路 虹桥火车站 龙阳路 汉中路 上海南站 五角场 花桥 娄山关路 虹桥2号航站楼 广州南站 广州火车站 广州东站 广州北站 林岳东 深圳北站 坪山中心 岗厦北 西直门 东直门 国贸 北京西站 北京南站 北京站 顺义 重庆北站南广场 火车东站 新郑机场 南四环 长沙火车南站 黄花机场T1T2 成都东客站 凤溪河 武汉火车站 武汉东站 南京南站 西安北站".split()
)


def read(city):
    return json.loads((CACHE / (city + ".json")).read_text())["l"]


def bright(color):
    v = [int(color[i : i + 2], 16) for i in [0, 2, 4]]
    factor = min(1.45, 196 / max(64, max(v)))
    return "#" + "".join("%02x" % min(255, round(n * max(1, factor) + 14)) for n in v)


def seed(s):
    return int(hashlib.sha256(s.encode()).hexdigest()[:7], 16)


class Board:
    def __init__(self, city):
        self.city, self.lines, self.points = city, [], {}
        self.original = set()

    def line(self, code, names, service="urban", color="#efbe49", title=None, loop=False):
        assert len(names) > 1 and len(set(names)) == len(names), (self.city, code, names)
        assert all(l["id"] != code for l in self.lines), code
        line = dict(id=code, color=color, stops=names)
        if loop:
            line["loop"] = True
        if title:
            line["title"] = title
        if service != "urban":
            line["service"] = service
        self.lines.append(line)

    def urban(self, city, rect=(49, 42, 951, 698)):
        """Monotone, density-aware projection into a district, then relax nodes."""
        records = read(city)
        codes = IDS[city].split()
        assert len(codes) == len(records), city + " network changed: review identifiers first"
        positions = {}
        for l, code in zip(records, codes):
            if code in {"绍1", "杭海", "佛2"}:
                continue
            raw = l["ln"]
            if match := re.match(r"^(\d+|[SZ]\d+)号", raw):
                assert code.lstrip("苏佛莞绍").startswith(match[1]), (city, raw, code)
            stations = []
            for s in l["st"]:
                n = ALIASES.get(city, {}).get(s["n"], s["n"])
                if stations and n == stations[-1]:
                    continue
                stations.append(n)
                positions[n] = tuple(map(float, s["p"].split()))
            title = raw
            if code.endswith(("A", "B")):
                title += " · " + code[-1] + " 交路"
            if city == "changsha" and code == "S2":
                title = "长沙磁浮快线 S2"
            if city == "shenzhen" and code == "2/8":
                title = "2 / 8 号线贯通运营"
            self.line(
                code,
                stations,
                CLASSES.get(city, {}).get(code, "urban"),
                bright(l["cl"]),
                title if title != code + "号线" and title != code + "线" else None,
                l["lo"] == "1",
            )
        scales = []
        for axis in (0, 1):
            v = sorted(coord[axis] for coord in positions.values())
            import bisect

            def locate(x):
                rel = (x - v[0]) / (v[-1] - v[0])
                rank = (bisect.bisect_left(v, x) + bisect.bisect_right(v, x)) / (2 * len(v))
                return rect[axis] + (rect[axis + 2] - rect[axis]) * (rel * 0.65 + rank * 0.35)

            scales.append({x: locate(x) for x in v})
        for n, (x, y) in positions.items():
            self.points.setdefault(n, (scales[0][x], scales[1][y]))
            self.original.add(n)
        return self

    def regional(self, code, title, names, end=None, service="intercity", color=None, start=None, bend=0):
        """Schematic connectors with explicit hub attachment and terminal anchors."""
        names = names.split()
        if start:
            self.points.setdefault(names[0], start)
        if end:
            self.points.setdefault(names[-1], end)
        assert names[0] in self.points and names[-1] in self.points, (code, names[0], names[-1])
        previous = 0
        for i, n in enumerate(names[1:], 1):
            if n not in self.points:
                continue
            x, y = self.points[names[previous]]
            a, b = self.points[n]
            for j in range(previous + 1, i):
                t = (j - previous) / (i - previous)
                self.points[names[j]] = (x + (a - x) * t, y + (b - y) * t + bend * sin(pi * t))
            previous = i
        palette = [
            "#53c8ff",
            "#ffa977",
            "#8ed89e",
            "#ffc94b",
            "#f092d7",
            "#ab9dff",
            "#78dfd4",
            "#ff8969",
            "#bfda59",
        ]
        ring = names[0] == names[-1]
        self.line(
            code, names[:-1] if ring else names, service, color or palette[seed(code) % len(palette)], title, ring
        )
        return self

    def export(self):
        names = sorted(self.points)
        assert set(names) == {s for l in self.lines for s in l["stops"]}, self.city
        # Repel especially close station pairs in a spatial hash. Nodes with
        # different topology must never occupy exactly the same board position.
        points = dict(self.points)
        radius = 14 if len(names) > 710 else 16 if len(names) > 500 else 18
        for iteration in range(110):
            grid = defaultdict(list)
            for n in names:
                x, y = points[n]
                ix, iy = int(x / radius), int(y / radius)
                for i in range(ix - 1, ix + 2):
                    for j in range(iy - 1, iy + 2):
                        for m in grid.get((i, j), ()):
                            a, b = points[m]
                            d = hypot(a - x, b - y)
                            if d >= radius:
                                continue
                            if d < 0.00001:
                                x += 0.1
                                y += (seed(n) % 5 - 2) * 0.1
                                d = hypot(a - x, b - y)
                            w = (radius - d) / d * 0.82
                            ratio = (
                                0.5
                                if (n in self.original) == (m in self.original)
                                else 0.23 if n in self.original else 0.77
                            )
                            du, dv = (x - a) * w, (y - b) * w
                            x += du * ratio
                            y += dv * ratio
                            points[m] = a - du * (1 - ratio), b - dv * (1 - ratio)
                anchor_x, anchor_y = self.points[n]
                spring = max(0, 0.05 - iteration * 0.0007)
                points[n] = (
                    max(14, min(986, x + (anchor_x - x) * spring)),
                    max(17, min(723, y + (anchor_y - y) * spring)),
                )
                grid[ix, iy].append(n)
        membership = defaultdict(set)
        for l in self.lines:
            for n in l["stops"]:
                membership[n].add(re.sub(r"(?<=\d)[AB]$", "", l["id"]))
        stations = {}
        for n in names:
            xy = [round(q, 1) for q in points[n]]
            count = len(membership[n])
            cost = 3 if count >= 4 or (count >= 2 and n in LONG) else 2 if count >= 3 else 1
            stations[n] = xy + (["n", cost] if cost > 1 else [])
        reachable = {names[0]}
        for _ in self.lines:
            for l in self.lines:
                if reachable.intersection(l["stops"]):
                    reachable.update(l["stops"])
        assert reachable == set(names), (self.city, set(names) - reachable)
        assert len({tuple(v[:2]) for v in stations.values()}) == len(names)
        print(f"{self.city:12s} {len(names):4d} stations {len(self.lines):2d} services")
        return dict(stations=stations, lines=self.lines)


def shanghai():
    b = Board("shanghai").urban("shanghai", (126, 42, 963, 664))
    # Songjiang has a dense street-running loop with a shared corridor.
    b.points.update(
        {
            "松江大学城": (136, 447),
            "泰晤士小镇北": (20, 440),
            "锦昔路": (216, 549),
            "松江体育中心": (107, 551),
            "三新北路": (40, 551),
            "文汇路": (86, 398),
            "江田东路": (220, 480),
            "新桥": (306, 567),
            "上海松江站": (110, 663),
            "松江新城": (125, 505),
        }
    )
    b.regional(
        "金山",
        "金山铁路",
        "上海南站 莘庄 春申 新桥 车墩 叶榭 亭林 金山园区 金山卫",
        (310, 710),
        "regional",
        "#65dca4",
    )
    common = "三新北路 仓汇路 玉树路 荣乐路西林北路 人民北路 松江体育中心 谷阳北路 荣乐路通波塘 方塔北路 松东路 松卫公路 宝胜路 东兴路 联阳路 锦昔路"
    b.regional(
        "松1",
        "松江有轨电车 1 号线",
        "仓华路 " + common + " 曹农路 新庙三路 漕河路 新车公路 新站路 新镇街 新桥",
        start=(19, 553),
        service="tram",
        color="#ffc18d",
    )
    b.regional(
        "松2",
        "松江有轨电车 2 号线",
        "松江大学城 龙马路 广富林路 梅家浜路 文汇路 人民北路新松江路 新松江路西林北路 江学路 龙源路 泰晤士小镇北 泰晤士小镇西 文诚路 思贤路 "
        + common
        + " 江田东路 明南路 徐塘路 中辰路 茸惠路 茸宁路 光星路 广富林路谷阳北路 松江大学城",
        service="tram",
        color="#f689ad",
    )
    # This is a separate walk between adjacent platforms, not a zero-cost merge.
    b.regional(
        "会展", "国家会展中心 · 出站步行", "国家会展中心·2 国家会展中心·17", service="walk", color="#98a8bc"
    )
    return b


def beijing():
    b = Board("beijing").urban("beijing", (103, 147, 903, 615))
    b.points.update(
        {
            "昌平北": (416, 127),
            "延庆": (242, 23),
            "八达岭": (234, 92),
            "通州西": (677, 420),
            "雁栖湖": (566, 93),
            "南口": (318, 128),
            "怀柔北": (589, 73),
        }
    )
    x, y = b.points["西直门"]
    b.points["北京北站"] = (x - 13, y - 17)
    b.regional("京北", "西直门 · 北京北站步行换乘", "西直门 北京北站", service="walk", color="#98a8bc")
    b.regional(
        "怀密",
        "市郊铁路 · 怀柔密云线",
        "北京北站 清河站 昌平北 雁栖湖 怀柔北 黑山寺 古北口",
        (716, 26),
        "regional",
        "#c79dfe",
    )
    b.regional("通密", "市郊铁路 · 通密线", "通州西 顺义 牛栏山 怀柔 密云北", (793, 69), "regional", "#71dcfe")
    b.regional("通怀", "通密线 · 怀柔北支线", "怀柔 雁栖湖 怀柔北", service="regional", color="#71dcfe")
    b.regional(
        "副中",
        "市郊铁路 · 城市副中心线",
        "良乡 房山东 后吕村 衙门口东 北京西站 北京站 北京东 中仓 乔庄东",
        (797, 489),
        "regional",
        "#f6aa59",
        start=(72, 594),
    )
    b.regional("880专", "朱辛庄至延庆 · 公交接驳", "朱辛庄 延庆", service="shuttle", color="#99b6d9")
    b.regional("S2", "市郊铁路 S2 · 延庆", "南口 八达岭 延庆", service="regional", color="#ffc368")
    b.regional("沙城", "市郊铁路 S2 · 沙城支线", "八达岭 康庄 沙城", (121, 92), "regional", "#ffc368")
    b.regional(
        "亦T1",
        "亦庄有轨电车 T1",
        "定海园 定海园西 经海一路 亦创会展中心 荣昌东街 亦庄同仁 鹿圈东 泰河路 九号村 四海庄 太和桥北 瑞合庄 融兴街 屈庄 老观里",
        (576, 715),
        "tram",
        "#559cff",
        start=(716, 531),
    )
    return b


def guangzhou():
    b = Board("guangzhou").urban("guangzhou", (55, 113, 849, 672))
    b.points.update(
        {
            "白云机场东": (497, 97),
            "新塘南": (860, 494),
            "广州莲花山": (718, 582),
            "广州长隆": (502, 519),
            "官桥北": (618, 571),
        }
    )
    b.regional("广惠", "广惠城际 · 广州段", "广州南站 广州长隆 东环 官桥北 广州莲花山", color="#ffab68")
    b.regional(
        "广清",
        "广清城际 · 广州段",
        "广州白云站 白云湖 江高 神山 广州北站 乐同 狮岭",
        (224, 29),
        color="#60e7a3",
        bend=-20,
    )
    b.regional(
        "东环",
        "广州东环城际",
        "广州南站 大石东 广州大学城 琶洲 科韵路 岑村 龙洞 大源 帽峰山 竹料 白云机场东 机场南(1号航站楼) 机场北(T2) 花山镇 花城街 广州北站",
        color="#fb88c3",
    )
    b.regional("琶莲", "琶莲城际", "琶洲 深井 化龙南 广州莲花山", color="#85bfff")
    b.regional(
        "穗深", "穗深城际 · 广州段", "竹料 钟落潭东 九佛 佛塱 新龙 镇龙 永宁北 永宁南 新塘南", color="#cdb459"
    )
    b.regional(
        "海珠",
        "海珠有轨电车",
        "广州塔 广州塔东 猎德大桥南 琶醍 南风 会展西 会展中心 会展东 琶洲大桥南 琶洲塔 万胜围",
        service="tram",
        color="#6fdec3",
        bend=-30,
    )
    b.regional(
        "黄T1",
        "黄埔有轨电车 1 号线",
        "香雪 萝岗 线坑 市民广场 会议中心 水西 峻泰路 电车水西 北师大实验学校 长平 美洞 长岭居小学 岭头 干部健康中心 岭头东 贤江西 贤江公园 贤江 新丰路",
        (919, 161),
        "tram",
        "#fc95a3",
    )
    for short, title, link in [("长隆", "广州长隆", "汉溪长隆 广州长隆"), ("新塘", "新塘南", "新塘 新塘南")]:
        b.regional(short, title + " · 站外换乘", link, service="walk", color="#98a8bc")
    b.regional(
        "黄T2",
        "黄埔有轨电车 2 号线 · 北段",
        "香雪 黄埔图书馆 下中路 萝峰 香雪大道东 香雪公园 玉岩路 开源大道东",
        (969, 372),
        "tram",
        "#fe81cd",
        bend=-18,
    )
    return b


def shenzhen():
    b = Board("shenzhen").urban("shenzhen", (98, 88, 959, 689))
    b.regional("穗深", "穗深城际 · 深圳段", "沙井西 福海西 机场北 机场", start=(54, 164), color="#e3b952")
    b.regional(
        "龙华",
        "龙华有轨电车",
        "清湖 清龙 清湖小学 梅龙北 碧澜 文澜 大和 世纪广场 锦鲤 河西 观城 大布头 河东 石角头 新澜",
        (614, 38),
        "tram",
        "#b9ca62",
        bend=58,
    )
    b.regional(
        "龙华支", "龙华有轨电车 · 支线", "大和 东庵 高新区西 高新区 高新区东 下围", (641, 139), "tram", "#b9ca62"
    )
    return b


def chengdu():
    b = Board("chengdu").urban("chengdu", (206, 106, 953, 677))
    b.points.update(
        {
            "郫县西": (176, 157),
            "聚源": (122, 113),
            "彭州": (293, 23),
            "新业路": (308, 300),
            "晨光": (229, 209),
            "红旗大道": (174, 263),
            "安靖站": (402, 147),
        }
    )
    b.regional(
        "成灌",
        "成灌铁路",
        "火车北站 安靖站 犀浦东 犀浦 红光镇 郫县东 郫县 郫县西 安德 聚源 都江堰 青城山",
        (23, 69),
        "regional",
        "#f8a16f",
    )
    b.regional(
        "成彭",
        "成灌铁路 · 彭州支线",
        "郫县西 新民场 三道堰 马街 彭州南 步行街 彭州",
        service="regional",
        color="#f8a16f",
    )
    b.regional("离堆", "成灌铁路 · 离堆支线", "聚源 迎宾路 李冰广场 离堆公园", (137, 29), "regional", "#f8a16f")
    b.regional(
        "成蒲",
        "成蒲铁路",
        "成都西站 双流北 温江 羊马 崇州 隆兴 大邑 王泗镇 邛崃 西来 蒲江 朝阳湖",
        (35, 648),
        color="#64d8a9",
        bend=-45,
    )
    b.regional(
        "蓉2",
        "蓉 2 号线 · 有轨电车",
        "成都西站 联工 土龙路 新业路 锦城学院 电子科大 合信路 合作路 天欣路 安埠 天映路 天源路 德富大道 红旗大道 红展东路 大禹东路 花石 晨光 何公路 望丛祠 梨园路 郫县西",
        service="tram",
        color="#63c6fa",
    )
    b.regional(
        "双流", "双流机场 · 出站步行", "双流机场2航站楼 双流机场2航站楼东", service="walk", color="#98a8bc"
    )
    b.regional(
        "蓉2支",
        "蓉 2 号线 · 支线",
        "新业路 百叶路 晨风 天河路 龙吟 交大犀浦校区 犀方路 国宁 大田 西华大学 双林村 金土 技师学院 仁和",
        (235, 93),
        "tram",
        "#63c6fa",
        bend=-17,
    )
    return b


def chongqing():
    b = Board("chongqing").urban("chongqing", (91, 98, 856, 654))
    b.points.update({"龙兴站": (881, 227), "古路": (796, 95), "珞璜南": (531, 711), "迎龙站": (903, 504)})
    b.regional(
        "东环铁",
        "重庆枢纽东环 · 机场支线",
        "重庆北站北广场 江北机场T3航站楼 古路 龙兴站 庙坝站 迎龙站 重庆东站 南彭 珞璜东 珞璜南",
        service="regional",
        color="#6bdbd9",
    )
    return b


def hangzhou():
    b = Board("hangzhou").urban("hangzhou")
    return b


def wuhan():
    b = Board("wuhan").urban("wuhan", (116, 88, 800, 628))
    for l in b.lines:
        if l["id"] == "12":
            l["loop"] = True
    b.points.update({"天河街": (271, 103), "庙山": (650, 575)})
    b.regional(
        "武咸",
        "武咸城际 · 武汉段",
        "武昌火车站 南湖东 汤逊湖 庙山 普安 纸坊东 乌龙泉南 土地堂东 山坡东",
        (633, 718),
        color="#f18d9d",
    )
    b.regional(
        "汉孝", "汉孝城际 · 武汉段", "汉口火车站 后湖 金银潭 盘龙城 天河机场 天河街", (32, 30), color="#c7dc76"
    )
    b.regional("武石", "武石城际 · 武汉段", "武汉火车站 花山南 城际左岭", (920, 276), color="#ffba62")
    for code, stops in [
        ("汉口北廊", "汉口火车站 汉口站北广场"),
        ("武昌东廊", "武昌火车站 武昌站东广场"),
        ("武汉东廊", "武汉火车站 武汉站东广场"),
        ("武汉西廊", "武汉火车站 武汉站西广场"),
    ]:
        b.regional(code, code + " · 出站步行", stops, service="walk", color="#98a8bc")
    b.points.update(
        {"当代国际花园": (719, 554), "工程大学": (788, 496), "奥体中心": (813, 576), "华中大": (651, 450)}
    )
    b.regional(
        "光L1",
        "光谷有轨电车 L1",
        "华中大 珞雄路 常青藤路 创业街 雄楚大道 新竹路 武汉职院 光谷天地 软件园路 当代国际花园 光谷大道 工程大学 流芳园横路 高新四路 高新五路 佛祖岭",
        service="tram",
        color="#65ddc3",
    )
    b.regional(
        "光L2",
        "光谷有轨电车 L2",
        "汤逊湖 三园路 华中科技园 武大园 万科城市花园 当代国际花园 光谷大道 工程大学 仪表学校 国际网球中心 奥体中心 奥风路 大吕路 光谷四路 光谷五路 花溪路 神墩五路 高科园路 高科园二路 高新二路 神墩三路 光谷七路 华为武汉基地 九峰一路 光谷植物园",
        (963, 514),
        "tram",
        "#f4b768",
        bend=-13,
    )
    b.regional(
        "车T1",
        "车都有轨电车 T1",
        "沌阳大道 水府街 车城大道 滨湖社区 莲湖路 枫树一路 枫树三路 枫树四路 枫树五路 枫树六路 武汉商学院 格力电器 东风大道 硃山湖大道 硃山湖北 硃山湖南 硃山 凤凰苑 黄陵正街 幸福桥 蒲潭 官莲湖车辆基地 得胜港",
        (34, 681),
        "tram",
        "#62b5e2",
        bend=-75,
    )
    return b


def nanjing():
    b = Board("nanjing").urban("nanjing")
    b.regional(
        "河西",
        "河西有轨电车",
        "奥体中心东门 富春江西街 元通 博览中心东门 江山大街 友谊桥 平良大街 吴侯街 龙王大街 天保街 保双街 保双街东 鱼嘴",
        service="tram",
        start=(296, 385),
        color="#6ee3cd",
    )
    b.regional(
        "麒麟",
        "麒麟有轨电车",
        "马群 百水桥路 马高路 北湾营街 天泉路 南湾营街 天兴路 启迪大街 麒麟生态公园 光华路 水街坊 智汇路 石杨路",
        service="tram",
        color="#71d6a7",
        bend=56,
    )
    return b


def xian():
    b = Board("xian").urban("xian", (123, 53, 919, 677))
    b.regional("西户", "西户铁路", "阿房宫南 户县", (143, 708), "regional", "#e0ae53")
    return b


def changsha():
    b = Board("changsha").urban("changsha", (113, 135, 877, 550))
    b.points.update({"暮云": (462, 592), "麓谷": (244, 99), "先锋": (420, 489)})
    b.regional(
        "长株潭",
        "长株潭城际 · 长沙段",
        "长沙西 麓谷 尖山 谷山 八方山 观沙岭 开福寺 长沙火车站 树木岭 香樟路 湘府路 洞井 先锋 芙蓉南 暮云",
        start=(74, 48),
        color="#f6a24d",
        bend=40,
    )
    return b


def zhengzhou():
    b = Board("zhengzhou").urban("zhengzhou", (103, 111, 817, 699))
    b.regional("郑开", "郑开城际 · 郑州段", "郑州东站 贾鲁河 绿博园", (955, 194), color="#59d6d8")
    b.regional("郑焦", "郑焦城际 · 郑州段", "郑州火车站 南阳寨 黄河景区", (164, 78), color="#efb457")
    b.regional("郑机", "郑机城际", "郑州东站 南曹 孟庄 新郑机场 郑州航空港站", color="#e981d9", bend=-36)
    return b


def suzhou():
    b = Board("suzhou").urban("suzhou", (149, 48, 969, 676))
    b.points["龙康路"] = (102, 219)
    b.regional(
        "苏T1",
        "苏州有轨电车 1 号线",
        "狮子山 新区公园 何山路 白马涧生态园 马涧路 阳山南 高新区管委会 龙山路 嘉陵江路 龙康路 秀岸 绣品街北 石帆 西洋山",
        (18, 152),
        "tram",
        "#70dec5",
    )
    b.regional(
        "苏T2",
        "苏州有轨电车 2 号线",
        "龙康路 漓江路 恩顾山 白龙桥 树山 通安 华通花园南 建通桥 虎疁 兴贤桥北 鸿福路 文昌路",
        (349, 108),
        "tram",
        "#eb8ecd",
    )
    b.regional("苏T支", "苏州有轨电车 2 号线 · 支线", "鸿福路 苏州新区火车站", service="tram", color="#eb8ecd")
    return b


def tianjin():
    b = Board("tianjin").urban("tianjin")
    # Isolated northern section of Z4. Model the surface connection as
    # a single shuttle leg, not a direct metro transfer or a through train.
    b.regional("滨接", "滨海地面接驳 · 游戏折算", "东海路 北塘", service="shuttle", color="#b4c4da")
    return b


def qingdao():
    b = Board("qingdao").urban("qingdao", (35, 124, 960, 695))
    x, y = b.points["农业大学"]
    b.regional(
        "城T",
        "城阳有轨电车",
        "城阳批发市场 民生公园 明阳路 农业大学 长城路 春城路 国城路 靖城路 白云山公园 贤城路 前旺疃 青特小镇",
        start=(x - 95, y + 58), end=(x + 248, 28), service="tram", color="#7ceaa6", bend=-18,
    )
    return b


def ningbo():
    b = Board("ningbo").urban("ningbo", (89, 47, 952, 689))
    b.regional("甬余", "宁波至余姚城际", "宁波火车站 余姚站", end=(24, 69), service="intercity")
    return b


def shijiazhuang():
    return Board("shijiazhuang").urban("shijiazhuang")


def xuzhou():
    return Board("xuzhou").urban("xuzhou")


def wuxi():
    return Board("wuxi").urban("wuxi")


def nanning():
    return Board("nanning").urban("nanning")


def nanchang():
    return Board("nanchang").urban("nanchang")


if __name__ == "__main__":
    args = argparse.ArgumentParser()
    args.add_argument("--download", action="store_true")
    if args.parse_args().download:
        CACHE.mkdir(parents=True, exist_ok=True)
        for city, code in CITIES.items():
            with urlopen(
                f"https://map.amap.com/service/subway?srhdata={code}_drw_{city}.json", timeout=30
            ) as response:
                data = response.read()
                assert json.loads(data)["l"]
                (CACHE / (city + ".json")).write_bytes(data)
    maps = [
        shanghai,
        guangzhou,
        beijing,
        shenzhen,
        chengdu,
        chongqing,
        hangzhou,
        wuhan,
        nanjing,
        xian,
        changsha,
        zhengzhou,
        suzhou,
        tianjin,
        qingdao,
        ningbo,
        shijiazhuang,
        xuzhou,
        wuxi,
        nanning,
        nanchang,
    ]
    results = {make.__name__ + "-full": make().export() for make in maps}
    (ROOT / "src/maps/networks.json").write_text(
        json.dumps(results, ensure_ascii=False, separators=(",", ":")) + "\n"
    )
