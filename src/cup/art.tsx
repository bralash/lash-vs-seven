import { Link } from 'react-router-dom'
import { useSound } from '../lib/sound'
import peka from '../match/board3d/peka.webp'

/* The Peka Cup's own things: the trophy, the bakery's sign, and the doors to it on other pages. */

export const PEKA_LOGO = peka

/** Folded gold paper, lit from the left. */
export function Trophy({ className = 'cup-trophy' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 120 150" aria-hidden="true">
      <g fill="none" strokeWidth="9" strokeLinejoin="round">
        <path d="M32 26H12V44L24 64H40" stroke="#f7c02c" />
        <path d="M88 26H108V44L96 64H80" stroke="#c98712" />
      </g>
      <path d="M26 12H94L86 62L70 84H50L34 62Z" fill="#ffd23f" />
      <path d="M64 12H94L86 62L70 84H58Z" fill="#eda91c" />
      <path d="M26 12L42 12L48 60L50 84L34 62Z" fill="#ffe791" />
      <path d="M20 6H100L94 18H26Z" fill="#fff0b3" />
      <path d="M62 6H100L94 18H60Z" fill="#ffd968" />
      <path d="M53 84H67L70 108H50Z" fill="#f7c02c" />
      <path d="M61 84H67L70 108H60Z" fill="#c98712" />
      <path d="M36 108H84L90 122H30Z" fill="#ffe08a" />
      <path d="M24 122H96V144H24Z" fill="#7b0000" />
      <path d="M62 122H96V144H58Z" fill="#5c0000" />
      <path d="M60 32l4.700 9.700 10.600 1.500-7.700 7.400 1.900 10.500L60 56.100l-9.500 5 1.900-10.500-7.700-7.400 10.600-1.500Z" fill="#fffaf0" />
    </svg>
  )
}

/** beside a winner's name, on their score card */
export const MiniCup = () => (
  <svg className="mini-cup" viewBox="0 0 24 24" role="img" aria-label="Won the Peka Cup">
    <path d="M6 5H2.500v3L5 11.500h3M18 5h3.500v3L19 11.500h-3" fill="none" stroke="#c98712" strokeWidth="2" strokeLinejoin="round" />
    <path d="M5 2.500H19L17.500 11 14 14.500H10L6.500 11Z" fill="#ffd23f" />
    <path d="M12.500 2.500H19L17.500 11 14 14.500H12Z" fill="#eda91c" />
    <path d="M11 14.500h2l.6 3.500h-3.200ZM7 18h10v3.500H7Z" fill="#7b0000" />
  </svg>
)

/** the bakery's logo on a cream paper sign */
export const PekaSign = () => <span className="cup-sign"><img src={PEKA_LOGO} alt="Peka" width="640" height="428" /></span>

/** on the homepage */
export function CupStrip() {
  const { play } = useSound()
  return (
    <Link to="/pekacup" className="cup-strip" onClick={() => play('tap')}>
      <PekaSign />
      <span className="cup-strip__say"><b>The Peka Cup</b><small>Football knockout for you and your friends</small></span>
      <Trophy />
    </Link>
  )
}

/** in Football's own lobby */
export const CupDoor = () => (
  <Link to="/pekacup" className="lb-door cup-door">
    <div>The Peka Cup<small>3 to 8 friends, one winner</small></div>
    <span aria-hidden="true"><Trophy /></span>
  </Link>
)
