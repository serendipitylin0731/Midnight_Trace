import { readFile, writeFile } from 'node:fs/promises'
import { fullMaps } from '../src/maps/full'
import { cityBoard } from '../src/maps/catalog'
import { lineName, network, tariffs } from '../src/game/rail'

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0).toLocaleString('en-US')
const stops = sum(fullMaps.map((m) => Object.keys(m.stations).length))
const total = sum(fullMaps.map((m) => m.lines.length))
const lines = [
  '# 棋盘交路总表',
  '',
  '这份目录直接读取游戏里的静态棋盘。' +
    fullMaps.length +
    ' 座城市共有 ' +
    stops +
    ' 个站点、' +
    total +
    ' 条基础交路与站外连接。在游戏中打开「线路筛选 → 全网站序」可逐站查看、切换方向和估算费用。收录依据与实际运营的区别见[线路说明](maps.md)。',
  '',
  '一条线路若存在 A / B 两种交路，分两行列出。个别贯通运营区段按一条交路处理。车站数按游戏内合并换乘后的站点统计，每座城市单独计数。加总各线路的沿线站数则会重复计算。每张图还列出全网追逃的中心参考站与候选出口，以及仅供星环专列赛制使用的虚构环线。实际可选的出生站按本局出口和安全间距计算，详见[开局规则](rules.md)。',
  '',
  fullMaps.map((m) => '[' + m.name + '](#' + m.name + ')').join(' · '),
  '',
]
for (const m of fullMaps) {
  const graph = network(m)
  const orbit = cityBoard(m.name, 'orbit').lines.find((l) => l.service === 'orbit')!
  lines.push(
    '## ' + m.name,
    '',
    m.title +
      ' · ' +
      Object.keys(m.stations).length +
      ' 站 · ' +
      graph.hubs.size +
      ' 个换乘站 · ' +
      m.lines.length +
      ' 条基础交路与连接。' +
      m.description,
    '',
    '**中心参考站**　' + m.runnerStarts.join('、'),
    '',
    '**候选出口**（' + m.exits.length + ' 选 ' + m.settings.gates + '）　' + m.exits.join('、'),
    '',
    ...Object.entries(m.teamZones ?? {}).flatMap(([size, zone]) =>
      zone?.near
        ? [
            '**' +
              size +
              ' 近端轮换**　' +
              zone.near.pool.join('、') +
              ' 中开 ' +
              zone.near.count +
              ' 处，其余名额从其他候选出口抽取。',
            '',
          ]
        : [],
    ),
    '**虚构星环**　' + orbit.stops.join(' → ') + ' → ' + orbit.stops[0],
    '',
    '|标记|交路|类型|站数|起讫或环线沿途站|',
    '|---|---|---|---:|---|',
  )
  for (const l of m.lines) {
    const s = l.stops
    const ends = l.loop
      ? '环线，途经' + s.filter((_, i) => i % Math.ceil(s.length / 4) === 0).join('、')
      : s[0] + ' ↔ ' + s.at(-1)
    lines.push(
      '|' + [l.id, lineName(l.id, m), tariffs[l.service ?? 'urban'].name, s.length, ends].join('|') + '|',
    )
  }
  lines.push('', '<details>', '<summary>' + m.name + '各交路完整站序</summary>', '')
  for (const l of m.lines)
    lines.push(
      '- **' +
        lineName(l.id, m) +
        '**　' +
        l.stops.join(' → ') +
        (l.loop ? ' → ' + l.stops[0] + '（成环）' : ''),
    )
  lines.push('', '</details>', '')
}
lines.push('线路调整后，运行 `npm run lines` 重新生成本页。', '')
const output = 'docs/full-regions.md'
const body = lines.join('\n')
if (process.argv.includes('--check')) {
  if ((await readFile(output, 'utf8')) !== body) throw Error('站序表已过期，请运行 npm run lines')
} else await writeFile(output, body)
