import { readFile, writeFile } from 'node:fs/promises'
import { abilities, skillChoices, unlockLevels } from '../src/game/abilities'
import { reachLabel } from '../src/game/sight'
import { cards } from '../src/game/cards'
import { devices } from '../src/game/devices'
import { links, linkNames, linkDetail } from '../src/game/links'
import { incidents } from '../src/game/operations'
import { organizations, roles, teams, roleIds, teamName } from '../src/game/roles'
import { sites, stories, events } from '../src/game/stories'
import { packages } from '../src/game/supplies'
import { cityBoard, modes } from '../src/maps/catalog'
import { contracts } from '../src/ui/contracts'

const count = (items: object) => Object.keys(items).length
const names = { ...teamName, both: '通用' }
const detail = (id: string) => {
  const a = abilities[id]
  return '**' + a.name + '**（' + a.cooldown + ' 轮）' + a.desc
}
const out = [
  '# 零时暗线 · 随车图鉴',
  '',
  '本页由游戏配置生成。按名称可在页面内查找。行动顺序、费用和判定见[规则](rules.md)，地图收录见[线路说明](maps.md)。',
  '',
  '共 ' +
    count(roles) +
    ' 名特员、' +
    new Set(Object.keys(roles).flatMap(skillChoices)).size +
    ' 种主动技能、' +
    count(links) +
    ' 种组织联动、' +
    count(cards) +
    ' 张道具和 ' +
    (events.length + stories.length + count(incidents)) +
    ' 种事件。另有 ' +
    contracts.length +
    ' 项城市委托。',
  '',
  '## 选择主动技能',
  '',
  '在特员档案查看被动和主动技能。升级消耗手册、芯片、行程币和配方材料。同名卡可在背包里用于特员调货。B 级有 1 项主动，A 级 2 项，S 级 3 项，SR 级 4 项。盲选时保留被动并装备一项已解锁的主动。主线的指定阵容提供关卡内支援。括号内是基础冷却时间。每次行动最多发动一项主动技能。满足条件的道具可连续使用，手牌最多持有 3 张。自己回合掷骰前后都可丢弃道具，不消耗行动点。',
  '',
  '视野和投放按轨道最短站数计算，换乘不加站。个人视野免费显示有无敌方信号，也能发现附近的敌方陷阱。隐身免显，假人会亮，同站只亮一次。夜渡盟照常看见巡轨署全员。巡轨署放圈或选择监听中心不能超过投放距离，增幅只扩大覆盖范围。表内是大图数值，中图投放距离乘 0.85，小图乘 0.65，四舍五入。小图视野上限 2 站。',
  '',
  '部分 SR 特员会解锁下列通用技能之一。',
  '',
  ...['pace', 'assist'].map((id) => '- ' + detail(id)),
  '',
  '第 3、7、11 轮起，每隔 4 轮，轮到自己行动时从所属组织的 6 张补给中抽 1 张。排除手上已有的牌。补给池公开，抽到的牌只对自己可见。',
  '',
  '![五十名特员的立体模型](characters.png)',
]
function table(header: string[], rows: string[][]) {
  const row = (cells: string[]) =>
    '|' + cells.map((c) => c.replaceAll('|', '&#124;').replaceAll('\n', ' ')).join('|') + '|'
  out.push('', row(header), row(header.map(() => '---')), ...rows.map(row), '')
}
for (const side of ['runner', 'hunter'] as const) {
  out.push('', '## ' + names[side] + '特员')
  for (const org of teams[side]) {
    const team = organizations[org]
    out.push(
      '',
      '### ' + team.name,
      '',
      team.motto,
      '',
      '组织补给　' + packages[org].map((id) => cards[id].name).join('、'),
    )
    table(
      ['特员', '评级', '基础范围', '被动', '主动技能与解锁等级'],
      roleIds(side)
        .filter((id) => roles[id].org === org)
        .map((id) => {
          const r = roles[id]
          return [
            r.name,
            r.rank,
            reachLabel(id),
            '**' + r.skill + '**　' + r.desc,
            skillChoices(id)
              .map((k, i) => unlockLevels(id)[i] + ' 级　' + detail(k))
              .join('<br>'),
          ]
        }),
    )
  }
  out.push(
    '## ' + names[side] + '联动',
    '',
    '出场顺序决定配对。每人和同阵营下一席配对，末席接回首席。在特员档案的「组织搭档」中，用一张本人的同名卡永久激活与一个组织的联动。只有本人已激活下一席对应的组织时才能触发，同组织也适用。反向需独立激活。开局锁定，队友离场后保留。',
  )
  table(
    ['组织搭配', '名称', '触发轮次与效果'],
    links.filter((t) => teams[side].includes(t.orgs[0])).map((t) => [linkNames(t), t.name, linkDetail(t)]),
  )
}
out.push(
  '## 道具',
  '',
  '自由对局默认空手开局，只有被动特性可以发放起手牌。主线残局沿用接手时的手牌。每人最多持有 3 张牌。随机抽取时优先从本阵营可用且尚未持有的牌中取一张。满手牌时，补给站改为偶遇事件，交换站可替换末张。常规抽卡溢出则转为下次行动点 +1。',
)
for (const side of ['both', 'runner', 'hunter'] as const) {
  const group = Object.values(cards).filter((v) => v.side === side)
  out.push('', '### ' + names[side] + '道具（' + group.length + '）')
  table(
    ['名称', '类别', '效果'],
    group.map((v) => [v.name, v.family, v.desc]),
  )
}
out.push(
  '### 站点装置',
  '',
  '每方在同一站只有一个装置，新装置替换旧装置。可看见己方装置和本人视野内的敌方陷阱。除提前触发消耗或保洁清除外，放置当轮和接下来两轮有效。',
)
table(
  ['名称', '对象', '效果'],
  Object.values(devices).map((v) => [v.name, v.good ? '己方' : '对方', v.desc]),
)
out.push(
  '## 机会站',
  '',
  '两方都能看到位置和站点类型。每次刷新，每方对每个站有一次领取机会。己方取走后，对手依然能用。',
)
table(
  ['名称', '标记', '停靠效果'],
  Object.values(sites).map((s) => [s.name, s.symbol, s.desc]),
)
out.push('## 偶遇事件（' + events.length + '）')
table(
  ['名称', '可被护盾抵消', '效果'],
  events.map((e) => [e.name, e.bad ? '是' : '', '' + e.desc]),
)
out.push('## 岔路故事（' + stories.length + '）')
table(
  ['场景', '选择一', '选择二'],
  stories.map((s) => [
    '**' + s.name + '**　' + s.scene,
    ...s.options.map((o) => '**' + o.label + '**　' + o.desc),
  ]),
)
out.push(
  '## 全城事件（' + count(incidents) + '）',
  '',
  '有全城事件时，会预告下一次的轮数与内容。下列效果仅在对应轮次生效。',
)
table(
  ['名称', '效果'],
  Object.values(incidents).map(([a, b]) => [a, b]),
)
out.push(
  '## 城市委托',
  '',
  '选择一名本地操控的特员，在同一局中完成对应的两项目标。委托只用于收集纪念车票，不影响对局属性。',
)
table(
  ['地图', '阵营', '车票', '地图规则', '目标一', '目标二'],
  contracts.map((r) => [
    cityBoard(r.city).title,
    names[r.side],
    r.name,
    modes[cityBoard(r.city).mode!].name,
    ...r.goals.map((g) => g.text.trim()),
  ]),
)
out.push('更新游戏配置后，运行 `npm run handbook` 重新生成本页。', '')
const path = 'docs/handbook.md'
const body = out.join('\n').replace(/\n{3,}/g, '\n\n')
if (process.argv.includes('--check')) {
  if ((await readFile(path, 'utf8')) !== body) throw Error('图鉴需要更新，请运行 npm run handbook')
} else await writeFile(path, body)
