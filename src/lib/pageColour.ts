import { useEffect } from 'react'

/** The phone's own bar takes this page's colour while it's open. */
export function usePageColour(colour: string | null) {
  useEffect(() => {
    if (!colour) return
    const bar = document.querySelector('meta[name="theme-color"]')
    const was = bar?.getAttribute('content')
    bar?.setAttribute('content', colour)
    return () => {
      if (was) bar?.setAttribute('content', was)
    }
  }, [colour])
}
