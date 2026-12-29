import type { HubState } from './Kit'

// Enamel signs. The five pictograms use the same trim, recessed glass and brass details.
const signs = {
  shop: (
    <>
      <path d="M11 24h50v34H11Z" fill="#8fcaed" />
      <path d="M16 31h21v19H16Zm26-1h13v28H42Z" fill="#204870" />
      <path d="m19 43 8-8m-3 12 10-10m10 4 7-7" stroke="#87e9fc" strokeWidth="3" />
      <path d="M6 22 15 7h42l9 15v4q-8 9-15 0-8 9-15 0-8 9-15 0-8 9-15 0Z" fill="#edfaff" />
      <path
        d="M6 22 15 7h8l-5 15v4q-6 7-12 0Zm24 0 2-15h8l2 15v5q-6 6-12 0Zm24 0L49 7h8l9 15v4q-6 7-12 0Z"
        fill="#ffc34e"
        stroke="none"
      />
      <path d="M6 22h60M8 58h56" />
      <path d="M15 7h42M9 57h53" stroke="#fff4be" />
    </>
  ),
  draw: (
    <>
      <path d="M9 13h49v34H9V36q8-6 0-12Z" fill="#62b7e5" stroke="#c8f9ff" transform="rotate(-23 33 30)" />
      <path d="M7 19h58v12q-9 6 0 12v12H7V43q9-6 0-12Z" fill="#e6f7ff" />
      <path d="M8 20h40v34H8V44q9-7 0-14Z" fill="#ffce65" stroke="none" />
      <path d="M48 19v36" strokeDasharray="4 3" />
      <path d="M53 25v6m5-6v4m-5 18v3m5-5v5" stroke="#316499" />
      <path d="m30 23 4.3 8.9L44 33l-7 7 1.6 9-8.6-4.3-8.6 4.3 1.6-9-7-7 9.7-1.1Z" fill="#183554" />
      <path d="M29 30v7l-6-2" stroke="#fff4bf" />
    </>
  ),
  heroes: (
    <>
      <path d="M11 6h41v47H11Z" fill="#63b9dd" stroke="#bbf5ff" transform="rotate(-19 30 28)" />
      <path d="M8 16h56v40H8Z" fill="#e4f6ff" />
      <path d="M9 17h54v8H9Z" fill="#ffc95c" stroke="none" />
      <path d="M28 12h16v9H28Z" fill="#5797bf" />
      <path d="M14 30h22v21H14Z" fill="#8cd7ef" stroke="none" />
      <path d="M15 51q0-7 7-8a7 7 0 1 1 6 0q7 1 7 8Z" fill="#163956" stroke="none" />
      <path d="M41 33h17M41 40h14M41 47h9" stroke="#285a81" strokeWidth="3" />
    </>
  ),
  bag: (
    <>
      <path
        d="M27 14V6h18v8M16 25 7 42l1 13 9 2m39-32 9 17-1 13-9 2"
        stroke="#a4edff"
        strokeWidth="5"
        fill="#193961"
      />
      <path d="M14 53V20L24 11h24l10 9v33l-5 6H19Z" fill="#3475a0" />
      <path d="M14 20h44l-5 13H19Z" fill="#d2f1ff" />
      <path d="M22 27v11m28-11v11" stroke="#ffcf61" strokeWidth="6" />
      <path d="M22 43h28v11H22Z" fill="#0f2744" stroke="#72c9d9" />
      <path d="M31 47h10" stroke="#d5fbff" />
    </>
  ),
  tasks: (
    <>
      <path d="M12 9h44v51H12Z" fill="#4786b4" stroke="#b5edff" />
      <path d="M17 14h34v41H17Z" fill="#e3f7ff" />
      <path d="M23 27h21m-21 7h15m-15 7h10" stroke="#37689b" strokeWidth="3.4" />
      <path d="M22 8h7a5 5 0 0 1 10 0h7v10H22Z" fill="#65cdf8" />
      <path d="M28 12h12" stroke="white" />
      <path d="M35 43 48 56 67 33" strokeWidth="12" />
      <path d="M35 43 48 56 67 33" stroke="#ffcf61" strokeWidth="7" />
    </>
  ),
}
const labels = { shop: '商城', draw: '特员招募', heroes: '特员档案', bag: '背包', tasks: '任务' }
type Props = {
  page: keyof typeof signs
  go: HubState['go']
  detail: string
  notice?: 'reward' | 'training'
}
export function Gate({ page, go, detail, notice }: Props) {
  return (
    <button
      className={'hall-gate gate-' + page}
      data-page={page}
      onClick={() => go(page)}
      aria-label={labels[page] + ' · ' + detail}
    >
      <strong>{labels[page]}</strong>
      <small>{detail}</small>
      <svg
        aria-hidden
        viewBox="0 0 72 64"
        stroke="#112e4d"
        strokeWidth="2.6"
        strokeLinejoin="round"
        fill="none"
      >
        {signs[page]}
      </svg>
      {notice && <i className={'reward-dot' + (notice === 'training' ? ' green' : '')} />}
    </button>
  )
}
