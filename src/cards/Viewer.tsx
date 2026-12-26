import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Portal } from '../components/Portal'
import { useWear } from '../components/faces/wardrobe'
import { useCrewLook } from '../components/OpsFace'
import { useSound } from '../lib/sound'
import { isWaiting, markOpened, useCards, type CardState, type Level } from '../match/cards'
import { ShareDialog } from '../match/ShareResult'
import { drawCardPicture } from './picture'
import { cardProps } from './set'
import { WinCard } from './WinCard'
import './cards.css'

const LEVEL_NAME: Record<Level, string> = { none: '', paper: '', kente: 'Now kente', gold: 'Now gold' }
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** what the cards on screen are wearing */
export function useMe() {
  const look = useCrewLook()
  const wear = useWear()
  return { look: look ?? 'bot', wear: look ? wear : undefined } as const
}

/** Everything not opened yet, one after another. */
export function OpenCards({ onClose }: { onClose: () => void }) {
  const cards = useCards()
  // the pile as it was when you started: opening one takes it off the waiting list
  const [pile] = useState(() => cards.filter(isWaiting))
  const [at, setAt] = useState(0)
  const c = pile[at]
  const empty = !c
  useEffect(() => {
    if (empty) onClose()
  }, [empty, onClose])
  if (!c) return null
  const left = pile.length - at - 1
  return <BigCard key={c.id} c={c} was={c.opened} next={left ? { left, go: () => setAt(at + 1) } : undefined} onClose={onClose} />
}

/**
 * One card, big. With `was` it's being opened: it arrives as it was (a shadow, or its last edge), shakes,
 * and turns round as what it is now. Tap it to read the back.
 */
export function BigCard({ c, was, next, onClose }: { c: CardState; was?: Level; next?: { left: number; go: () => void }; onClose: () => void }) {
  const opening = was !== undefined
  const [step, setStep] = useState<'shut' | 'out' | 'in'>(() => (opening && !calm() ? 'shut' : 'in'))
  const [sharing, setSharing] = useState(false)
  const { play } = useSound()
  const me = useMe()
  const dialog = useRef<HTMLDivElement>(null)
  const main = useRef<HTMLButtonElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  const under = useRef(false)
  under.current = sharing

  useEffect(() => {
    if (opening) markOpened(c.id)
  }, [opening, c.id])
  useEffect(() => {
    if (step === 'in') {
      if (opening) play('findBig')
      return
    }
    if (step === 'shut') play('whoosh')
    const t = setTimeout(() => setStep(step === 'shut' ? 'out' : 'in'), step === 'shut' ? 1150 : 150)
    return () => clearTimeout(t)
  }, [step, opening, play])
  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    dialog.current?.focus()
    const key = (e: KeyboardEvent) => {
      if (under.current) return // the share sheet is on top: it takes the keys
      if (e.key === 'Escape') close.current()
      if (e.key !== 'Tab') return
      const all = [...(dialog.current?.querySelectorAll<HTMLElement>('button:not(:disabled)') ?? [])]
      const i = all.indexOf(document.activeElement as HTMLElement)
      e.preventDefault()
      all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus()
    }
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('keydown', key)
      opener?.focus?.()
    }
  }, [])
  useEffect(() => {
    if (step === 'in') main.current?.focus({ preventScroll: true })
  }, [step])

  const now = cardProps(c, me)
  if (!now) return null
  const shown = step === 'in' ? now : { ...now, level: was ?? 'none' }
  const line = c.rival ? `${now.from}` : `I found ${now.name}`
  const path = c.id.match(/^(?:place:|thing:)?(battleship|connect4|oware|checkers|chess)/)?.[1] ?? ''
  const url = `${location.origin}/${path}`
  const text = c.rival ? `${c.rival.name} and me: ${now.from.replace(/^You lead/, 'I lead').replace('Level', 'level')} on Lash vs Seven. ${url}` : `I found the ${now.name.replace(/^The /, '')} card on Lash vs Seven. See if you can: ${url}`

  return (
    <Portal lockScroll>
      <div ref={dialog} tabIndex={-1} className={`home wv wv--${step}${opening ? ' wv--new' : ''}`} role="dialog" aria-modal="true" aria-label={step === 'in' ? now.name : 'Opening a card'} style={{ '--paper': now.label[0] } as CSSProperties} onClick={(e) => (step === 'in' ? e.target === e.currentTarget && onClose() : setStep('in'))}>
        <p className="wv__say" role="status">{step === 'in' && (opening ? <><b>{was === 'none' ? (c.rival ? 'New rival' : 'New card') : LEVEL_NAME[c.level]}</b><span>{now.name}{was === 'none' && c.level !== 'paper' && `, already ${c.level}`}</span></> : null)}</p>
        <div className="wv__card">
          <span className="wv__sun" aria-hidden="true" />
          {step === 'in' && opening && <span className="wv__bits" aria-hidden="true">{Array.from({ length: 16 }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</span>}
          <div className="wv__turn">
            <WinCard key={step === 'in' ? 'now' : 'was'} {...shown} />
          </div>
        </div>
        <div className="wv__do">
          {step === 'in' && (
            <>
              <button ref={main} type="button" className="soft-go" onClick={next?.go ?? onClose}>{next ? 'Next card' : opening ? 'Keep it' : 'Close'}</button>
              <button type="button" className="lb-soft" onClick={() => setSharing(true)}>Share</button>
              <small>Tap the card to turn it over{next && ` · ${next.left} left`}</small>
            </>
          )}
        </div>
      </div>
      {sharing && (
        <ShareDialog
          title="Your card"
          draw={() => drawCardPicture(dialog.current!.querySelector<HTMLElement>('.wc')!, line.replace(/^You lead/, 'I lead'))}
          file={`lash-vs-seven-${now.name}`}
          message={text}
          onClose={() => setSharing(false)}
        />
      )}
    </Portal>
  )
}
