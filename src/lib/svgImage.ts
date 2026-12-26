/** what the stylesheet decides about a drawing, which has to travel with it */
const LOOKS = ['fill', 'stroke', 'stroke-width', 'opacity', 'transform', 'transform-origin', 'transform-box', 'display', 'visibility'] as const

/** A drawing on the page as an image for a canvas, looking as it does now. Its words are left out: an image can't use the page's font. */
export function imageOf(svg: SVGSVGElement, defs: Element | null = null): Promise<HTMLImageElement> {
  const copy = svg.cloneNode(true) as SVGSVGElement
  const from = svg.querySelectorAll<SVGElement>('*')
  copy.querySelectorAll<SVGElement>('*').forEach((el, i) => {
    const s = getComputedStyle(from[i])
    for (const k of LOOKS) {
      const v = s.getPropertyValue(k)
      if (v) el.style.setProperty(k, v)
    }
    el.style.animation = 'none'
  })
  copy.querySelectorAll('text').forEach((t) => t.remove())
  // the card's edge is drawn in a second layer that borrows the first one's patterns
  if (defs && !copy.querySelector('defs')) copy.prepend(defs.cloneNode(true))
  const [, , w, h] = (svg.getAttribute('viewBox') ?? '0 0 300 420').split(' ').map(Number)
  copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copy.setAttribute('width', String(w * 3))
  copy.setAttribute('height', String(h * 3))
  copy.removeAttribute('class')
  return new Promise((ok, no) => {
    const img = new Image()
    img.onload = () => ok(img)
    img.onerror = () => no(new Error('drawing'))
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`
  })
}
