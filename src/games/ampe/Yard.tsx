import { useEffect, useRef, type ReactNode } from 'react'
import { useCostumes } from '../../match/board3d/useCostumes'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import type { Seated } from '../../match/types'
import type { YardView } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadYard = () => preload3D(load)

/** The school yard in 3D (board3d), filling the screen; `.ampe-yard` marks where the two stand (you first). Or the flat one. */
export function Yard({ read, players, flat, children, onYard }: { read: () => YardView; players: [Seated | null, Seated | null]; flat: ReactNode; children: ReactNode; onYard: (is: 'coming' | '3d' | 'flat') => void }) {
  const now = useRef(read)
  now.current = read
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createYardScene(el, onFail, () => now.current())))
  const yard = scene ? '3d' : waiting ? 'coming' : 'flat'
  useEffect(() => onYard(yard), [onYard, yard])
  const faces = useCostumes(players, scene)
  return (
    <>
      <div className={`ampe-yard${yard === 'flat' ? ' ampe-yard--flat' : ''}`} data-ult-board={yard !== 'flat' || undefined}>
        <div ref={host} className="ampe-yard__view" aria-hidden="true" />
        {faces}
        {yard !== 'flat' && children}
      </div>
      {yard === 'flat' && flat}
    </>
  )
}
