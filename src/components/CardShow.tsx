import { useMemo, type ReactNode } from 'react'
import { place, useSteps } from './Pictures'

/*
 * A card game's moving picture for How to play: a few cards on a small table and a list of steps. A step
 * says which cards move and where, and the cards slide there. Places are in hundredths of the picture's
 * width (it's 100 × 64), measured to the middle of a card.
 */
export interface Put {
  x: number
  y: number
  /** face up */
  face?: boolean
  /** smaller, for a hand across the table */
  far?: boolean
  /** lifted, about to be played */
  up?: boolean
  dim?: boolean
}
interface Words {
  text: string
  x: number
  y: number
}
export interface CardStep {
  ms: number
  /** what changes for each card (by its key) */
  put?: Record<string, Partial<Put>>
  /** whose go it is (a name in `who`) */
  turn?: string
  /** a few words on the table */
  say?: Words & { big?: boolean }
  tap?: [number, number]
  /** a button that's out */
  button?: Words
  /** which of the lines under the picture this is */
  line?: number
}
export interface ShowCard extends Put {
  /** the card's number in the game's pack */
  k: number
}
export interface CardTable<C extends ShowCard = ShowCard> {
  cards: Record<string, C>
  who: Record<string, [number, number]>
  deck?: [number, number]
  steps: CardStep[]
}

/** where every card is at each step: a card stays put until a step moves it, and the last moved is on top */
function layOut<C extends ShowCard>({ cards, steps }: CardTable<C>): Record<string, C & { z: number }>[] {
  let now = Object.fromEntries(Object.entries(cards).map(([key, c]) => [key, { ...c, z: 0 }]))
  return steps.map((s, i) => {
    now = { ...now }
    for (const [key, p] of Object.entries(s.put ?? {})) now[key] = { ...now[key], ...p, z: i + 1 }
    return now
  })
}

interface Props<C extends ShowCard> {
  show: CardTable<C>
  face: (c: C) => ReactNode
  back: ReactNode
  className: string
  playing: boolean
  onLine: (line: number) => void
}

export function CardShow<C extends ShowCard>({ show, face, back, className, playing, onLine }: Props<C>) {
  const t = useSteps(show.steps, playing, onLine)
  const spots = useMemo(() => layOut(show), [show])
  const step = show.steps[t.i]
  return (
    <div className={`pshow cshow ${className}`} key={t.run}>
      {show.deck && <span className="cshow__card" style={place(...show.deck)}><span className="cshow__back">{back}</span></span>}
      {Object.entries(spots[t.i]).map(([key, c]) => (
        <span
          key={key}
          className={`cshow__card${c.face ? ' is-face' : ''}${c.far ? ' is-far' : ''}${c.up ? ' is-up' : ''}${c.dim ? ' is-dim' : ''}`}
          style={{ ...place(c.x, c.y), zIndex: c.z }}
        >
          <span className="cshow__back">{back}</span>
          <span className="cshow__face">{face(c)}</span>
        </span>
      ))}
      {Object.entries(show.who).map(([who, [x, y]]) => (
        <span key={who} className={`pshow__who${step.turn === who ? ' is-turn' : ''}`} style={place(x, y)}>{who}</span>
      ))}
      {step.button && <span className="pshow__tag cshow__button" style={place(step.button.x, step.button.y)}>{step.button.text}</span>}
      {step.say && <span key={step.say.text} className={`pshow__say${step.say.big ? ' pshow__say--big' : ''}`} style={place(step.say.x, step.say.y)}>{step.say.text}</span>}
      {step.tap && <span key={`tap${t.i}`} className="pshow__tap" style={place(...step.tap)} />}
    </div>
  )
}
