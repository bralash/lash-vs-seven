import { useEffect, useRef, useState } from 'react'

/** how long the board may stay blank waiting for the 3D one before the flat one shows */
const PATIENCE_MS = 2500
/** this phone couldn't keep up, or has no 3D: the flat boards until the app is opened again */
let givenUp = false

const wanted = () => !givenUp && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/** Fetches a game's 3D code while players are still in the lobby. */
export function preload3D(load: () => Promise<unknown>) {
  if (wanted()) load().catch(() => {})
}

/**
 * A 3D board, drawn inside `host`. Null while it loads, or for good on a phone that can't: the flat board is
 * showing then. `busy` says when a finger is on the flat board, so it isn't swapped from under it.
 * `waiting`: nothing to show yet, so the flat board needn't flash up first. `make` is read once.
 */
export function useScene3D<S extends { dispose(): void }>(make: (host: HTMLElement, onFail: () => void) => Promise<S>, busy: () => boolean = () => false) {
  const host = useRef<HTMLDivElement>(null)
  const [scene, setScene] = useState<S | null>(null)
  const isBusy = useRef(busy)
  isBusy.current = busy
  const making = useRef(make)
  const [waiting, setWaiting] = useState(wanted)

  useEffect(() => {
    const el = host.current
    if (!el || !wanted()) return
    let alive = true
    const patience = setTimeout(() => setWaiting(false), PATIENCE_MS)
    let made: S | null = null
    let wait: ReturnType<typeof setTimeout>
    const giveUp = () => {
      givenUp = true
      if (!alive) return
      setWaiting(false)
      setScene(null)
      made?.dispose()
      made = null
    }
    making.current(el, giveUp).then(
      (s) => {
        if (!alive) return s.dispose()
        made = s
        if (import.meta.env.DEV) (window as { board3d?: S }).board3d = s // for the browser tests
        const show = () => {
          if (made !== s) return
          if (isBusy.current()) wait = setTimeout(show, 150)
          else {
            setScene(s)
            setWaiting(false)
          }
        }
        show()
      },
      () => alive && setWaiting(false), // no connection or no WebGL: the flat board is already up
    )
    return () => {
      alive = false
      clearTimeout(wait)
      clearTimeout(patience)
      made?.dispose()
      made = null
      setScene(null)
    }
  }, [])

  return { scene, host, waiting }
}
