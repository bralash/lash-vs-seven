import type { ComponentProps, CSSProperties } from 'react'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import type { FaceOf } from './Reactions'

/** What the walkie-talkie is doing. Everything about voice notes shows on it, and nowhere else on the board. */
export type WalkieShows =
  | { is: 'talking'; /** seconds left */ left: number }
  | { is: 'hearing'; name: string; face?: FaceOf; colour: string; /** the phone wouldn't play it by itself: tap */ stuck: boolean }
  | { is: 'word'; word: string }
  | null

const Bars = () => (
  <span className="walkie__wave">
    <i />
    <i />
    <i />
    <i />
  </span>
)

/**
 * The walkie-talkie for voice notes, clipped to the right edge of the screen at thumb height: half of it shows
 * until you hold it, or until someone's note plays through it, with their face on its screen and their name on
 * its label. Each game says how high it sits in walkie.css, so it never lies on a card, a tile or a button.
 */
export function Walkie({ game, shows, muted, away, ...press }: { game: string; shows: WalkieShows; muted: boolean; /** right off the screen (a watcher's, till someone talks) */ away: boolean } & ComponentProps<'button'>) {
  const hearing = shows?.is === 'hearing' ? shows : null
  const state = [shows && 'out', shows?.is, muted && 'muted', away && 'away', hearing?.stuck && 'stuck'].filter(Boolean).map((s) => ` walkie__btn--${s}`).join('')
  return (
    <div className="walkie" data-game={game}>
      <button type="button" className={`walkie__btn${state}`} style={hearing ? ({ '--who': hearing.colour } as CSSProperties) : undefined} {...press}>
        <svg className="walkie__case" viewBox="0 0 64 132" aria-hidden="true">
          <rect x="12" width="9" height="44" rx="4.500" fill="#1c1512" />
          <rect x="36" y="22" width="15" height="16" rx="4" fill="#1c1512" />
          <rect className="walkie__body" x="3" y="32" width="58" height="98" rx="13" />
          {/* folded down the side, like the rest of our paper */}
          <path d="M61 45v72a13 13 0 0 1-13 13H16z" fill="#0000001c" />
          <g className="walkie__key">
            <circle cx="32" cy="100" r="16" />
            {hearing?.stuck && <path d="M27 91l14 9-14 9z" fill="#fff0d6" />}
          </g>
        </svg>
        <span className="walkie__screen" aria-hidden="true">
          {hearing ? (
            <PaperHead who={PAPER[hearing.face?.look ?? 'screen']} wear={hearing.face?.wear} size={42} />
          ) : shows?.is === 'talking' ? (
            <>
              <Bars />
              <b>{shows.left}</b>
            </>
          ) : shows?.is === 'word' ? (
            <em>{shows.word}</em>
          ) : muted ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="#fff0d6" strokeWidth="2.400" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 10v4h3l5 4V6l-5 4zM16 10l5 5M21 10l-5 5" />
            </svg>
          ) : (
            <span className="walkie__grille" />
          )}
        </span>
        {hearing && <span className="walkie__name" aria-hidden="true">{hearing.name}</span>}
      </button>
    </div>
  )
}
