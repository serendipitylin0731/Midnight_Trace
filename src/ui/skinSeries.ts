// Purchase, fitting room and stage all use the same edition ID. Older
// single releases remain in the permanent collection.
export const series = {
  lantern: '灯市夜行',
  academy: '暮钟学社',
  classic: '常驻精选',
}
export type Series = keyof typeof series
export const performances = { origami: '放飞纸鹤', orrery: '推演星轨' }
export type Performance = keyof typeof performances
type Release = { series: Series; story: string; performance?: Performance }
export const releases: Record<string, Release> = {
  'skin-crane': {
    series: 'lantern',
    story: '零点前折的最后一只鹤，替没赶上末班车的人把家书捎回去。',
    performance: 'origami',
  },
  'skin-fox': {
    series: 'lantern',
    story: '穿过灯市，数到第九盏绛灯时停步。面具下，她已经认出了你。',
  },
  'skin-guide': {
    series: 'lantern',
    story: '狮头一点，两侧的人群便让出一条小路。走丢的孩子坐上了他的肩膀。',
  },
  'skin-ink': {
    series: 'lantern',
    story: '她在站口支起小摊，替人写春联。每张落款处都藏着一条游向故乡的金鱼。',
  },
  'skin-copper': {
    series: 'lantern',
    story: '锣鼓声把站台震得发颤。他却能听清，闸门外还有谁的脚步没跟上。',
  },
  'skin-dispatch': {
    series: 'lantern',
    story: '她举起怀表，等秒针越过十二。那一刻，全线列车一同鸣笛。',
  },
  'skin-nova': {
    series: 'academy',
    story: '她在指尖拨动星仪。连起一颗颗亮星，正好是从天文台回宿舍的末班线。',
    performance: 'orrery',
  },
  'skin-mint': {
    series: 'academy',
    story: '校园里最后一棵变黄的银杏，就在旧站房旁。她在标本袋上写下了秋天的到站时间。',
  },
  'skin-dealer': {
    series: 'academy',
    story: '棋社的第一道习题，白方先行。教授捏着那匹马，等一个敢于弃子的对手。',
  },
  'skin-clock': {
    series: 'academy',
    story: '校际接力赛的终点设在车站。发令旗落下，秒针和脚步一同出发。',
  },
  'skin-lens': {
    series: 'academy',
    story: '她把毕业照翻到背面。二十年前，这座钟楼下还有一条通往海边的支线。',
  },
  'skin-engineer': {
    series: 'academy',
    story: '旧图纸缺了最后一页。她用一整个秋天，把这台小火车重新开上沙盘。',
  },
}
export const skinSeries = (id: string): Series => releases[id]?.series ?? 'classic'
