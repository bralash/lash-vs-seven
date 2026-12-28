import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react'
import { useSound } from '../../lib/sound'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Table } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadNight = () => preload3D(load)

/**
 * The table the cards are slapped on (board3d). The flat table (children) stays underneath, unseen, for
 * screen readers, and shows itself while the 3D loads or on a phone that can't draw it.
 * `from`: where on the page the card just played was, so it leaves your hand from there.
 * `pileAt`: filled in with whose pile is at a spot on the page, while the 3D table is up.
 * `onSettled`: everything played so far has landed.
 */
export function SparTable({ table, from, pileAt, onSettled, children }: { table: Table; from: RefObject<{ x: number; y: number; w: number } | null>; pileAt: RefObject<((x: number, y: number) => number | null) | null>; onSettled: () => void; children: ReactNode }) {
  const { play: sound } = useSound()
  const say = useRef({ sound, onSettled })
  say.current = { sound, onSettled }
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createSparScene(el, onFail, (n) => say.current.sound(n), () => say.current.onSettled())))
  // the same table said again (someone's connection, a sticker) isn't news
  const sig = JSON.stringify(table)
  useLayoutEffect(() => {
    const f = from.current
    if (scene && f) scene.from(f.x, f.y, f.w)
    from.current = null
    scene?.set(JSON.parse(sig) as Table)
  }, [scene, sig, from])
  useEffect(() => {
    pileAt.current = scene ? scene.pileAt : null
    return () => void (pileAt.current = null)
  }, [scene, pileAt])
  const cards = useRef(table.plays.length)
  useEffect(() => {
    if (scene || waiting) return
    if (table.plays.length > cards.current) say.current.sound('slap')
    cards.current = table.plays.length
    say.current.onSettled()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, waiting, sig])
  return (
    <div className={`ch-board${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}>
      <div className="ch-grid">{children}</div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
