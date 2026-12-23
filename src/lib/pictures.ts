/** kept, so the browser doesn't drop them before they're needed */
const kept: HTMLImageElement[] = []

/**
 * Fetches a game's big pictures as soon as its code is opened (call it at the top of the file): they're
 * in place by the time a match starts, and saved for playing with no internet (see src/sw.js).
 */
export function fetchEarly(...urls: string[]) {
  for (const url of urls) {
    const img = new Image()
    img.src = url
    kept.push(img)
  }
}
