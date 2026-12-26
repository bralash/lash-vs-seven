import { useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type PointerEventHandler, type ReactNode, type Ref } from 'react'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { FlatTable, type FlatHandle } from './Table'
import type { Sink, Spot, Strike, View } from './ways'

const load = () => import('./board3d/scene')
export const preloadPool = () => preload3D(load)

/** The table lies across a wide screen and stands up a tall one: the bigger way round for either. */
const WIDE = '(orientation: landscape)'
export function useLying() {
  const [lying, setLying] = useState(() => matchMedia(WIDE).matches)
  useEffect(() => {
    const m = matchMedia(WIDE)
    const on = () => setLying(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return lying
}

export interface BoardHandle {
  /** where every ball is right now */
  balls(p: ArrayLike<number>, sinks?: Sink[], strike?: Strike | null): void
  rolling(on: boolean): void
  /** the table under a point on the page */
  at(x: number, y: number): Spot | null
  jolt(by: number): void
  peer(at: Spot): void
}

/**
 * The table: the 3D one (board3d), which fills the screen behind everything while this element marks its place,
 * or the flat one where that can't be drawn. `pos` is where the balls stand when nothing's rolling.
 */
export function PoolBoard({ view, pos, rolling, lying, busy, ref, children, ...on }: {
  view: View
  pos: ArrayLike<number>
  rolling: boolean
  lying: boolean
  /** a finger is on the table: don't swap one for the other under it */
  busy: () => boolean
  ref: Ref<BoardHandle>
  children?: ReactNode
  onPointerDown: PointerEventHandler
  onPointerMove: PointerEventHandler
  onPointerUp: PointerEventHandler
  onPointerCancel: PointerEventHandler
}) {
  const way = useRef(lying)
  way.current = lying
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createPoolScene(el, onFail, way.current)), busy)
  const flat = useRef<FlatHandle>(null)
  useImperativeHandle(ref, () => ({
    balls(p, sinks, strike) {
      scene?.balls(p, sinks, strike)
      flat.current?.balls(p, sinks)
    },
    rolling: (on) => scene?.rolling(on),
    at: (x, y) => (scene ? scene.at(x, y) : (flat.current?.at(x, y) ?? null)),
    jolt: (by) => scene?.jolt(by),
    peer: (at) => scene?.peer(at),
  }), [scene])

  useLayoutEffect(() => scene?.lie(lying), [scene, lying])
  // at rest the balls stand where the frame says (before the aim, which is drawn from them)
  useLayoutEffect(() => {
    if (rolling) return
    scene?.balls(pos)
    flat.current?.balls(pos)
  })
  useLayoutEffect(() => scene?.set(view), [scene, view])

  const drawn = !scene && !waiting
  return (
    <div className={`poolm-table${drawn ? ' poolm-table--flat' : ''}`} data-ult-board role="img" aria-label="The pool table" {...on}>
      <div ref={host} className="poolm-spot" aria-hidden="true" />
      {drawn && <FlatTable ref={flat} view={view} pos={pos} lying={lying} />}
      {children}
    </div>
  )
}
