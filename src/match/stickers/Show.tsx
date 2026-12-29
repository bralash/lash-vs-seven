import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { PAPER } from '../../components/crew/paper'
import { PaperHead } from '../../components/crew/paper/kit'
import { asLook, type OpsStyle } from '../../components/OpsFace'
import { asWear, type Wear } from '../../components/faces/wardrobe'
import { useSound } from '../../lib/sound'
import { ACTS, type On, type Act } from './acts'
import type { Pair } from './bits'
import '../../styles/stickers.css'

/** an acted sticker is over after this long */
export const ACT_MS = 2400

interface Who {
  look: OpsStyle
  wear?: Wear
}
const handOf = (look: OpsStyle) => PAPER[look].hand ?? ([PAPER[look].shades[1], PAPER[look].shades[2]] as Pair)

/** the head and its prop; the head is a square 11em wide, so the font size is the size of it all */
function Scene({ act, look, wear, left, still }: { act: Act; left?: boolean; still?: boolean } & Who) {
  // a still picture has the face it ends on
  const [mood, setMood] = useState(act.moods[still ? act.moods.length - 1 : 0][1])
  const head = useRef<HTMLSpanElement>(null)
  // what's worn goes where this character's eyes are
  const [eyes, setEyes] = useState<On>({ x: 55, y: 50, w: 46 })
  useLayoutEffect(() => {
    if (!act.on) return
    const s = head.current?.querySelector('svg')?.getBoundingClientRect()
    const g = head.current?.querySelector('.crew-gaze')?.getBoundingClientRect()
    if (s?.width && g?.width) setEyes({ x: ((g.x + g.width / 2 - s.x) / s.width) * 110, y: ((g.y + g.height / 2 - s.y) / s.height) * 110, w: (g.width / s.width) * 110 })
  }, [act, look])
  useEffect(() => {
    if (still) return
    const t = act.moods.slice(1).map(([at, m]) => setTimeout(() => setMood(m), at))
    return () => t.forEach(clearTimeout)
  }, [act, still])
  const hand = handOf(look)
  const [move, d, t, n = 1] = act.head ?? ['nod', 0, 0.01]
  return (
    <span className={`stk__scene${act.thud ? ' stk__scene--thud' : ''}`} style={{ '--thud': `${act.thud ?? 0}s` } as CSSProperties}>
      <span ref={head} className={`stk__head stk__head--${move}`} style={{ '--d': `${d}s`, '--t': `${t}s`, '--n': n } as CSSProperties}>
        <PaperHead who={PAPER[look]} wear={wear} mood={mood} size={110} />
      </span>
      <svg className="stk__prop" viewBox="0 0 110 110" aria-hidden="true">
        {act.side && <g transform={still ? 'translate(152 62) scale(1.35)' : `translate(${left ? -40 : 150} 74)${left && !act.text ? ' scale(-1 1)' : ''}`}>{act.side(hand)}</g>}
        {act.on?.(eyes, hand)}
      </svg>
    </span>
  )
}

/** A still of a sticker, for the tray, the shop and a watcher's cheer: the character at the end of its act. */
export function StickerPic({ k, look, wear, size = 38 }: { k: string; /** how tall */ size?: number } & Who) {
  return (
    <span className="stk stk--still" style={{ fontSize: size / 11.6 }} aria-hidden="true">
      <Scene act={ACTS[k]} look={look} wear={wear} still />
    </span>
  )
}

/** Just a sticker's prop, for small places (a pack's tab). */
export function PropPic({ k, look = 'bot', size = 24 }: { k: string; look?: OpsStyle; size?: number }) {
  return (
    <svg className="stk--still" viewBox="-42 -42 84 84" width={size} height={size} aria-hidden="true">
      {ACTS[k].side?.(handOf(look))}
    </svg>
  )
}

/** Plays a sticker where it's put (the shop's stage). Give it a new `key` to play it again. */
export function StickerPlay({ k, word, quiet, ...who }: { k: string; word: string; quiet?: boolean } & Who) {
  useActSounds(k, quiet)
  return (
    <span className="stk stk--here" aria-hidden="true">
      <Scene act={ACTS[k]} {...who} />
      <b className="stk__word">{word}</b>
    </span>
  )
}

function useActSounds(k: string, quiet?: boolean) {
  const { play } = useSound()
  const playRef = useRef(play)
  playRef.current = play
  useEffect(() => {
    if (quiet) return
    const t = ACTS[k].sounds.map(([at, cue]) => setTimeout(() => playRef.current(cue), at))
    return () => t.forEach(clearTimeout)
  }, [k, quiet])
}

interface Spot {
  /** the head's square: its corner and its size */
  x: number
  y: number
  size: number
  /** there's no room on their right, so it all goes to their left */
  left: boolean
}
const EDGE = 6

/** how wide it all is, prop and all, in heads */
const WIDE = 1.72

/** where it comes out: `from`'s head on their score card (wherever this game keeps it), over that card rather than the next one, staying on the screen */
function spotFor(el: HTMLElement | undefined, mine: boolean): Spot {
  const vw = document.documentElement.clientWidth
  const base = (mine ? 84 : 104) * Math.min(1, Math.max(0.86, vw / 375))
  if (!el) return { x: vw / 2 - base, y: 70, size: base, left: false }
  const r = el.getBoundingClientRect()
  const size = Math.min(180, Math.max(base, r.width * 1.15))
  const bar = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0
  const card = el.closest('.mt-score')?.getBoundingClientRect().left ?? 0
  const x = Math.min(vw - size - EDGE, Math.max(EDGE, card - 2, r.left + r.width / 2 - size / 2))
  return {
    x,
    y: Math.max(Math.min(bar, 90) + 2, r.bottom - size + 4),
    size,
    left: x + size * WIDE > vw,
  }
}

/** a player's head on their score card, if it's on screen */
const cardOf = (id: string) => [...document.querySelectorAll<HTMLElement>(`[data-ops-face="${CSS.escape(id)}"]`)].find((e) => e.getBoundingClientRect().width > 0)
/** who's on a player's score card, and what they have on */
export function whoOn(id: string): Who | null {
  const el = cardOf(id)
  const look = asLook(el?.dataset.opsLook)
  return el && look ? { look, wear: asWear(el.dataset.opsWear) } : null
}

/** A sticker in a match: its sender's character comes out of their score card, acts it out, and goes back in. */
export function StickerAct({ k, word, from, mine, look, wear }: { k: string; word: string; from?: string; mine: boolean; look?: OpsStyle; wear?: Wear }) {
  useActSounds(k)
  const [at] = useState(() => {
    const el = from === undefined ? undefined : cardOf(from)
    // whoever is on the card is who acts it
    return { spot: spotFor(el, mine), look: asLook(el?.dataset.opsLook) ?? look ?? 'bot', wear: el ? asWear(el.dataset.opsWear) : wear }
  })
  const { x, y, size, left } = at.spot
  const said = useRef<HTMLElement>(null)
  const [fit, setFit] = useState({ shift: 0, scale: 1 })
  // the words stay on the screen however long they are
  useLayoutEffect(() => {
    const b = said.current
    if (!b) return
    const vw = document.documentElement.clientWidth
    // a long one may start over the edge of the head, and shrinks to what's left
    const room = left ? x + size * 0.4 : vw - x - size * 0.6
    const scale = Math.min(1, (room - EDGE) / b.offsetWidth)
    const w = b.offsetWidth * scale
    const start = left ? x + b.offsetLeft + b.offsetWidth - w : x + b.offsetLeft
    setFit({ scale, shift: Math.min(0, vw - EDGE - (start + w)) + Math.max(0, EDGE - start) })
  }, [x, size, left])
  return (
    <div className={`stk stk--out${left ? ' stk--left' : ''}`} style={{ left: x, top: y, fontSize: size / 11 }}>
      <Scene act={ACTS[k]} look={at.look} wear={at.wear} left={left} />
      <b ref={said} className="stk__word" style={{ '--shift': `${fit.shift}px`, '--fit': fit.scale } as CSSProperties}>{word}</b>
    </div>
  )
}
