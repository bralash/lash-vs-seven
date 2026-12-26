/*
 * A card as a picture to send: the card on screen, on its own colour with light behind it. The drawings
 * go through as images; the words are written straight on the canvas, since an image of an SVG can't use
 * the page's font.
 */

import { imageOf } from '../lib/svgImage'

const W = 1080
const H = 1350
function box(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) throw new Error('no canvas')
  return { c, g }
}

/** The front of this card, `w` wide. Sizes are read before any turning, so it can be face down. */
async function drawFront(card: HTMLElement, w: number) {
  const face = card.querySelector<HTMLElement>('.wc__face')!
  const h = (w * 420) / 300
  const k = w / face.offsetWidth
  const { c, g } = box(w, h)
  const defs = face.querySelector('defs')
  for (const svg of face.querySelectorAll('svg')) {
    const crew = svg.classList.contains('crew')
    const img = await imageOf(svg, crew ? null : defs)
    if (!crew) {
      g.drawImage(img, 0, 0, w, h)
      continue
    }
    const s = getComputedStyle(svg)
    const cw = parseFloat(s.width) * k
    const ch = (cw * 360) / 300
    g.drawImage(img, parseFloat(s.left) * k, h - parseFloat(s.bottom) * k - ch, cw, ch)
  }
  const u = w / 300
  g.textAlign = 'center'
  for (const t of face.querySelectorAll('text')) {
    const s = getComputedStyle(t)
    const size = parseFloat(s.fontSize)
    g.font = `${s.fontWeight} ${size * u}px ${s.fontFamily}`
    if ('letterSpacing' in g) g.letterSpacing = `${(parseFloat(s.letterSpacing) || 0) * u}px`
    g.fillStyle = s.fill
    g.globalAlpha = Number(s.opacity)
    g.fillText(t.textContent ?? '', Number(t.getAttribute('x')) * u, Number(t.getAttribute('y')) * u)
  }
  return c
}

export async function drawCardPicture(card: HTMLElement, line: string): Promise<Blob> {
  await document.fonts?.ready
  const paper = card.style.getPropertyValue('--paper')
  const ink = card.style.getPropertyValue('--ink')
  const front = await drawFront(card, 720)
  const { c, g } = box(W, H)
  g.fillStyle = paper
  g.fillRect(0, 0, W, H)
  g.save()
  g.translate(W / 2, 600)
  g.fillStyle = '#fff'
  g.globalAlpha = 0.45
  for (let i = 0; i < 14; i++) {
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, 1400, ((i + 0.05) / 14) * Math.PI * 2, ((i + 0.52) / 14) * Math.PI * 2)
    g.fill()
  }
  g.restore()
  g.save()
  g.translate(W / 2, 592)
  g.rotate(-0.035)
  g.shadowColor = 'rgb(60 40 10 / .32)'
  g.shadowBlur = 50
  g.shadowOffsetY = 26
  g.drawImage(front, -360, -504)
  g.restore()
  g.textAlign = 'center'
  g.fillStyle = ink
  const font = getComputedStyle(card.querySelector('text')!).fontFamily
  let size = 54
  do g.font = `800 ${size}px ${font}`
  while (g.measureText(line).width > W - 120 && (size -= 2) > 28)
  g.fillText(line, W / 2, 1216)
  g.globalAlpha = 0.75
  g.font = `600 34px ${font}`
  g.fillText(location.host, W / 2, 1274)
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('picture'))), 'image/png'))
}
