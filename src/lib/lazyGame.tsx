import { lazy, Suspense, type ComponentType } from 'react'
import { Link } from 'react-router-dom'
import { Note, Wait } from '../lobby/parts'

const RELOADED = 'lvs_reloaded'

/**
 * A page left open over a deploy asks for files that are no longer there. Loading the page again gets
 * the new ones; if that has just been tried and it still fails, say so instead of going round in circles.
 */
function freshCopy(err: unknown): Promise<never> {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED) ?? 0) > 15_000) {
      sessionStorage.setItem(RELOADED, String(Date.now()))
      location.reload()
      return new Promise(() => {})
    }
  } catch {
    /* no storage: show the message */
  }
  return Promise.reject(err)
}

/** A route's element for a game whose code is only fetched when it's opened. */
export function game<K extends string>(load: () => Promise<Record<K, ComponentType>>, name: K) {
  const Game: ComponentType = lazy<ComponentType>(() => load().then((m) => ({ default: m[name] }), freshCopy))
  return {
    element: (
      <Suspense fallback={<div className="page home"><Wait>Opening…</Wait></div>}>
        <Game />
      </Suspense>
    ),
    errorElement: <DidNotOpen />,
  }
}

function DidNotOpen() {
  return (
    <div className="page home">
      <Note title="That didn’t open" mood="sorry" actions={<><button type="button" className="soft-go" onClick={() => location.reload()}>Try again</button><Link to="/" className="lb-soft lb-soft--big">All games</Link></>}>
        <p>Check your connection, then try again.</p>
      </Note>
    </div>
  )
}
