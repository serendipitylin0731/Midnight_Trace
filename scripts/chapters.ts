import { readFile, writeFile } from 'node:fs/promises'
import { practices } from '../src/ui/hub/FieldLesson'
import { roles, organizations, teamName } from '../src/game/roles'
import { cityBoard } from '../src/maps/catalog'
import {
  chapters,
  lessons,
  lessonMentor,
  lessonRecruit,
  prizeFor,
  repeatDrops,
  stageCost,
  stages,
  staminaCap,
  staminaInterval,
  trainingPrize,
} from '../src/ui/hub/campaign'
import { conditions } from '../src/ui/hub/endgame'
import { coinLabel, coinRange } from '../src/ui/hub/coinRewards'
import {
  loot,
  materialById,
  stockEntries,
  supply,
  type Material,
  type Supplies,
} from '../src/ui/hub/materials'

const mission = (id: string) => roles[id].name
const rewards = [...lessons.map((_, i) => trainingPrize(i)), ...stages.map((t) => prizeFor(t, true))]
function summary(...prizes: Supplies[]) {
  const r = prizes.reduce((a, prize) => supply(a, prize), loot())
  const ranges = prizes.map((prize) => coinRange(prize.coins))
  const min = ranges.reduce((sum, range) => sum + range.min, 0)
  const max = ranges.reduce((sum, range) => sum + range.max, 0)
  return [
    r.tickets + ' 张零时车票',
    min + '–' + max + ' 枚行程币',
    r.manuals + ' 本手册',
    r.chips + ' 枚芯片',
  ].join('、')
}
const materials = (r: Supplies) =>
  stockEntries(r.stock)
    .map(([k, n]) => materialById[k].name + ' ×' + n)
    .join('、')
const dropLabel = ({ id, chance }: { id: Material; chance: number }) =>
  materialById[id].name + ' ' + chance + '%'
const table = [
  '# 零时暗线 · 章节与关卡',
  '',
  '[大厅与培养](hub.md) · [技能和道具](handbook.md) · [地图规则](variants.md)',
  '',
  '主线共有 ' +
    rewards.length +
    ' 关。教学首通和其余关卡的单局三星首通奖励合计 ' +
    summary(...rewards) +
    '，另有五个系列的专用材料。每关首次奖励只结算一次。任务奖励单独领取。',
  '',
  '第一章起，挑战主线关卡消耗体力。体力上限为 ' +
    staminaCap +
    ' 点，每 ' +
    staminaInterval / 60000 +
    ' 分钟恢复 1 点。教学关和自由实战不消耗体力。',
  '',
  '第一章起，星级只看你操控的特员，队友表现和阵营胜负不影响判定。达成主目标即可过关并解锁代理。首次手动在同一局完成三个个人目标时，发放该关的三星首通奖励。分多局累计的星星只计入进度。',
  '',
  '一星、二星通关，领过首通奖励后的再次通关，以及代理均结算常规奖励。代理与手动挑战消耗相同的体力。行程币在标明的区间内逐局随机发放，代理多次时逐局抽取后合计。常规奖励另有机会获得一件材料，每日不限件数。下表列出每件材料的掉落率，其余概率为仅获行程币。',
  '',
  '## 第零章 · ' + chapters[0][0],
  '',
  '每两节合计获得 ' +
    summary(rewards[0], rewards[1]) +
    '，另得表中的材料和一名 A 级特员。已拥有时获得同名卡，可在背包中用于特员调货。教学关不消耗体力，仅首通发放奖励，重练无掉落，不支持代理。',
  '',
  '|关卡|实操|首通特员|首通材料|',
  '|---|---|---|---|',
  ...lessons.map(([name, focus], i) =>
    [
      '',
      '0-' + (1 + i) + ' ' + name,
      focus,
      lessonRecruit(i) ? mission(lessonMentor(i)) + '（' + teamName[roles[lessonMentor(i)].side] + '）' : '—',
      materials(rewards[i]),
      '',
    ].join('|'),
  ),
  '',
  '通关前一章后才开放下一章。第一章起只可派遣自己拥有的同阵营特员。表中列出推荐人选，可点「换人」选择其他已拥有的特员。组织专属行动只能使用该组织成员。首个目标决定是否过关，两个附加目标可在后续通关时分别补齐。表中轮数含接管当轮。',
]
for (const [n, [title, tag]] of chapters.entries()) {
  if (!n) continue
  const part = stages.filter((t) => t.chapter === n)
  const regular = part[0],
    end = part.at(-1)!
  table.push(
    '',
    '## 第' + n + '章 · ' + title,
    '',
    tag,
    '',
    '普通关三星首通得 ' +
      summary(prizeFor(regular, true)) +
      '。章末三星首通得 ' +
      summary(prizeFor(end, true)) +
      '。另有表中材料。普通关和章末关的常规奖励分别为 ' +
      coinLabel(prizeFor(regular, false).coins) +
      '、' +
      coinLabel(prizeFor(end, false).coins) +
      ' 枚行程币。',
    '',
    '|关卡|消耗体力|地图 · 剩余轮数|阵营 · 局势|推荐人选|过关目标|附加目标|三星首通材料|常规材料掉落率|',
    '|---|---|---|---|---|---|---|---|---|',
  )
  for (const t of part) {
    const code = t.id + ' ' + t.title
    table.push(
      [
        '',
        t.finale ? '**' + code + '**' : code,
        stageCost(t),
        cityBoard(t.city).title + ' · ' + t.rounds + ' 轮',
        teamName[t.side] +
          ' · ' +
          conditions[t.scene].title +
          (t.organization ? '<br>限定 · ' + organizations[t.organization].name : '') +
          (practices[t.id] ? '<br>实训 · ' + practices[t.id]!.title : ''),
        t.options.map(mission).join('、'),
        t.goals[0].text,
        t.goals
          .slice(1)
          .map((g) => g.text)
          .join('<br>'),
        materials(prizeFor(t, true)),
        repeatDrops(t).map(dropLabel).join('<br>'),
        '',
      ].join('|'),
    )
  }
}
const path = 'docs/chapters.md'
const body = table.join('\n') + '\n'
if (process.argv.includes('--check')) {
  if ((await readFile(path, 'utf8')) !== body) throw Error('章节表需要更新，请运行 npm run chapters')
} else await writeFile(path, body)
