import { useState, type ComponentType } from 'react'
import { useSound } from '../lib/sound'
import { isWaiting, useCards } from './cards'
import { useWatching } from './session'
import '../styles/cardfound.css'

type Opener = ComponentType<{ onClose: () => void }>

/** A paper packet for each card won and not opened yet: tap to open them. Nothing when there are none. */
export function CardFound() {
  const watching = useWatching()
  const cards = useCards().filter(isWaiting)
  const { play } = useSound()
  const [Open, setOpen] = useState<Opener | null>(null)
  const [state, setState] = useState<'idle' | 'busy' | 'failed'>('idle')
  // the pictures only load now
  const open = () => {
    play('tap')
    setState('busy')
    import('../cards/Viewer').then(
      (m) => {
        setState('idle')
        setOpen(() => m.OpenCards)
      },
      () => setState('failed'),
    )
  }
  const n = cards.length
  const fresh = cards.filter((c) => c.opened === 'none').length
  return (
    <>
      {n > 0 && !watching && (
        <button type="button" className="cf" disabled={state === 'busy'} onClick={open}>
          <span className="cf__packs" aria-hidden="true">{Array.from({ length: Math.min(3, n) }, (_, i) => <Packet key={i} />)}</span>
          <span className="cf__text">
            <b>{fresh === n ? (n === 1 ? 'You found a card' : `You found ${n} cards`) : n === 1 ? 'A card moved up' : `${n} cards to open`}</b>
            <small role={state === 'failed' ? 'alert' : undefined}>{state === 'failed' ? 'It didn’t open. Tap to try again; it’s safe.' : state === 'busy' ? 'Opening…' : n === 1 ? 'Tap to open it' : 'Tap to open them'}</small>
          </span>
        </button>
      )}
      {Open && <Open onClose={() => setOpen(null)} />}
    </>
  )
}

/** folded shut, with a star on the flap */
export const Packet = () => (
  <svg viewBox="0 0 60 80">
    <path d="M4 0H56Q60 0 60 4V76Q60 80 56 80H4Q0 80 0 76V4Q0 0 4 0Z" fill="#ff7a3d" /><path d="M30 0H56Q60 0 60 4V76Q60 80 56 80H30Z" fill="#e85f22" />
    <path d="M0 80L30 46L60 80Z" fill="#ff9257" /><path d="M0 3L30 44L60 3V0H0Z" fill="#ffb38a" /><path d="M30 0H60V3L30 44Z" fill="#ff9e6c" />
    <circle cx="30" cy="38" r="12" fill="#fffaf0" /><path d="M30 26A12 12 0 0 1 30 50Z" fill="#efe2c8" />
    <path d="M30 30L32.4 35.3L38 36L33.8 39.7L35 45.3L30 42.4L25 45.3L26.2 39.7L22 36L27.6 35.3Z" fill="#e85f22" />
  </svg>
)
