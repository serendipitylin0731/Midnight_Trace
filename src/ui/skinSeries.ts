// Purchase, fitting room and stage all use the same edition ID. Older
// single releases remain in the permanent collection.
export const series = {
  lantern: '灯市夜行',
  classic: '常驻精选',
}
export type Series = keyof typeof series
type Release = { series: Series; story: string; performance?: string }
export const releases: Record<string, Release> = {
  'skin-crane': {
    series: 'lantern',
    story: '零点前折的最后一只鹤，替没赶上末班车的人把家书捎回去。',
    performance: '放飞纸鹤',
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
}
export const skinSeries = (id: string): Series => releases[id]?.series ?? 'classic'
