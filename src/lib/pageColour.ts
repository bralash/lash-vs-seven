import { useEffect, useLayoutEffect } from 'react'

const bar = () => document.querySelector('meta[name="theme-color"]')
/** what the match on screen has asked for: it goes before the page round it */
let match: string | null = null

/** A match that isn't always in the same place: the phone's bar, and whatever shows past the page, take the place's colour. */
export function useMatchColour(colour: string | null) {
  useLayoutEffect(() => {
    if (!colour) return
    const root = document.documentElement.style
    const [beyond, was] = [root.getPropertyValue('--beyond'), bar()?.getAttribute('content')]
    match = colour
    bar()?.setAttribute('content', colour)
    // after the lobby round it has set its own
    const t = setTimeout(() => root.setProperty('--beyond', colour))
    return () => {
      match = null
      clearTimeout(t)
      root.setProperty('--beyond', beyond)
      if (was) bar()?.setAttribute('content', was)
    }
  }, [colour])
}

/** The phone's own bar takes this page's colour while it's open. */
export function usePageColour(colour: string | null) {
  useEffect(() => {
    if (!colour) return
    const was = bar()?.getAttribute('content')
    bar()?.setAttribute('content', match ?? colour)
    return () => {
      if (was) bar()?.setAttribute('content', match ?? was)
    }
  }, [colour])
}
