import { useEffect, useImperativeHandle, useRef, type ReactNode, type Ref } from 'react'
import { useCostumes } from '../../match/board3d/useCostumes'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Seated } from '../../match/types'
import type { KickView } from './board3d/scene'
import type { Spot } from './engine'

const load = () => import('./board3d/scene')
export const preloadPark = () => preload3D(load)

export interface ParkHandle {
  /** the spot in the goal under a point on the page */
  spot(x: number, y: number): Spot | null
  /** metres in the goal to a pixel */
  perPx(): number
}

/** The park in 3D (board3d), filling the screen; `.so-court` marks where the goal goes. Or the flat pitch, where that can't be drawn. */
export function Park({ read, players, flat, onPark, ref }: { read: () => KickView; players: [Seated | null, Seated | null]; flat: ReactNode; onPark: (is: 'coming' | '3d' | 'flat') => void; ref: Ref<ParkHandle | null> }) {
  const now = useRef(read)
  now.current = read
  const flatUp = useRef(false)
  // a flat pitch that's already up isn't swapped in the middle of a kick
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createKickScene(el, onFail, () => now.current())),
    () => flatUp.current && (!!now.current().strike || !!now.current().aim),
  )
  const park = scene ? '3d' : waiting ? 'coming' : 'flat'
  flatUp.current = park === 'flat'
  useEffect(() => onPark(park), [onPark, park])
  useImperativeHandle<ParkHandle | null, ParkHandle | null>(ref, () => scene, [scene])
  const faces = useCostumes(players, scene)
  return (
    <>
      <div className={`so-court${park === 'flat' ? ' so-court--flat' : ''}`} data-ult-board={park !== 'flat' || undefined}>
        <div ref={host} className="so-court__view" aria-hidden="true" />
        {faces}
      </div>
      {park === 'flat' && flat}
    </>
  )
}
