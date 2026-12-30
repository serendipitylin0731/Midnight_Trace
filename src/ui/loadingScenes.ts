// These are independent story illustrations. No character portrait, city
// model, skin, unlock state or game random stream is consulted by the loader.
export const scenes = [
  // [file, caption, cast, essential bounds (left, top, right, bottom) in %].
  ['moon', '隔窗听月', '月相', [16, 3, 84, 60]],
  ['fox', '灯下狐踪', '赤狐', [17, 0, 81, 55]],
  ['ferry', '紫藤藏舟', '摆渡', [9, 9, 84, 59]],
  ['engineer', '最后一颗螺栓', '工匠', [21, 1, 89, 73]],
  ['truce', '休战三十秒', '白鸽 · 猞猁', [22, 0, 89, 67]],
  ['race', '抢先半步', '滑轮 · 王牌', [22, 0, 90, 63]],
  ['clue', '茶凉之前', '罗盘 · 摄影师', [21, 5, 89, 82]],
  ['origami', '纸鹤乘风', '风筝 · 纸鸢', [17, 9, 89, 61]],
  ['duet', '分你一半耳机', '堡垒 · 锦鲤', [17, 8, 79, 65]],
  ['undertow', '一窗之隔', '暗潮 · 舵手', [18, 0, 89, 62]],
  ['heist', '失窃前夜', '墨客 · 琥珀 · 红桃', [19, 8, 90, 80]],
  ['rushhour', '擦肩而过', '飞影 · 调度员 · 猎犬', [8, 1, 93, 74]],
  ['harbor', '港口六点钟', '', [19, 11, 85, 71]],
  ['cloudsea', '云上松亭', '', [12, 12, 82, 76]],
  ['koi', '游灯入梦', '', [6, 6, 80, 60]],
  ['orbit', '星河倒影', '', [12, 13, 88, 72]],
  ['sanctuary', '白鹿旧站', '', [16, 14, 86, 72]],
  ['tideline', '盛夏沿海线', '', [16, 18, 77, 68]],
  ['snowfall', '城门初雪', '', [14, 9, 89, 65]],
  ['abyss', '与鲸同行', '', [28, 0, 98, 59]],
  ['apricot', '等一班秋天', '', [27, 17, 89, 70]],
  ['terraces', '云间镜田', '', [21, 16, 84, 65]],
  ['mirage', '大漠长风', '', [12, 4, 87, 76]],
  ['switchyard', '雷暴过境', '', [21, 7, 86, 61]],
] as const

// Keep the focus box above the footer. If covering the entire viewport
// would cut into it, extend only the outer margins, never stretch the art.
export function sceneFrame(bounds: (typeof scenes)[number][3], viewport: number, source: number) {
  const [left, top, right, bottom] = bounds.map((n) => n / 100)
  const min = source * Math.max(0.7, right - left)
  const max = source * Math.min(1.36, 0.84 / (bottom - top))
  const aspect = Math.max(min, Math.min(viewport, max))
  // Object-position is a percentage of the cropped length, not the image.
  const align = (start: number, end: number, span: number, safe = 1) => {
    if (span >= 1) return 50
    const crop = 1 - span
    const offset = Math.min(start, Math.max(crop / 2, end - span * safe))
    return Math.min(100, (offset / crop) * 100)
  }
  const x = align(left, right, aspect / source)
  const y = align(top, bottom, source / aspect, 0.84)
  return {
    width: Math.min(1, aspect / viewport),
    height: Math.min(1, viewport / aspect),
    x,
    y,
  }
}

// Remember only pictures actually shown. A speculative read must not
// consume a turn in the shuffle, even if the game is closed meanwhile.
export function drawScene(history: unknown, random: number, unavailable?: string) {
  const seen = new Set(Array.isArray(history) ? history : [])
  const available = scenes.filter(([id]) => id !== unavailable)
  const remaining = available.filter(([id]) => !seen.has(id))
  const last = Array.isArray(history) ? history.at(-1) : undefined
  const pool = remaining.length ? remaining : available.filter(([id]) => id !== last)
  const scene = pool[Math.floor(random * pool.length)]
  const prior = remaining.length ? scenes.filter(([id]) => seen.has(id)).map(([id]) => id) : []
  return { scene, history: [...prior, scene[0]] }
}
