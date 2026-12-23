import { useCallback, useLayoutEffect, useMemo, useRef } from 'react'

const MS = 170
const EASE = 'cubic-bezier(.2, 0, 0, 1)'

/**
 * Slides each letter from where it was to where it is now, whenever letters are placed, sent back or
 * shuffled. Put `stage` on the element around the slots and the pool, and `data-letter` on whichever
 * tile is showing a letter. Purely for show: the letters are already where they belong.
 */
export function useLetterSlide(roundId: string, picked: number[], order: number[]) {
  const stage = useRef<HTMLDivElement>(null)
  const was = useRef<{ round: string; at: Map<string, DOMRect> }>({ round: '', at: new Map() })
  const running = useRef<Animation[]>([])
  const skipNext = useRef(false)

  useLayoutEffect(() => {
    // measure where tiles rest, not where a slide still under way has them
    running.current.forEach((a) => a.cancel())
    running.current = []
    const box = stage.current?.getBoundingClientRect()
    const at = new Map<string, DOMRect>()
    const tiles = [...(stage.current?.querySelectorAll<HTMLElement>('[data-letter]') ?? [])]
    if (box)
      for (const t of tiles) {
        const r = t.getBoundingClientRect()
        at.set(t.dataset.letter!, new DOMRect(r.x - box.x, r.y - box.y, r.width, r.height)) // scrolling doesn't count
      }
    const before = was.current
    was.current = { round: roundId, at }
    const still = skipNext.current || before.round !== roundId || matchMedia('(prefers-reduced-motion: reduce)').matches
    skipNext.current = false
    if (still) return
    for (const t of tiles) {
      const from = before.at.get(t.dataset.letter!)
      const to = at.get(t.dataset.letter!)!
      if (!from || Math.hypot(from.x - to.x, from.y - to.y) < 2) continue
      running.current.push(t.animate([{ transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)` }, { transform: 'none' }], { duration: MS, easing: EASE }))
    }
  }, [roundId, picked, order])

  /** The next change just happens, with no slide. */
  const skip = useCallback(() => {
    skipNext.current = true
  }, [])
  return useMemo(() => ({ stage, skip }), [skip])
}
