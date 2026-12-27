import data from './networks.json'
import type { BoardMap } from '../game/types'
import { fullSetup } from './fullSetup'
import { fullShanghai } from './fullShanghai'

const cities = [
  [
    'shanghai-full',
    '上海',
    '浦江纵横',
    '从人民广场向外突围。5、10、11 号线有两种交路，沿江还有磁浮和市域机场快线。',
  ],
  ['guangzhou-full', '广州', '羊城夜行', '穿梭广佛双城，留意贯通两岸的线路与两段 12 号线。'],
  ['beijing-full', '北京', '京城合围', '2 号线和 10 号线构成双环，逃跑者可分头突围。'],
] as const

export const fullMaps: BoardMap[] = cities.map(([id, name, title, description]) => ({
  id,
  name,
  title,
  description,
  ...(data[id] as unknown as Pick<BoardMap, 'stations' | 'lines'>),
  ...(id === 'shanghai-full' ? fullShanghai : fullSetup[id]),
  river:
    id === 'shanghai-full'
      ? 'M950 -30 Q884 114 807 186 C768 226 723 220 690 256 Q635 300 609 345 C595 385 635 383 618 421 Q600 443 542 434 T461 477 Q450 521 399 572 T282 587 L160 737'
      : id === 'guangzhou-full'
        ? 'M340 -30 Q322 210 336 330 C360 480 402 370 495 411 S722 412 989 367'
        : undefined,
}))
