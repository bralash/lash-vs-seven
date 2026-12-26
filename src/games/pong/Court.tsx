import { useEffect, useRef, type ReactNode } from 'react'
import { PAPER } from '../../components/crew/paper'
import type { Look } from '../../components/crew/paper/faces'
import { PaperHead } from '../../components/crew/paper/kit'
import { imageOf } from '../../lib/svgImage'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { usePlayerLook, usePlayerWear } from '../../match/looks'
import type { Seated } from '../../match/types'
import type { Side } from '../pingpong/engine'
import type { Costume, Face } from './board3d/player'
import type { CourtView } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadCourt = () => preload3D(load)

export interface CourtProps {
  read: () => CourtView
  /** near end first */
  players: [Seated | null, Seated | null]
  /** what shows where the 3D table can't be drawn */
  flat: ReactNode
  onTable: (is: 'coming' | '3d' | 'flat') => void
}
const MOODS: [Face, Look][] = [['back', 'idle'], ['idle', 'idle'], ['win', 'win'], ['sulk', 'sulk'], ['ouch', 'ouch'], ['shock', 'shock']]

/**
 * The table in 3D (board3d), which fills the screen; this element marks where the table goes, or shows
 * the flat one.
 */
export function Court({ read, players, flat, onTable }: CourtProps) {
  const now = useRef(read)
  now.current = read
  const flatUp = useRef(false)
  // a flat table that's already up isn't swapped in the middle of a rally
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createCourtScene(el, onFail, () => now.current())),
    () => flatUp.current && now.current().phase === 'rally',
  )
  const table = scene ? '3d' : waiting ? 'coming' : 'flat'
  flatUp.current = table === 'flat'
  useEffect(() => onTable(table), [onTable, table])
  const looks = [usePlayerLook(players[0]?.id) ?? 'bot', usePlayerLook(players[1]?.id) ?? 'bot'] as const
  const wears = [usePlayerWear(players[0]?.id), usePlayerWear(players[1]?.id)] as const
  const faces = useRef<HTMLDivElement>(null)
  const drawn = JSON.stringify([looks, wears])
  useEffect(() => {
    if (!scene) return
    let alive = true
    for (const s of [0, 1] as Side[]) {
      const svgs = [...(faces.current?.querySelectorAll<SVGSVGElement>(`[data-side="${s}"] svg.crew-face`) ?? [])]
      Promise.all(svgs.map((svg) => imageOf(svg))).then(
        (all) => {
          if (alive) scene.dress(s, { shades: PAPER[looks[s]].shades, hand: PAPER[looks[s]].hand?.[0], heads: Object.fromEntries(MOODS.map(([f], i) => [f, all[i]])) as Costume['heads'] })
        },
        () => {},
      )
    }
    return () => void (alive = false)
  }, [scene, drawn])

  return (
    <>
      <div className={`pong-court${table === 'flat' ? ' pong-court--flat' : ''}`} data-ult-board={table !== 'flat' || undefined}>
        <div ref={host} className="pong-court__view" aria-hidden="true" />
        <div ref={faces} className="pong-court__faces" aria-hidden="true">
          {([0, 1] as Side[]).map((s) => (
            <div key={s} data-side={s}>
              {MOODS.map(([f, mood]) => (
                <span key={f} data-face={f}><PaperHead who={PAPER[looks[s]]} wear={wears[s]} mood={mood} size={64} /></span>
              ))}
            </div>
          ))}
        </div>
      </div>
      {table === 'flat' && flat}
    </>
  )
}
