import { useEffect, useRef, type ReactNode } from 'react'
import { useCostumes } from '../../match/board3d/useCostumes'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Seated } from '../../match/types'
import type { RaceView } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadTrack = () => preload3D(load)

/** The race in 3D (board3d), filling the screen; `.dash-track` marks where the runners go. Or the flat board. `next`: the scene of the race coming up, got ready while the last one's still up. */
export function Track({ read, players, next, flat, onTrack }: { read: () => RaceView; players: [Seated | null, Seated | null]; next: number | null; flat: ReactNode; onTrack: (is: 'coming' | '3d' | 'flat') => void }) {
  const now = useRef(read)
  now.current = read
  const flatUp = useRef(false)
  // a flat race that's already going isn't swapped halfway
  const { scene, host, waiting } = useScene3D(
    (el, onFail) => load().then((m) => m.createRaceScene(el, onFail, () => now.current())),
    () => flatUp.current && now.current().t > 0,
  )
  const track = scene ? '3d' : waiting ? 'coming' : 'flat'
  flatUp.current = track === 'flat'
  useEffect(() => onTrack(track), [onTrack, track])
  useEffect(() => {
    if (scene && next !== null) scene.ready(next)
  }, [scene, next])
  const faces = useCostumes(players, scene)
  return (
    <>
      <div className={`dash-track${track === 'flat' ? ' dash-track--flat' : ''}`} data-ult-board={track !== 'flat' || undefined}>
        <div ref={host} className="dash-track__view" aria-hidden="true" />
        {faces}
      </div>
      {track === 'flat' && flat}
    </>
  )
}
