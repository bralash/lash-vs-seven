import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

/**
 * How to play in moving pictures: swipe through a few small scenes with a line or two under each.
 * The written rules stay behind a link (HowToPlay).
 */
export interface Picture {
  title: string
  /** what the picture shows, in a few short lines */
  lines: string[]
  /** `playing`: it's the one on screen. `onLine`: which line it's showing now. */
  scene: (playing: boolean, onLine: (line: number) => void) => ReactNode
}
export interface Pictures {
  /** how you win, always in view */
  goal: string
  list: Picture[]
}

/**
 * Plays a scene's steps over and over while it's on screen, and goes back to the start when it's swiped away.
 * `run` changes on every time round: use it as the scene's key, so it fades in afresh instead of sliding back.
 */
export function useSteps(steps: { ms: number; line?: number }[], playing: boolean, onLine: (line: number) => void) {
  const [t, setT] = useState({ run: 0, i: 0 })
  const line = steps[t.i].line ?? 0
  useEffect(() => {
    if (!playing) setT((x) => ({ run: x.run + 1, i: 0 }))
  }, [playing])
  useEffect(() => onLine(line), [line, onLine])
  useEffect(() => {
    if (!playing) return
    const id = setTimeout(() => setT((x) => (x.i + 1 < steps.length ? { ...x, i: x.i + 1 } : { run: x.run + 1, i: 0 })), steps[t.i].ms)
    return () => clearTimeout(id)
  }, [playing, t, steps])
  return t
}

/** a place in the picture (100 × 64), for its `--x` and `--y` */
export const place = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties

function Slide({ p, playing }: { p: Picture; playing: boolean }) {
  const [line, setLine] = useState(0)
  return (
    <li className="pics__slide" aria-label={p.title}>
      <div className="pics__art" aria-hidden="true">{p.scene(playing, setLine)}</div>
      <h3>{p.title}</h3>
      {p.lines.map((l, i) => (
        <p key={l} className={p.lines.length > 1 && line === i ? 'is-on' : undefined}>{l}</p>
      ))}
    </li>
  )
}

export function PictureRules({ pictures, onDone, onAll }: { pictures: Pictures; onDone: () => void; onAll: () => void }) {
  const { goal, list } = pictures
  const strip = useRef<HTMLUListElement>(null)
  const [at, setAt] = useState(0)
  const last = at === list.length - 1
  const go = (i: number) => {
    const el = strip.current
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollTo({ left: i * el.clientWidth, behavior: reduce ? 'auto' : 'smooth' })
  }
  return (
    <div className="pics">
      <p className="pics__goal">{goal}</p>
      <ul ref={strip} className="pics__strip" onScroll={(e) => setAt(Math.min(list.length - 1, Math.max(0, Math.round(e.currentTarget.scrollLeft / (e.currentTarget.clientWidth || 1)))))}>
        {list.map((p, i) => (
          <Slide key={p.title} p={p} playing={i === at} />
        ))}
      </ul>
      <div className="pics__nav">
        <button type="button" className="pics__btn" disabled={at === 0} onClick={() => go(at - 1)}>Back</button>
        <span className="pics__dots" role="img" aria-label={`${at + 1} of ${list.length}`}>
          {list.map((p, i) => <i key={p.title} className={i === at ? 'is-on' : undefined} />)}
        </span>
        <button type="button" className="pics__btn pics__btn--go" onClick={() => (last ? onDone() : go(at + 1))}>{last ? 'Got it' : 'Next'}</button>
      </div>
      <button type="button" className="pics__all" onClick={onAll}>All the rules</button>
    </div>
  )
}
