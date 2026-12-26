import { useId, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { star } from '../../components/crew/paper/faces'

/** One of the homepage's tiles: a name, a short line, and a little paper picture sitting on its bottom edge. */
export function Tile({ to, kind, title, line, art, call, label, onTap }: { to: string; kind: 'chips' | 'missions' | 'rivals' | 'stakes' | 'hills' | 'cards'; title: ReactNode; line: ReactNode; art: ReactNode; /** how many things are waiting on you */ call?: number; label: string; onTap: () => void }) {
  return (
    <Link to={to} className={`home-tile home-tile--${kind}`} aria-label={label} onClick={onTap}>
      <span className="home-tile__text">
        <b>{title}</b>
        <small>{line}</small>
      </span>
      <span className="home-tile__art" aria-hidden="true">{art}</span>
      {!!call && <i className="home-tile__call">{call}</i>}
    </Link>
  )
}

const TIER = { 1: '#2f9e68', 2: '#4a7af2', 3: '#ff6a2b' } as const
/** a mission's folded star: it fills with colour from the bottom as you get closer */
export function TierStar({ tier, full, size }: { tier: 1 | 2 | 3; full: number; size?: number }) {
  const id = useId()
  return (
    <svg className="tier-star" viewBox="-50 -50 100 100" width={size} height={size} aria-hidden="true">
      <clipPath id={id}><path d={star(49, 5, 0.56)} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <path d="M-50-50H50V50H-50Z" fill="#e9dcbf" />
        {/* the star's own top is at -49 and its feet at 40 */}
        <path className="tier-star__fill" d="M-50-50H50V50H-50Z" fill={TIER[tier]} style={{ transform: `translateY(${(1 - Math.min(1, full)) * 90}px)` }} />
        {/* the folds */}
        {[0, 1, 2, 3, 4].map((i) => <path key={i} d="M0 0V-50L30-41.3Z" fill="#2a1038" opacity=".13" transform={`rotate(${i * 72})`} />)}
      </g>
    </svg>
  )
}

/** a slip of paper with your promise on it */
export const Slip = () => (
  <svg viewBox="0 0 60 60">
    <path d="M10 6H42L52 16V60H10Z" fill="#fffaf0" /><path d="M31 6H42L52 16V60H31Z" fill="#ece2cd" /><path d="M42 6L52 16H42Z" fill="#cfc0a2" />
    <path d="M17 24h26M17 33h26M17 42h12" stroke="#8b7c66" strokeWidth="4" /><path d="M31 47l6 6 12-14" fill="none" stroke="#2f9e68" strokeWidth="6" />
  </svg>
)
