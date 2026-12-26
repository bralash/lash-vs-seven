import { HOME, type Color } from './engine'
import type { Way } from './ways'

const toGo = (w: Way) => `${HOME - w.end} to go`

/**
 * Kick, or leave them? Nothing is kicked until this is answered. Each button says what happens to whom, and
 * how far your own token has left, since a line kick can send it most of the way round again.
 */
export function Ask({ answers, name, onAnswer, onClose }: { answers: Way[]; name: (c: Color) => string; onAnswer: (w: Way) => void; onClose?: () => void }) {
  const who = (w: Way) => [...new Set(w.kicks.map((k) => name(k.c)))].join(' & ')
  const line = answers.find((w) => w.kick === 'line')
  const biggest = line ?? answers.at(-1)
  if (!biggest) return null
  const both = answers.some((w) => w.kick === 'hit') && !!line
  const title = (w: Way) => (!w.kick ? 'Leave them' : w.kick === 'hit' ? 'Kick' : both ? 'Kick + line kick' : 'Line kick')
  const what = (w: Way) => (!w.kick ? `You stay, ${toGo(w)}` : w.kick === 'line' ? `You jump across, ${toGo(w)}` : `You stay, ${toGo(w)}`)
  return (
    <div className="ldt-ask" role="group" aria-label={`Kick ${who(biggest)}?`}>
      <div className="ldt-ask__top">
        <b>{line && !both ? 'Line kick' : 'Kick'} {who(biggest)}?</b>
        {onClose && <button type="button" className="ldt-ask__close" aria-label="Back" onClick={onClose}>✕</button>}
      </div>
      <div className="ldt-ask__row">
        {[...answers].reverse().map((w) => (
          <button key={w.kick ?? 'none'} type="button" className={`ldt-ask__btn${w.kick ? ' ldt-ask__btn--kick' : ''}`} onClick={() => onAnswer(w)}>
            <b>{title(w)}</b>
            <span>{what(w)}</span>
          </button>
        ))}
      </div>
    </div>
  )
}
