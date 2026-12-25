import { useEffect, useRef, useState } from 'react'
import type { BoardScene } from './scene'

const load = () => import('./scene')
/** this phone couldn't keep up, or has no 3D: the flat board until the app is opened again */
let givenUp = false

const wanted = () => !givenUp && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/** Fetches the 3D code while players are still in the lobby. */
export function preloadBoard3D() {
  if (wanted()) load().catch(() => {})
}

/**
 * The 3D board, drawn inside `host`. Null while it loads, or for good on a phone that can't: the flat
 * board is showing then. `busy` says when a finger is on the flat board, so it isn't swapped from under it.
 */
export function useBoard3D(busy: () => boolean) {
  const host = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<BoardScene | null>(null)
  const isBusy = useRef(busy)
  isBusy.current = busy

  useEffect(() => {
    const el = host.current
    if (!el || !wanted()) return
    let alive = true
    let made: BoardScene | null = null
    let wait: ReturnType<typeof setTimeout>
    const giveUp = () => {
      givenUp = true
      if (!alive) return
      setScene(null)
      made?.dispose()
      made = null
    }
    load()
      .then((m) => m.createBoardScene(el, giveUp))
      .then(
        (s) => {
          if (!alive) return s.dispose()
          made = s
          if (import.meta.env.DEV) (window as { chess3d?: BoardScene }).chess3d = s // for the browser tests
          const show = () => {
            if (made !== s) return
            if (isBusy.current()) wait = setTimeout(show, 150)
            else setScene(s)
          }
          show()
        },
        () => {}, // no connection or no WebGL: the flat board is already up
      )
    return () => {
      alive = false
      clearTimeout(wait)
      made?.dispose()
      made = null
      setScene(null)
    }
  }, [])

  return { scene, host }
}
