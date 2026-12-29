"""Regenerate the built-in selection chart without a runtime mapping service.

Usage: python scripts/atlas.py <china.json> (Python 3 + msgpack).
Source: https://geojson.cn/api/data/atlas/china/china.json
GeoJSON.CN, topology 1.7.0. Read the compressed MessagePack format delivered
by the atlas, and fail on schema changes rather than silently losing islands.
"""

import gzip
import json
import math as q
import sys
from collections import Counter
from pathlib import Path

import msgpack

source = Path(sys.argv[1]).read_bytes()
if source.startswith(b"\x1f\x8b"):
    source = gzip.decompress(source)
g = msgpack.unpackb(source, raw=False)
geo = g["objects"]["default"]["geometries"]
assert len(geo) == 36 and g["meta"]["version"] == "1.7.0"
assert [a["properties"]["name"] for a in geo[-2:]] == ["十段线", "南海诸岛"]
# Representative downtown coordinates for each schematic, independent of
# the projection used for the actual game boards.
locations = {
    "shanghai": (121.4737, 31.2304),
    "guangzhou": (113.264, 23.13),
    "beijing": (116.407, 39.904),
    "shenzhen": (114.058, 22.543),
    "chengdu": (104.066, 30.572),
    "chongqing": (106.552, 29.563),
    "hangzhou": (120.155, 30.274),
    "wuhan": (114.305, 30.593),
    "nanjing": (118.797, 32.061),
    "xian": (108.94, 34.342),
    "changsha": (112.938, 28.228),
    "zhengzhou": (113.625, 34.747),
    "suzhou": (120.585, 31.299),
    "tianjin": (117.20, 39.084),
    "qingdao": (120.382, 36.067),
    "ningbo": (121.55, 29.87),
    "shijiazhuang": (114.515, 38.043),
    "xuzhou": (117.285, 34.205),
    "wuxi": (120.312, 31.49),
    "nanning": (108.32, 22.82),
    "nanchang": (115.858, 28.683),
}

# Albers equal area with standard parallels at 25 and 47 degrees north.
p1, p2 = q.radians(25), q.radians(47)
n = (q.sin(p1) + q.sin(p2)) / 2
c = q.cos(p1) ** 2 + 2 * n * q.sin(p1)


def project(lon, lat):
    r = q.sqrt(c - 2 * n * q.sin(q.radians(lat))) / n
    a = n * q.radians(lon - 105)
    return r * q.sin(a), r * q.cos(a)


def decode(arc):
    x = y = 0
    for u, v in arc:
        x += u
        y += v
        yield x, y


def indices(arcs):
    if isinstance(arcs, int):
        yield arcs if arcs >= 0 else ~arcs
    else:
        for a in arcs:
            yield from indices(a)


inset = set(indices(geo[35]["arcs"])) | set(indices(geo[34]["arcs"]))
counts = Counter(indices([region["arcs"] for region in geo[:34]]))
sx, sy = g["transform"]["scale"]
tx, ty = g["transform"]["translate"]
raw = [list(decode(a)) for a in g["arcs"]]
islands = [p for i in inset for p in raw[i]]
ix, iy = min(p[0] for p in islands), max(p[1] for p in islands)
assert not inset.intersection(counts)
points = [[project(sx * x + tx, sy * y + ty) for x, y in arc] for arc in raw]
xs, ys = zip(*(p for i in counts for p in points[i]))
west, north = min(xs), min(ys)
scale = 693 / (max(ys) - north)


def pos(x, y):
    return round(70 + (x - west) * scale, 1), round(17 + (y - north) * scale, 1)


# Keep the separate maritime inset upright, with its original scale ratio.
for i, arc in enumerate(points):
    if i in inset:
        points[i] = [
            (round(836 + (x - ix) * 0.127, 2), round(585 + (iy - y) * 0.074, 2))
            for x, y in raw[i]
        ]
    else:
        points[i] = [pos(*pt) for pt in arc]


def polyline(ids, close=True):
    joined = []
    for j in ids:
        part = points[j] if j >= 0 else reversed(points[~j])
        for p in part:
            if not joined or p != joined[-1]:
                joined.append(p)
    if close and len(joined) > 1 and joined[-1] == joined[0]:
        joined.pop()
    if len(joined) == 1:
        joined.append((joined[0][0] + 0.1, joined[0][1]))
    return "M" + " ".join("%g,%g" % p for p in joined) + ("Z" if close else "")


def shapes(region):
    polygons = region["arcs"]
    if region["type"] == "Polygon":
        polygons = [polygons]
    return "".join(polyline(ring) for polygon in polygons for ring in polygon)


atlas = {
    "source": g["meta"],
    "pins": {k: pos(*project(*v)) for k, v in locations.items()},
    "regions": [shapes(region) for region in geo[:34]],
    "inset": shapes(geo[35]),
    "maritime": "".join(polyline(ids, False) for ids in geo[34]["arcs"]),
}
target = Path(__file__).resolve().parents[1] / "src/maps/atlas.json"
target.write_text(json.dumps(atlas, ensure_ascii=False, indent=2) + "\n")
