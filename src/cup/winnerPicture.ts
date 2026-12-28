import { imageOf } from '../lib/svgImage'
import { C, logo, rounded, shape, text } from '../match/shareCard'
import { PEKA_LOGO } from './art'

const W = 1080
const H = 1350

const picture = (src: string) =>
  new Promise<HTMLImageElement | null>((ok) => {
    const i = new Image()
    i.onload = () => ok(i)
    i.onerror = () => ok(null)
    i.src = src
  })

/** The champion's picture for WhatsApp: them on their block under the cup, the bakery's sign, and who they beat. */
export async function drawWinner(p: { name: string; beat: { round: string; name: string; score: string }[]; figure: SVGSVGElement; trophy: SVGSVGElement }): Promise<Blob> {
  const [who, cup, peka] = await Promise.all([
    imageOf(p.figure).catch(() => null),
    imageOf(p.trophy).catch(() => null),
    picture(PEKA_LOGO),
    ...[600, 700, 800].map((w) => document.fonts.load(`${w} 40px "Bricolage Grotesque"`).catch(() => [])),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#8f1414'
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgb(255 255 255 / .07)'
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + 0.1
    ctx.beginPath()
    ctx.moveTo(W / 2, 560)
    ctx.arc(W / 2, 560, 1300, a, a + 0.2)
    ctx.closePath()
    ctx.fill()
  }

  // the bakery's sign
  if (peka) ctx.drawImage(peka, W / 2 - 170, 34, 340, (340 * peka.height) / peka.width)
  text(ctx, `${p.name} wins the Peka Cup`, W / 2, 366, 108, '#fff6e6', { align: 'center', width: W - 90, min: 54 })

  // the champion on a gold block, the cup beside them
  const top = 990
  const bw = 720
  const x = (W - bw) / 2
  ctx.fillStyle = C.gold
  ctx.fillRect(x, top, bw, 120)
  shape(ctx, [[W / 2 + 16, top], [x + bw, top], [x + bw, top + 120], [W / 2 - 6, top + 120]], C.goldFold)
  shape(ctx, [[x + 28, top - 24], [x + bw - 28, top - 24], [x + bw, top], [x, top]], '#ffe791')
  if (who) ctx.drawImage(who, W / 2 - 335, top - 10 - (410 * 338) / 300, 410, (410 * 360) / 300)
  if (cup) ctx.drawImage(cup, W / 2 + 62, top - 318, 250, 312)

  const sheet = { y: 1050, h: 152 }
  rounded(ctx, 40, sheet.y, W - 80, sheet.h, 40, C.sheet)
  const each = (W - 120) / p.beat.length
  p.beat.forEach((b, i) => {
    const cx = 60 + each * (i + 0.5)
    text(ctx, b.round, cx, sheet.y + 42, 25, C.mute, { weight: 600, align: 'center', width: each - 20 })
    text(ctx, b.score, cx, sheet.y + 94, 50, C.ink, { align: 'center', width: each - 20 })
    text(ctx, b.name, cx, sheet.y + 130, 28, C.ink, { weight: 700, align: 'center', width: each - 20 })
  })
  logo(ctx, 38, 1222, 104)
  text(ctx, 'Think you can take it off me?', 156, 1272, 40, '#fff6e6', { width: 660 })
  text(ctx, `${location.host}/pekacup`, 156, 1309, 28, '#fff6e6', { weight: 600, width: 660 })
  text(ctx, new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), W - 56, 1309, 26, '#fff6e6', { weight: 600, align: 'right' })
  return new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('toBlob failed'))), 'image/png'))
}
