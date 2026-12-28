import { useLayoutEffect, type CSSProperties } from 'react'
import { PAPER } from '../components/crew/paper'
import type { Look } from '../components/crew/paper/faces'
import { PaperFigure } from '../components/crew/paper/kit'
import { PokeOps } from '../components/PokeOps'
import { BOT_SEAT } from './bot'
import { HeadSpot } from './HeadSpot'
import type { CardProps } from './ScoreCard'
import { MiniCup } from '../cup/art'
import { useVsOps } from './session'
import { castOf, type StageInfo } from './stage'
import { useCardFace } from './useCardFace'

/**
 * One player at the end of a match, head to toe on the block that carries their score: the winner's is
 * the tall one. Their head does what the face on a score card does (tap to throw, fire an ultimate,
 * hold to taunt); against Ops, the rest of her can still be poked.
 */
export function Stander({ p, you, value, meta, stage }: CardProps & { stage: StageInfo }) {
  const face = useCardFace(p, false)
  const { look = 'bot', wear, ult, flair, pulled, marks } = face
  const vsOps = useVsOps()
  const { winner, places, waiting, cut } = stage
  const seat = p?.seat ?? -1
  const won = winner === seat
  const at = places?.indexOf(seat) ?? -1
  const tall = waiting || cut || winner === -1 ? 0.4 : places && places.length > 2 ? (at < 0 ? 0 : 1 - at / (places.length - 1)) : won ? 1 : 0
  // the picture people share has the same cast on the same blocks
  useLayoutEffect(() => {
    if (seat >= 0) castOf.set(seat, { look, wear, tall, mood: winner === -1 ? 'draw' : won ? 'win' : 'lose' })
  })
  if (!p) return null
  const gone = !!cut?.gone.includes(p.id)
  const rest: Look = cut ? (cut.how === 'left' ? 'salty' : cut.gone.length ? 'pity' : you ? 'sorry' : 'wait') : waiting ? 'think' : winner === -1 ? 'draw' : won ? 'win' : 'lose'
  const mood = pulled ?? rest
  const who = PAPER[look]

  return (
    <div className={`end-spot end-spot--${p.seat}${won ? ' end-spot--win' : ''}${gone ? ` end-spot--gone end-spot--${cut!.how}` : ''}`} style={{ '--tall': tall } as CSSProperties}>
      <div className={`end-who ${marks}`}>
        {gone ? (
          <>
            <div className="end-shadow"><PaperFigure who={who} wear={wear} plain still /></div>
            <div className="end-going"><PaperFigure who={who} wear={wear} mood={cut!.how === 'left' ? 'smug' : 'shock'} plain still /></div>
          </>
        ) : vsOps && p.seat === BOT_SEAT ? (
          <PokeOps rest={winner === -1 ? 'draw' : won ? 'win' : 'lose'} paper={mood as never} />
        ) : (
          <PaperFigure who={who} wear={wear} mood={mood} plain />
        )}
        {!gone && <HeadSpot p={p} face={face} box={who.headBox} className="end-face" />}
      </div>
      <div className={`end-block${flair.frame ? ` mt-score--frame mt-score--${flair.frame}` : ''}`}>
        {flair.title && <span className="end-block__title">{flair.title}</span>}
        <span className={`end-block__name${flair.gold ? ' end-block__name--gold' : ''}`}><span className={flair.gold ? 'mt-score__name--gold' : undefined}>{you ? 'You' : p.name}</span>{flair.cup && <MiniCup />}</span>
        <span className="end-block__n">{value}</span>
        {meta !== undefined && <span className="end-block__meta">{meta}</span>}
        {ult?.charged && !gone && <span className="end-block__ult">Ultimate ready</span>}
      </div>
    </div>
  )
}
