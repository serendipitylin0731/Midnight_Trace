// Match the inventory icons to the stamps printed on each reward receipt.
export function SupplyArt({ kind }: { kind: 'tickets' | 'xp' | 'chips' | 'manuals' }) {
  return (
    <svg viewBox="0 0 84 72" className="reward-glyph" fill="none" aria-hidden="true">
      {kind === 'xp' ? (
        <g>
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
        </g>
      ) : kind === 'chips' ? (
        <g stroke="currentColor">
          <path
            d="M16 28 35 10M10 37 39 10M10 46 45 10M65 28 47 10M72 37 45 10M72 46 39 10"
            strokeWidth="3"
            transform="translate(0 4)"
            opacity=".55"
          />
          <path d="M10 36 42 17 74 36V46L42 65 10 46Z" fill="var(--low)" strokeWidth="2" />
          <path d="M10 36 42 55 74 36M42 55V65" strokeWidth="2" />
          <path d="M42 6 65 19V39L42 52 19 39V19Z" fill="var(--low)" strokeWidth="2" />
          <path d="M19 19 42 6 65 19 42 33Z" fill="#faf6ff" />
          <path d="M19 19 42 33V52L19 39Z" fill="currentColor" />
          <path d="M42 12 55 19 42 27 29 19Z" fill="currentColor" stroke="var(--low)" />
          <path d="M48 35 59 29M48 41 59 35" strokeWidth="3" />
        </g>
      ) : kind === 'manuals' ? (
        <g transform="rotate(12,42,36)">
          <path
            d="M17 16 50 4 67 13V61L32 69 17 61Z"
            fill="var(--low)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path d="M21 16 50 7 62 12 33 21Z" fill="#e6fcff" />
          <path d="M31 19 67 10V59L31 68Z" fill="currentColor" />
          <path d="M35 23 63 16V40L35 47Z" fill="var(--low)" />
          <path
            d="M39 32 46 30V38L51 37V27L59 25M38 55 59 50M38 60 52 57"
            stroke="currentColor"
            strokeWidth="2"
          />
          <path d="M23 27V49M36 52 59 47M36 58 52 54" stroke="var(--low)" strokeWidth="2.4" />
          <path d="M22 25V49" stroke="currentColor" strokeWidth="2" />
        </g>
      ) : (
        <g transform="rotate(-17,42,36)">
          <path
            d="M7 18H77V32Q66 39 77 46V58H7V45Q18 39 7 32Z"
            fill="var(--low)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M7 13H77V27Q66 34 77 41V53H7V41Q18 34 7 27Z"
            fill="currentColor"
            stroke="#fff"
            strokeOpacity=".65"
            strokeWidth="1.5"
          />
          <path d="M8 14H56L15 40 12 29 8 26Z" fill="#fff" opacity=".32" />
          <path d="M57 14V53" stroke="var(--low)" strokeDasharray="3 3" strokeWidth="2" />
          <path d="M62 20H72M62 24H72M62 45H72" stroke="var(--low)" strokeWidth="2" />
          <path d="M24 34 31 41 45 25" stroke="var(--low)" strokeWidth="5" />
        </g>
      )}
    </svg>
  )
}
