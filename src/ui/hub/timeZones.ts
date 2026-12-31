// Store zone identifiers, not offsets. The same clock must follow daylight
// saving rules and half- or quarter-hour zones without changing the game day.
export const defaultZone = 'Asia/Shanghai'
export const deviceZone = 'device'

const cities: Record<string, string> = {
  'Asia/Shanghai': '北京、上海',
  'Asia/Hong_Kong': '香港',
  'Asia/Macau': '澳门',
  'Asia/Taipei': '台北',
  'Asia/Singapore': '新加坡',
  'Asia/Kuala_Lumpur': '吉隆坡',
  'Asia/Tokyo': '东京',
  'Asia/Seoul': '首尔',
  'Asia/Bangkok': '曼谷',
  'Asia/Kolkata': '新德里、加尔各答',
  'Asia/Kathmandu': '加德满都',
  'Asia/Dubai': '迪拜',
  'Europe/Moscow': '莫斯科',
  'Europe/Berlin': '柏林',
  'Europe/Paris': '巴黎',
  'Europe/London': '伦敦',
  'America/New_York': '纽约',
  'America/Chicago': '芝加哥',
  'America/Denver': '丹佛',
  'America/Los_Angeles': '洛杉矶',
  'America/Toronto': '多伦多',
  'America/Vancouver': '温哥华',
  'America/Sao_Paulo': '圣保罗',
  'Australia/Sydney': '悉尼',
  'Australia/Adelaide': '阿德莱德',
  'Australia/Perth': '珀斯',
  'Pacific/Auckland': '奥克兰',
  'Pacific/Chatham': '查塔姆群岛',
  'Pacific/Honolulu': '檀香山',
  UTC: '协调世界时',
}

const regions: Record<string, string> = {
  Asia: '亚洲',
  Europe: '欧洲',
  America: '美洲',
  Africa: '非洲',
  Australia: '澳大利亚',
  Pacific: '太平洋',
  Indian: '印度洋',
  Atlantic: '大西洋',
  Antarctica: '南极洲',
  Arctic: '北极地区',
}

export function systemZone() {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || defaultZone
}

export function zoneName(zone: string) {
  return cities[zone] ?? zone.replaceAll('_', ' ')
}

// Group the runtime's full IANA catalog behind a short list of common cities.
export function zoneGroups() {
  const groups = new Map<string, string[]>([['常用时区', Object.keys(cities)]])
  for (const id of Intl.supportedValuesOf?.('timeZone') ?? []) {
    if (id in cities) continue
    const key = id.split('/')[0]
    const group = regions[key] || key
    if (!groups.has(group)) groups.set(group, [])
    groups.get(group)!.push(id)
  }
  return groups
}

export function validZone(value: unknown) {
  if (value === deviceZone) return value
  if (typeof value === 'string') {
    try {
      new Intl.DateTimeFormat('en', { timeZone: value })
      return value
    } catch {
      // A saved zone may be missing from another device's timezone database.
    }
  }
  return defaultZone
}

export function zoneClock(zone: string, now: number) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: zone,
    hourCycle: 'h23',
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'longOffset',
  }).formatToParts(now)
  const field = (key: string) => parts.find((p) => p.type === key)?.value ?? ''
  return {
    time: field('hour') + ':' + field('minute'),
    offset: field('timeZoneName').replace(/^GMT/, 'UTC'),
  }
}
