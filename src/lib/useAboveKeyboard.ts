import { useEffect } from 'react'

/** Shorter than this and it's the browser's own bar coming or going, not a keyboard. */
const KEYBOARD = 120

/**
 * While a phone's keyboard is up, the page scrolls so that what's being typed in stays above it, with
 * the button it goes with. The keyboard lies over the page without making it shorter, so a screen that
 * just fits the phone has nowhere to scroll to: it gets the keyboard's height as extra room at the end.
 *
 * `within`: only boxes inside this. `keep`: what has to stay in sight along with the box, if it fits.
 */
export function useAboveKeyboard(within: string, keep: string) {
  useEffect(() => {
    const seen = window.visualViewport
    if (!seen) return
    const root = document.documentElement
    let later = 0

    const lift = () => {
      const box = document.activeElement
      if (seen.scale > 1.01) return // zoomed in by hand: they're looking where they want to
      const keyboard = root.clientHeight - seen.height
      const up = keyboard > KEYBOARD && box instanceof HTMLInputElement && !!box.closest(within)
      // (it goes when the keyboard does, not on blur: a button tapped to leave the box mustn't move away)
      if (keyboard <= KEYBOARD) document.body.style.paddingBottom = ''
      if (!up) return
      document.body.style.paddingBottom = `${Math.round(keyboard)}px`
      const group = box.closest(keep)?.getBoundingClientRect()
      const own = box.getBoundingClientRect()
      const rect = group && group.height < seen.height - 24 ? group : own
      // room under it for a line saying what went wrong
      const over = rect.bottom + 40 - (seen.offsetTop + seen.height)
      const spare = rect.top - seen.offsetTop - 8
      const by = Math.min(over, spare)
      if (by > 1) window.scrollBy({ top: by, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }
    // the keyboard slides up, and iPhones move the page a little themselves: look again once it's settled
    const soon = () => {
      clearTimeout(later)
      later = window.setTimeout(() => {
        lift()
        later = window.setTimeout(lift, 400)
      }, 80)
    }

    document.addEventListener('focusin', soon)
    seen.addEventListener('resize', soon)
    return () => {
      clearTimeout(later)
      document.removeEventListener('focusin', soon)
      seen.removeEventListener('resize', soon)
      document.body.style.paddingBottom = ''
    }
  }, [within, keep])
}
