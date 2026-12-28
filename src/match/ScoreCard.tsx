import { useContext, type ReactNode } from 'react'
import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { HeadSpot } from './HeadSpot'
import { useScoreMood } from './looks'
import { MiniCup } from '../cup/art'
import { OnStage } from './stage'
import { Stander } from './Stander'
import { ULTS, ultOf } from './Ultimates'
import { useCardFace } from './useCardFace'
import type { Seated } from './types'

export interface CardProps {
  p: Seated | null
  you: boolean
  /** highlight the card without the "you" label — pass-and-play marks whose turn it is */
  active?: boolean
  /** it's this player's go (online too): their Ops thinks, without the highlight */
  turn?: boolean
  /** what her grin or sulk goes by, when `value` isn't a score where more is better (null: she stays calm) */
  score?: number | null
  /** the big number (points, rounds won…) */
  value: ReactNode
  /** small caption under it, e.g. "3 words" */
  meta?: ReactNode
}

/**
 * One player while the match is on: their paper character standing behind the plate that carries their
 * score. Whoever's go it is stands up tall and their plate fills with their colour; the other ducks.
 * Tap someone else's head to throw something at it. The bar on the plate is the ultimate's meter: it
 * fills when they win a game, and then a tap on your own head fires it. Hold your own head and your
 * character walks over to taunt someone (Taunts). At the end of a match it's all of them (Stander).
 */
export function ScoreCard(props: CardProps) {
  const stage = useContext(OnStage)
  return stage ? <Stander {...props} stage={stage} /> : <Card {...props} />
}

function Card({ p, you, active, turn, score, value, meta }: CardProps) {
  const up = !!(active || turn)
  const mood = useScoreMood(p?.id, score === undefined ? value : score, up)
  const face = useCardFace(p, !!active)
  if (!p) return <div className="mt-score" />
  const { look = 'bot', wear, ult, flair, pulled, marks } = face
  const who = PAPER[look]
  return (
    <div className={`mt-score mt-score--${p.seat}${you ? ' mt-score--you' : ''}${up ? ' mt-score--turn' : ''}`}>
      <span className="mt-who">
        <span className={`mt-who__fig ${marks}`}>
          <PaperFigure who={who} wear={wear} mood={pulled ?? mood} plain still={!up} />
          <HeadSpot p={p} face={face} box={who.headBox} active={active} className="mt-who__head" />
        </span>
      </span>
      <span className={`mt-plate${flair.frame ? ` mt-score--frame mt-score--${flair.frame}` : ''}`}>
        {flair.title && <span className="mt-score__title">{flair.title}</span>}
        <span className="mt-score__n">{value}</span>
        <span className="mt-score__text">
          <span className={`mt-score__name${flair.gold ? ' mt-score__name--gold' : ''}`}>{you ? 'You' : p.name}{flair.cup && <MiniCup />}</span>
          {!p.online ? <span className="mt-score__meta">away</span> : meta !== undefined && <span className="mt-score__meta">{meta}</span>}
        </span>
        {ult && (
          <span className={`mt-score__ult${ult.charged ? ' mt-score__ult--full' : ''}`} title={ult.charged ? `${ULTS[ultOf(look, ult.second)].name} ready` : 'Win a game to charge the ultimate'} aria-hidden="true">
            <span />
          </span>
        )}
      </span>
    </div>
  )
}
