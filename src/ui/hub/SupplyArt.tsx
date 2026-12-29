// Match the inventory icons to the stamps printed on each reward receipt.
export function SupplyArt({ kind }: { kind: 'xp' | 'chips' | 'manuals' }) {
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
      ) : (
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
      )}
    </svg>
  )
}
