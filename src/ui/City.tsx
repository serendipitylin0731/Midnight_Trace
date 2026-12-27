import { Skyline } from './Skyline'
import { memo } from 'react'
import type { BoardMap } from '../game/types'

// Procedural city blocks under the playable network. All geography is schematic.
export const City = memo(function City({ map, w, h }: { map: BoardMap; w: number; h: number }) {
  const places: Record<string, [number, number, string][]> = {
    shanghai: [
      [110, 192, '嘉 定'],
      [461, 95, '宝 山'],
      [403, 278, '静 安'],
      [133, 374, '长 宁'],
      [643, 233, '虹 口'],
      [804, 163, '杨 浦'],
      [449, 451, '黄 浦'],
      [793, 315, '浦 东 新 区'],
      [270, 615, '徐 汇'],
      [150, 552, '闵 行'],
    ],
    guangzhou: [
      [315, 180, '白 云'],
      [120, 405, '荔 湾'],
      [540, 368, '天 河'],
      [778, 508, '黄 埔'],
      [440, 575, '番 禺'],
    ],
    beijing: [
      [140, 245, '海 淀'],
      [360, 345, '西 城'],
      [560, 340, '东 城'],
      [725, 410, '朝 阳'],
      [300, 550, '丰 台'],
      [550, 660, '大 兴'],
    ],
  }
  return (
    <g transform={'scale(' + w / 1000 + ' ' + h / 740 + ')'} pointerEvents="none">
      <defs>
        <pattern
          id="streets"
          width="220"
          height="185"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-19)"
        >
          <g fill="none" stroke="#304156" opacity=".42">
            <path d="M0 1H220M1 0V185M126 0V185M0 103H220" strokeWidth="1.7" />
            <path
              d="M0 24H77V103M45 24V0M77 50H126M103 50V0M55 24V70H0M20 24V103M80 79H220M146 79V0M126 38H220M164 38V79M196 38V0M199 79V130H220M0 123H125M80 103V185M0 158H52V123M23 158V185M126 156H220M158 103V156M126 126H158M180 156V185M95 123V185"
              strokeWidth=".8"
            />
          </g>
          <path
            fill="#1d2e40"
            opacity=".28"
            d="M4 74h12v25H4zm79-20h39v21H83zm-56 110h48v16H27zm138-54h26v38h-26zM151 4h39v28h-39z"
          />
        </pattern>
        <pattern id="squares" width="50" height="50" patternUnits="userSpaceOnUse">
          <path d="M50 0H0V50" stroke="#526884" opacity=".09" fill="none" />
          <path d="M0 4V0H4" stroke="#7c9fbd" opacity=".16" fill="none" />
        </pattern>
        <radialGradient id="depth">
          <stop stopColor="#152332" />
          <stop offset="1" stopColor="#0a121d" />
        </radialGradient>
      </defs>
      <rect x="-800" y="-800" width="2600" height="2340" fill="#09121c" />
      <rect width="1000" height="740" fill="url(#depth)" />
      <rect x="-800" y="-800" width="2600" height="2340" fill="url(#streets)" />
      <path
        stroke="#34455a"
        strokeWidth="3"
        fill="none"
        opacity=".28"
        d="M-30 426L251 381Q273 376 292 350L460 83L537 -40M-10 710L247 593Q314 566 361 562L646 542Q736 541 803 505L1030 384M121 791L191 502L195 182Q192 135 247 120L591 92Q682 84 773 141L995 297M619 -30L565 129L534 393L723 755M-10 132L330 269Q381 288 431 268L1000 67"
      />
      <g opacity=".71">
        <Skyline map={map} />
      </g>
      {map.river && (
        <>
          <path d={map.river} fill="none" stroke="#254568" strokeWidth="25" opacity=".72" />
          <path d={map.river} fill="none" stroke="#142e4d" strokeWidth="22" />
          <path
            d={map.river}
            fill="none"
            stroke="#456a91"
            strokeWidth="1"
            strokeDasharray="4 6"
            opacity=".5"
          />
        </>
      )}
      <rect x="-800" y="-800" width="2600" height="2340" fill="url(#squares)" />
      {places[map.id]?.map(([x, y, label]) => (
        <text
          key={label}
          x={x}
          y={y}
          textAnchor="middle"
          fontSize={18}
          letterSpacing={4}
          fontWeight="700"
          fill="#617893"
          opacity=".21"
        >
          {label}
        </text>
      ))}
    </g>
  )
})
