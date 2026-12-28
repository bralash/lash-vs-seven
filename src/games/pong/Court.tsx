import { useEffect, useRef, type ReactNode } from 'react'
import { useCostumes } from '../../match/board3d/useCostumes'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Seated } from '../../match/types'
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
  const faces = useCostumes(players, scene)

  return (
    <>
      <div className={`pong-court${table === 'flat' ? ' pong-court--flat' : ''}`} data-ult-board={table !== 'flat' || undefined}>
        <div ref={host} className="pong-court__view" aria-hidden="true" />
        {faces}
      </div>
      {table === 'flat' && flat}
    </>
  )
}
