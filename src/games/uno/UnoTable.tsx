import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useSound } from '../../lib/sound'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Table } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadBeach = () => preload3D(load)

/**
 * The table the cards fly over (board3d). The flat table (children) stays underneath, unseen, for screen readers
 * and the keyboard, and shows itself while the 3D loads or on a phone that can't draw it.
 * `from`: where on the page the card just played was, so it leaves your hand from there; `hand`: where drawn cards go.
 */
export function UnoTable({ table, from, hand, onDraw, children }: { table: Table; from: RefObject<{ x: number; y: number; w: number } | null>; hand: RefObject<HTMLElement | null>; onDraw: (() => void) | null; children: ReactNode }) {
  const { play: sound } = useSound()
  const say = useRef(sound)
  say.current = sound
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createUnoScene(el, onFail, (n) => say.current(n))))
  // the same table said again (someone's connection, a sticker) isn't news
  const sig = JSON.stringify(table)
  useLayoutEffect(() => {
    if (!scene) return
    const f = from.current
    if (f) scene.from(f.x, f.y, f.w)
    from.current = null
    const h = hand.current?.getBoundingClientRect()
    if (h) scene.hand(h.left + h.width / 2, h.top + h.height * 0.6)
    scene.set(JSON.parse(sig) as Table)
  }, [scene, sig, from, hand])
  const top = table.pile.at(-1)?.i ?? 0
  const seen = useRef(top)
  useEffect(() => {
    if (!scene && !waiting && top > seen.current) say.current('snap')
    seen.current = top
  }, [scene, waiting, top])
  return (
    <div
      className={`ch-board${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}${onDraw ? ' ch-board--live' : ''}`}
      // (a click with no detail came from the keyboard, on the flat deck's own button)
      onClick={(e) => e.detail > 0 && scene && onDraw && scene.deckAt(e.clientX, e.clientY) && onDraw()}
    >
      <div className="ch-grid">{children}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
