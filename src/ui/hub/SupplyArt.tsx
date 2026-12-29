import { asset } from '../assets'
import type { SupplyId } from './store'

export function SupplyArt({ kind }: { kind: SupplyId | 'xp' }) {
  if (kind !== 'xp')
    return (
      <img
        className="item-art reward-glyph"
        data-item={kind}
        src={asset('item-' + kind + '.webp')}
        alt=""
        draggable={false}
      />
    )
  return (
    <svg viewBox="0 0 84 72" className="reward-glyph" fill="none" aria-hidden="true">
      <path d="M42 3 70 19V52L42 69 14 52V19Z" fill="var(--low)" stroke="currentColor" strokeWidth="2" />
      <path d="M42 9 65 22V48L42 62 19 48V22Z" fill="currentColor" />
      <path d="M19 22 42 9 65 22 19 42Z" fill="white" opacity=".32" />
      <path d="M42 15 46 22 54 23 48 29 50 37 42 33 34 37 36 29 30 23 38 22Z" fill="var(--low)" />
      <text
        x="42"
        y="51"
        textAnchor="middle"
        fontFamily="Arial"
        fontStyle="italic"
        fontSize="17"
        fontWeight="1000"
        fill="var(--low)"
      >
        XP
      </text>
    </svg>
  )
}
