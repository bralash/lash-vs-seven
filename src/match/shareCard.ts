// Draws the shareable result picture (1080×1350, portrait: fits WhatsApp status / Instagram) on a canvas
// in the player's browser; no server involved. It's the end of the match (EndScene) cut from paper:
// everybody on their block in the game's colour, then the game's own board on a sheet below.

import type { Kind } from '../games/chess/engine'
import { KNIGHT_EYE, PIECE_ART } from '../games/chess/pieces'
import { CARD, CARD_FOLDS, CARD_L, CARD_L_FOLD, CARD_PAPER, CARD_TILT } from '../components/Logo'
import { imageOf } from '../lib/svgImage'
import { ICONS } from '../pages/home/icons'

export type Seat01 = 0 | 1
/** any seat, for games for up to four */
export type SeatN = 0 | 1 | 2 | 3

export interface CardPlayer {
  name: string
  seat: SeatN
  /** the big number on their card (points, rounds, games…) */
  score: string
  /** small caption under the score */
  meta: string
}

export type CardDetail =
  /** Word Hunt: the 4×4 board with one word's path lit up, plus a few stats on the right */
  | { kind: 'grid'; letters: string[]; path: number[]; word: string; points: string; stats: [string, string][] }
  /** Anagram Race: one row per round */
  | { kind: 'rounds'; rows: { word: string; seat: SeatN | null; note: string }[] }
  /** Tic-Tac-Toe: the deciding board and its strike, plus stats */
  | { kind: 'ttt'; board: string; line?: number[]; stats: [string, string][] }
  /** Connect Four: the deciding 7×6 board with the winning four struck through, plus stats */
  | { kind: 'c4'; board: string; line?: number[]; stats: [string, string][] }
  /** Checkers: the final board (kings crowned), the last square moved to marked, plus stats */
  | { kind: 'checkers'; board: string; last?: number; stats: [string, string][] }
  /** Chess: the final board, the last move marked, plus stats */
  | { kind: 'chess'; board: string; last?: [number, number]; stats: [string, string][] }
  /** Sudoku: the board as it ended, each finished box in the colour of whoever finished it, plus stats */
  | { kind: 'sudoku'; puzzle: string; grid: string; owner: number[]; stats: [string, string][] }
  /** Othello: the final board, with the last square played marked, plus stats */
  | { kind: 'othello'; board: string; last?: number; stats: [string, string][] }
  /** Oware: the final pits (seat 1's row across the top, right to left), plus stats */
  | { kind: 'oware'; pits: number[]; stats: [string, string][] }
  /** Ludo: the final board — yards in their colours (null = not in play), every token where it ended */
  | { kind: 'ludo'; yards: { x: number; y: number; hex: string | null }[]; tokens: { x: number; y: number; hex: string; home: boolean }[]; stats: [string, string][] }
  /** Dots & Boxes: the final board with every box in its owner's colour, plus stats */
  | { kind: 'dots'; size: number; lines: string; boxes: string; initials: [string, string]; stats: [string, string][] }
  /** Crossword: the finished grid, each square in the colour of whoever claimed it first ('.' unsolved, '#' blank) */
  | { kind: 'crossword'; rows: number; cols: number; colours: string; stats: [string, string][] }
  /** Battleship: the loser's sea as the winner left it — hits in the winner's colour, misses, unhit ships, plus stats */
  | { kind: 'battleship'; board: string; seat: Seat01; stats: [string, string][] }
  /** Quoridor: the final board (n×n) — both pawns, every wall in its owner's colour (codes as in the game's engine), plus stats */
  | { kind: 'quoridor'; n: number; pos: [number, number]; walls: number[]; stats: [string, string][] }
  /** Battleword: each player's colours only (no letters, Wordle-style), by seat, and the word each was cracking */
  | { kind: 'battleword'; grids: [string[], string[]]; words: [string, string] }

export interface CardInput {
  game: string
  /** index into players, or -1 for a draw */
  winner: number
  /** two, or up to four in games for more */
  players: CardPlayer[]
  /** e.g. "2 — 1" */
  scoreLine: string
  /** the line under the winner's name, when how it was won is worth saying (e.g. "SOLVED IN 6:42"; set in small letters) */
  headline?: string
  detail: CardDetail
  /** the all-time head-to-head, in seat order, e.g. "Lash 7 — 5 Seven · all-time" */
  rivalry?: string
  /** shown in the footer, e.g. "lash-vs-seven.web.app/wordhunt" */
  link: string
}

const W = 1080
const H = 1350

export const C = {
  ink: '#1c1512',
  mute: '#6b5f55',
  sheet: '#fffaec',
  paper: '#fffaf0',
  /** a tray the pieces lie in */
  tray: '#ecdfc3',
  fold: '#e3d3b0',
  gold: '#ffc93c',
  goldFold: '#f0b420',
  good: '#3fae78',
}
/** each seat's paper: lit side, shaded side */
const SEAT = [['#ff7a3d', '#e85f22'], ['#5b7cf5', '#3f5fd8'], ['#45b07c', '#2f8f60'], ['#b083e6', '#9163cc']]
/** …and the softer paper their blocks are cut from */
const BLOCK = [['#ff9466', '#f08555'], ['#93aaff', '#8399ec'], ['#74d09c', '#66bf8c'], ['#cba3f2', '#ba93e0']]
const FONT = '"Bricolage Grotesque", system-ui, sans-serif'

type Ctx = CanvasRenderingContext2D
type Of<K extends CardDetail['kind']> = Extract<CardDetail, { kind: K }>

/* ── paper ── */

const font = (size: number, weight = 800) => `${weight} ${size}px ${FONT}`

export function rounded(ctx: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}
export function shape(ctx: Ctx, points: number[][], fill: string) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.closePath()
  ctx.fillStyle = fill
  ctx.fill()
}
function dot(ctx: Ctx, x: number, y: number, r: number, fill: string) {
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fillStyle = fill
  ctx.fill()
}
/** a paper disc, folded down the middle; `shade` defaults to a darker half */
function disc(ctx: Ctx, x: number, y: number, r: number, lit: string, shade = 'rgb(40 20 10 / .16)') {
  dot(ctx, x, y, r, lit)
  ctx.beginPath()
  ctx.arc(x, y, r, -Math.PI / 2 + 0.25, Math.PI / 2 + 0.25)
  ctx.closePath()
  ctx.fillStyle = shade
  ctx.fill()
}
/** a square of paper with its corner folded into shade */
function tile(ctx: Ctx, x: number, y: number, s: number, lit: boolean) {
  const r = s * 0.2
  rounded(ctx, x, y, s, s, r, lit ? C.gold : C.paper)
  ctx.save()
  ctx.clip()
  shape(ctx, [[x + s, y], [x + s, y + s], [x, y + s]], lit ? C.goldFold : '#f3e9d3')
  ctx.restore()
}
function line(ctx: Ctx, points: number[][], width: number, colour: string) {
  ctx.beginPath()
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)))
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = colour
  ctx.stroke()
}

/* ── words ── */

interface Words { weight?: number; align?: CanvasTextAlign; /** shrink to this width, then cut short */ width?: number; min?: number }
export function text(ctx: Ctx, s: string, x: number, y: number, size: number, colour: string, { weight = 800, align = 'left', width, min = 18 }: Words = {}) {
  const set = () => {
    ctx.font = font(size, weight)
    // big letters sit closer together, as on the page
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(-size * (weight >= 700 ? 0.035 : 0.01)).toFixed(1)}px`
  }
  set()
  while (width && size > min && ctx.measureText(s).width > width) {
    size -= 1
    set()
  }
  if (width && ctx.measureText(s).width > width) {
    while (s.length > 1 && ctx.measureText(`${s}…`).width > width) s = s.slice(0, -1)
    s = `${s.trimEnd()}…`
  }
  ctx.fillStyle = colour
  ctx.textAlign = align
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(s, x, y)
  return ctx.measureText(s).width
}
/** some games hand their words over in capitals */
const sentence = (s: string) => (/[a-z]/.test(s) ? s : s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())

/* ── the picture ── */

/** `figures`: each player's character, in the players' order; `tall`: how high they stand, 0 to 1. */
export async function drawShareCard(input: CardInput, figures: SVGSVGElement[] = [], tall: (number | undefined)[] = []): Promise<Blob> {
  const [images] = await Promise.all([
    Promise.all(figures.map((f) => imageOf(f).catch(() => null))),
    Promise.all([500, 600, 700, 800].map((w) => document.fonts.load(font(40, w)))).catch(() => {}),
  ])
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!
  const slug = input.link.split('/').pop() ?? ''
  const draw = input.winner < 0

  ctx.fillStyle = ICONS[slug]?.bg ?? '#fff0c4'
  ctx.fillRect(0, 0, W, H)
  // the big sheet is folded across a corner
  shape(ctx, [[0, 0], [W, 0], [0, 900]], 'rgb(255 255 255 / .17)')

  // everybody on their blocks, the winner in front of the sun
  const FLOOR = 900
  const n = input.players.length
  const gap = n > 2 ? 10 : 22
  const bw = Math.min(400, (W - 96 - gap * (n - 1)) / n)
  const left = (W - bw * n - gap * (n - 1)) / 2
  const blockAt = (i: number) => ({ x: left + i * (bw + gap), top: FLOOR - (n > 2 ? 174 : 184) - (tall[i] ?? (draw ? 0.4 : input.winner === i ? 1 : 0)) * 62 })
  if (!draw) {
    const { x, top } = blockAt(input.winner)
    sun(ctx, x + bw / 2, top - 130)
  }
  input.players.forEach((p, i) => {
    const { x, top } = blockAt(i)
    const cx = x + bw / 2
    const [lit, shade] = BLOCK[p.seat]
    ctx.fillStyle = lit
    ctx.fillRect(x, top, bw, FLOOR + 60 - top)
    shape(ctx, [[cx + 16, top], [x + bw, top], [x + bw, FLOOR + 60], [cx - 16, FLOOR + 60]], shade)
    shape(ctx, [[x + bw * 0.06, top - 18], [x + bw * 0.94, top - 18], [x + bw, top], [x, top]], tint(lit, 0.5))
    const fw = n > 2 ? Math.min(290, bw * 1.18) : 336
    const img = images[i]
    // their feet are 338 down a sheet of 360
    if (img) ctx.drawImage(img, cx - fw / 2, top - 8 - (fw * 338) / 300, fw, (fw * 360) / 300)
    text(ctx, p.name, cx, top + 44, 33, C.ink, { weight: 700, align: 'center', width: bw - 28 })
    text(ctx, p.score, cx, top + 114, 74, C.ink, { align: 'center', width: bw - 28 })
    if (p.meta) text(ctx, p.meta, cx, top + 149, 25, C.ink, { weight: 600, align: 'center', width: bw - 24, min: 16 })
  })

  // who won, and how
  text(ctx, input.game, W / 2, 78, 34, C.ink, { weight: 700, align: 'center' })
  text(ctx, draw ? 'It’s a draw' : `${input.players[input.winner].name} wins`, W / 2, 190, 122, C.ink, { align: 'center', width: W - 110, min: 60 })
  const how = input.headline && !(draw && /draw/i.test(input.headline)) ? sentence(input.headline) : ''
  let y = 246
  for (const [s, size, weight] of [[how, 40, 700], [input.rivalry ?? '', 31, 600]] as const) {
    if (!s) continue
    text(ctx, s, W / 2, y, size, C.ink, { weight, align: 'center', width: W - 130 })
    y += 44
  }

  // what happened, on a sheet of its own
  const sheet = { x: 40, y: FLOOR - 6, w: W - 80, h: 300 }
  rounded(ctx, sheet.x, sheet.y, sheet.w, sheet.h, 46, C.sheet)
  drawDetail(ctx, input.detail, sheet, input.players)

  // where to play it
  logo(ctx, 38, 1216, 112)
  text(ctx, 'Think you can beat me?', 156, 1268, 42, C.ink, { width: 640 })
  text(ctx, input.link, 156, 1306, 28, C.ink, { weight: 600, width: 640 })
  text(ctx, new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }), W - 56, 1306, 26, C.ink, { weight: 600, align: 'right' })

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'))
}

function sun(ctx: Ctx, x: number, y: number) {
  const g = ctx.createRadialGradient(x, y, 60, x, y, 620)
  g.addColorStop(0, 'rgb(255 255 255 / .62)')
  g.addColorStop(1, 'rgb(255 255 255 / 0)')
  ctx.fillStyle = g
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 - 0.1
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.arc(x, y, 620, a, a + 0.17)
    ctx.closePath()
    ctx.fill()
  }
}

/** the site's logo (components/Logo) */
export function logo(ctx: Ctx, x: number, y: number, size: number) {
  const turn = (deg: number) => {
    ctx.translate(50, 50)
    ctx.rotate((deg * Math.PI) / 180)
    ctx.translate(-50, -50)
  }
  const fill = (d: string, colour: string) => {
    ctx.fillStyle = colour
    ctx.fill(new Path2D(d))
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size / 100, size / 100)
  turn(CARD_TILT)
  ctx.save()
  ctx.clip(new Path2D(CARD))
  for (const [d, colour] of CARD_FOLDS) fill(d, colour)
  ctx.restore()
  for (let half = 0; half < 2; half++) {
    fill(CARD_L, CARD_PAPER[0])
    fill(CARD_L_FOLD, CARD_PAPER[1])
    turn(180)
  }
  ctx.restore()
}

/** a colour mixed with white: 1 is all white */
function tint(hex: string, white: number) {
  return `rgb(${[1, 3, 5].map((k) => Math.round(parseInt(hex.slice(k, k + 2), 16) * (1 - white) + 255 * white)).join(' ')})`
}

/* ── each game's own board ── */

interface Sheet { x: number; y: number; w: number; h: number }
const PAD = 30

function drawDetail(ctx: Ctx, detail: CardDetail, s: Sheet, players: CardPlayer[]) {
  const d = 'stats' in detail ? { ...detail, stats: detail.stats.map((p) => p.map(sentence) as [string, string]) } : detail
  const x = s.x + PAD
  const y = s.y + PAD
  const side = s.h - PAD * 2
  if (d.kind === 'rounds') return drawRounds(ctx, d, s, players)
  if (d.kind === 'battleword') return drawBattleword(ctx, d, s, players)
  // the board on the left, however wide it came out, and the numbers beside it
  const wide = BOARDS[d.kind](ctx, d as never, x, y, side)
  const tx = x + wide + 52
  const width = s.x + s.w - PAD - tx
  if (d.kind === 'grid') {
    text(ctx, 'Best word', tx, y + 34, 27, C.mute, { weight: 600 })
    const w = text(ctx, d.word, tx, y + 98, 66, C.ink, { width: width - 150 })
    text(ctx, d.points, tx + w + 16, y + 98, 34, SEAT[0][1], { weight: 700 })
    d.stats.forEach(([label, value], i) => stat(ctx, label, value, tx + (i * width) / d.stats.length, y + 168, width / d.stats.length - 16))
    return
  }
  // side by side and big where there's room, else one under the other
  const n = d.stats.length
  if (width / n >= 190) {
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
    const wide = (words: string, size: number, weight?: number) => ((ctx.font = font(size, weight)), ctx.measureText(words).width)
    const widths = (size: number) => d.stats.map(([label, value]) => Math.max(wide(label, 30, 600), wide(value, size)))
    const total = (size: number) => widths(size).reduce((sum, w) => sum + w, 0)
    let size = 77
    while (size > 38 && total(size) + 48 * (n - 1) > width) size -= 2
    const gap = Math.min(110, (width - total(size)) / Math.max(1, n - 1))
    let at = tx
    widths(size).forEach((w, i) => {
      stat(ctx, ...d.stats[i], at, y + side / 2 - size * 0.42, w + 4, size)
      at += w + gap
    })
    return
  }
  const step = Math.min(108, side / d.stats.length)
  const top = y + (side - step * d.stats.length) / 2
  d.stats.forEach(([label, value], i) => stat(ctx, label, value, tx, top + i * step + (step - 80) / 2 + 24, width))
}
function stat(ctx: Ctx, label: string, value: string, x: number, y: number, width: number, size = 46) {
  text(ctx, label, x, y, size === 46 ? 27 : 30, C.mute, { weight: 600, width })
  text(ctx, value, x, y + (size === 46 ? 46 : size * 0.72 + 20), size, C.ink, { width })
}

/** A line for each round: what it was, who took it. More than five go in two columns. */
function drawRounds(ctx: Ctx, d: Of<'rounds'>, s: Sheet, players: CardPlayer[]) {
  const cols = d.rows.length > 5 ? 2 : 1
  const per = Math.ceil(d.rows.length / cols)
  const gap = 24
  const w = (s.w - PAD * 2 - gap * (cols - 1)) / cols
  const h = Math.min(62, (s.h - 40) / Math.max(1, per))
  const top = s.y + (s.h - h * per) / 2
  d.rows.forEach((r, i) => {
    const x = s.x + PAD + Math.floor(i / per) * (w + gap)
    const y = top + (i % per) * h
    const size = Math.min(35, h * 0.66)
    const mid = y + h / 2
    text(ctx, String(i + 1), x + 6, mid + size * 0.34, size * 0.8, C.mute, { weight: 600 })
    const full = r.seat === null ? 'Nobody' : (players.find((p) => p.seat === r.seat)?.name ?? '')
    // first names only: the whole one is on their block
    const who = full.split(' ')[0]
    const note = who && full !== r.note && full !== r.word ? `${who} · ${r.note}` : r.note
    ctx.font = font(size * 0.76, 600)
    const pill = Math.min(w * (cols > 1 ? 0.56 : 0.5), ctx.measureText(note).width + 36)
    const word = w - 48 - pill - 14
    text(ctx, r.word, x + 46, mid + size * 0.34, size, C.ink, { width: word, min: 15, weight: 700 })
    rounded(ctx, x + w - pill, y + h * 0.1, pill, h * 0.8, h * 0.4, r.seat === null ? C.tray : BLOCK[r.seat][0])
    text(ctx, note, x + w - pill / 2, mid + size * 0.27, size * 0.76, C.ink, { weight: 600, align: 'center', width: pill - 26, min: 14 })
  })
}

/** Each player's guesses as colours only, with the word they were after. */
function drawBattleword(ctx: Ctx, d: Of<'battleword'>, s: Sheet, players: CardPlayer[]) {
  const t = 29
  const gap = 6
  const col = (s.w - PAD * 2) / 2
  const top = s.y + 66
  const fill: Record<string, string> = { '2': C.good, '1': C.gold, '0': '#c5b697' }
  for (const k of [0, 1]) {
    const x = s.x + PAD + 6 + k * col
    dot(ctx, x + 11, s.y + 38, 11, SEAT[k][0])
    text(ctx, players[k].name, x + 32, s.y + 48, 30, C.ink, { weight: 700, width: col - 60 })
    for (let r = 0; r < 6; r++) for (let i = 0; i < 5; i++) rounded(ctx, x + i * (t + gap), top + r * (t + gap), t, t, 7, fill[d.grids[k][r]?.[i] ?? ''] ?? C.tray)
    text(ctx, 'The word', x + 205, top + 82, 26, C.mute, { weight: 600 })
    text(ctx, d.words[1 - k], x + 205, top + 128, 44, C.ink, { width: col - 230 })
  }
}

/** Each draws its board at (x, y), `s` high, and says how wide it came out. */
const BOARDS: { [K in Exclude<CardDetail['kind'], 'rounds' | 'battleword'>]: (ctx: Ctx, d: Of<K>, x: number, y: number, s: number) => number } = {
  grid(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 26, C.tray)
    const gap = 8
    const t = (s - 24 - gap * 3) / 4
    const at = (i: number) => [x + 12 + (i % 4) * (t + gap), y + 12 + Math.floor(i / 4) * (t + gap)]
    d.letters.forEach((_, i) => tile(ctx, at(i)[0], at(i)[1], t, d.path.includes(i)))
    // the path runs under the letters, so they all stay readable
    if (d.path.length > 1) line(ctx, d.path.map((i) => at(i).map((v) => v + t / 2)), 9, 'rgb(232 95 34 / .55)')
    d.letters.forEach((l, i) => text(ctx, l, at(i)[0] + t / 2, at(i)[1] + t * 0.71, t * 0.6, C.ink, { align: 'center' }))
    return s
  },
  ttt(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 26, C.tray)
    const gap = 10
    const t = (s - 28 - gap * 2) / 3
    const at = (i: number) => [x + 14 + (i % 3) * (t + gap), y + 14 + Math.floor(i / 3) * (t + gap)]
    for (let i = 0; i < 9; i++) {
      const [cx, cy] = at(i)
      const lit = !!d.line?.includes(i)
      tile(ctx, cx, cy, t, lit)
      const v = d.board[i]
      if (v === '.') continue
      ctx.globalAlpha = d.line && !lit ? 0.45 : 1
      const [a, b] = [t * 0.27, t * 0.73]
      if (v === '0') {
        line(ctx, [[cx + a, cy + a], [cx + b, cy + b]], 13, SEAT[0][0])
        line(ctx, [[cx + b, cy + a], [cx + a, cy + b]], 13, SEAT[0][1])
      } else {
        ctx.lineWidth = 12
        for (const [from, colour] of [[Math.PI / 2, SEAT[1][0]], [-Math.PI / 2, SEAT[1][1]]] as const) {
          ctx.beginPath()
          ctx.arc(cx + t / 2, cy + t / 2, t * 0.25, from, from + Math.PI)
          ctx.lineCap = 'butt'
          ctx.strokeStyle = colour
          ctx.stroke()
        }
      }
      ctx.globalAlpha = 1
    }
    return s
  },
  c4(ctx, d, x, y, s) {
    const cell = (s - 20) / 6
    const w = cell * 7 + 20
    rounded(ctx, x, y, w, s, 24, '#f6e6c6')
    ctx.save()
    ctx.clip()
    shape(ctx, [[x + w, y], [x + w, y + s], [x, y + s]], '#ecd8b0')
    ctx.restore()
    for (let i = 0; i < 42; i++) {
      const cx = x + 10 + ((i % 7) + 0.5) * cell
      const cy = y + 10 + (Math.floor(i / 7) + 0.5) * cell
      const v = d.board[i]
      const win = !!d.line?.includes(i)
      if (win) dot(ctx, cx, cy, cell * 0.5, C.gold)
      else dot(ctx, cx, cy, cell * 0.39, '#4a3024')
      if (v !== '.') disc(ctx, cx, cy, cell * (win ? 0.33 : 0.37), SEAT[Number(v)][0], SEAT[Number(v)][1])
    }
    return w
  },
  checkers(ctx, d, x, y, s) {
    chequers(ctx, x, y, s, '#f3dfb8', '#9a6440', d.last === undefined ? [] : [d.last], (i, cx, cy, cell) => {
      const v = d.board[i]
      if (v === '.') return
      const [lit, shade] = SEAT[Number(v) % 2]
      dot(ctx, cx, cy + 2.5, cell * 0.39, shade)
      disc(ctx, cx, cy - 1, cell * 0.39, lit, shade)
      if (v === '2' || v === '3') {
        const k = cell * 0.021
        shape(ctx, [[-10, 7], [-11, -6], [-5, 0], [0, -9], [5, 0], [11, -6], [10, 7]].map(([a, b]) => [cx + a * k, cy + b * k]), C.paper)
      }
    })
    return s
  },
  chess(ctx, d, x, y, s) {
    chequers(ctx, x, y, s, '#f3ead6', '#3f8f74', d.last ?? [], (i, cx, cy, cell) => {
      const v = d.board[i]
      if (v === '.') return
      const kind = v.toLowerCase() as Kind
      const white = v !== kind
      ctx.save()
      ctx.translate(cx - cell / 2, cy - cell / 2)
      ctx.scale(cell / 48, cell / 48)
      ctx.lineJoin = 'round'
      ctx.lineCap = 'round'
      const body = new Path2D(PIECE_ART[kind].body)
      // a thin edge, only so white still shows on the pale squares
      ctx.lineWidth = 2.4
      ctx.strokeStyle = white ? '#8a7350' : '#1c1512'
      ctx.stroke(body)
      ctx.fillStyle = white ? '#fffaf0' : '#3a3140'
      ctx.fill(body)
      ctx.save()
      ctx.clip(body)
      ctx.fillStyle = white ? '#e6d6b4' : '#251e2b'
      ctx.fillRect(25, 0, 24, 48)
      ctx.restore()
      ctx.lineWidth = 1.8
      ctx.strokeStyle = white ? '#a08a63' : '#8f8397'
      ctx.stroke(new Path2D(PIECE_ART[kind].detail))
      if (kind === 'n') dot(ctx, ...KNIGHT_EYE, white ? C.ink : '#ffd45c')
      ctx.restore()
    })
    return s
  },
  othello(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 22, '#2b7a56')
    const cell = (s - 16) / 8
    for (let i = 0; i < 64; i++) {
      const cx = x + 8 + (i % 8) * cell
      const cy = y + 8 + Math.floor(i / 8) * cell
      rounded(ctx, cx + 1.5, cy + 1.5, cell - 3, cell - 3, 5, i === d.last ? C.gold : '#45a077')
      const v = d.board[i]
      if (v !== '.') disc(ctx, cx + cell / 2, cy + cell / 2, cell * 0.38, SEAT[Number(v)][0], SEAT[Number(v)][1])
    }
    return s
  },
  oware(ctx, d, x, y, s) {
    const cell = 82
    const w = cell * 6 + 28
    const h = 206
    const top = y + (s - h) / 2
    rounded(ctx, x, top, w, h, 44, '#b87443')
    ctx.save()
    ctx.clip()
    shape(ctx, [[x, top + h / 2], [x + w, top + h / 2], [x + w, top + h], [x, top + h]], '#a56338')
    ctx.fillStyle = SEAT[1][0]
    ctx.fillRect(x, top, w, 9)
    ctx.fillStyle = SEAT[0][0]
    ctx.fillRect(x, top + h - 9, w, 9)
    ctx.restore()
    for (let i = 0; i < 12; i++) {
      const col = i < 6 ? i : 11 - i
      const cx = x + 14 + (col + 0.5) * cell
      const cy = top + (i < 6 ? 148 : 58)
      disc(ctx, cx, cy, 36, '#5e3319', '#6d3d20')
      const n = d.pits[i]
      if (n > 12) {
        text(ctx, String(n), cx, cy + 14, 40, C.paper, { align: 'center' })
        continue
      }
      // one in the middle, the rest in rings round it
      const ring = n > 7 ? 4 : 0
      for (let k = 0; k < n; k++) {
        const inner = k < (ring || 1)
        const of = inner ? ring || 1 : n - (ring || 1)
        const at = inner ? k : k - (ring || 1)
        const a = (at / of) * Math.PI * 2 + (inner ? 0.7 : 0)
        const r = inner ? (ring ? 9 : n === 1 ? 0 : 0) : n > 7 ? 24 : 17
        disc(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r, 8, '#e4e8da', '#b9c0ac')
      }
    }
    return w
  },
  ludo(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 22, C.tray)
    const o = 8
    const u = (s - o * 2) / 15
    const [bx, by] = [x + o, y + o]
    for (let r = 0; r < 15; r++)
      for (let c = 0; c < 15; c++) {
        if ((r >= 6 && r <= 8) === (c >= 6 && c <= 8)) continue
        rounded(ctx, bx + c * u + 0.8, by + r * u + 0.8, u - 1.6, u - 1.6, 3, C.paper)
      }
    for (const yd of d.yards) {
      rounded(ctx, bx + yd.x * u + 1, by + yd.y * u + 1, u * 6 - 2, u * 6 - 2, 14, yd.hex ?? '#cdbd9b')
      rounded(ctx, bx + (yd.x + 1) * u, by + (yd.y + 1) * u, u * 4, u * 4, 10, C.paper)
    }
    rounded(ctx, bx + 6 * u, by + 6 * u, u * 3, u * 3, 8, C.gold)
    for (const t of d.tokens) {
      const [tx, ty] = [bx + t.x * u, by + t.y * u]
      dot(ctx, tx, ty, u * 0.47, C.ink)
      disc(ctx, tx, ty, u * 0.39, t.hex)
      if (t.home) dot(ctx, tx, ty, u * 0.15, C.paper)
    }
    return s
  },
  dots(ctx, d, x, y, s) {
    const n = d.size
    rounded(ctx, x, y, s, s, 26, C.tray)
    const m = 24
    const u = (s - m * 2) / n
    const [ox, oy] = [x + m, y + m]
    for (let b = 0; b < n * n; b++) {
      const v = d.boxes[b]
      const cx = ox + (b % n) * u
      const cy = oy + Math.floor(b / n) * u
      ctx.fillStyle = v === '.' ? C.paper : BLOCK[Number(v)][0]
      ctx.fillRect(cx, cy, u, u)
      if (v === '.') continue
      shape(ctx, [[cx + u, cy], [cx + u, cy + u], [cx, cy + u]], BLOCK[Number(v)][1])
      text(ctx, d.initials[Number(v)], cx + u / 2, cy + u / 2 + u * 0.18, u * 0.5, C.ink, { align: 'center' })
    }
    const across = n * (n + 1)
    for (let i = 0; i < d.lines.length; i++) {
      if (d.lines[i] === '.') continue
      const flat = i < across
      const j = flat ? i : i - across
      const [r, c] = flat ? [Math.floor(j / n), j % n] : [Math.floor(j / (n + 1)), j % (n + 1)]
      const [x1, y1] = [ox + c * u, oy + r * u]
      line(ctx, [[x1, y1], flat ? [x1 + u, y1] : [x1, y1 + u]], Math.max(4, u * 0.13), SEAT[Number(d.lines[i])][1])
    }
    for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) dot(ctx, ox + c * u, oy + r * u, Math.max(4, u * 0.13), C.ink)
    return s
  },
  sudoku(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 22, '#cdbd9b')
    const [o, thin, thick] = [9, 2, 6]
    const cell = (s - o * 2 - thin * 6 - thick * 2) / 9
    const at = (k: number) => o + k * cell + (k - Math.floor(k / 3)) * thin + Math.floor(k / 3) * thick
    for (let i = 0; i < 81; i++) {
      const cx = x + at(i % 9)
      const cy = y + at(Math.floor(i / 9))
      const given = d.puzzle[i] !== '.'
      const who = d.owner[Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3)]
      rounded(ctx, cx, cy, cell, cell, 4, who >= 0 ? BLOCK[who][0] : given ? '#f0e4c9' : C.paper)
      if (d.grid[i] !== '.') text(ctx, d.grid[i], cx + cell / 2, cy + cell * 0.78, cell * 0.8, C.ink, { align: 'center', weight: 700 })
    }
    return s
  },
  crossword(ctx, d, x, y, s) {
    const cell = (s - 20) / Math.max(d.rows, d.cols)
    const w = cell * d.cols + 20
    const h = cell * d.rows + 20
    const top = y + (s - h) / 2
    rounded(ctx, x, top, w, h, 22, C.tray)
    for (let i = 0; i < d.rows * d.cols; i++) {
      const v = d.colours[i]
      if (v === '#') continue
      const cx = x + 10 + (i % d.cols) * cell + 1.5
      const cy = top + 10 + Math.floor(i / d.cols) * cell + 1.5
      const t = cell - 3
      rounded(ctx, cx, cy, t, t, t * 0.2, v === '.' ? C.paper : SEAT[Number(v)][0])
      ctx.save()
      ctx.clip()
      shape(ctx, [[cx + t, cy], [cx + t, cy + t], [cx, cy + t]], v === '.' ? '#f3e9d3' : SEAT[Number(v)][1])
      ctx.restore()
    }
    return w
  },
  quoridor(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 22, '#a06a42')
    const o = 10
    const n = d.n
    const gap = 6
    const cell = (s - o * 2 - gap * (n - 1)) / n
    const u = cell + gap
    const at = (k: number) => o + k * u
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n)
      rounded(ctx, x + at(i % n), y + at(r), cell, cell, 4, r === 0 ? BLOCK[0][0] : r === n - 1 ? BLOCK[1][0] : '#f3dfb8')
    }
    for (const code of d.walls) {
      const colour = SEAT[code >= 128 ? 1 : 0][0]
      const down = code % 128 >= 64
      const k = code % 64
      const [wx, wy] = [x + at(k % (n - 1)), y + at(Math.floor(k / (n - 1)))]
      if (down) rounded(ctx, wx + cell - 1, wy, gap + 2, cell * 2 + gap, 3, colour)
      else rounded(ctx, wx, wy + cell - 1, cell * 2 + gap, gap + 2, 3, colour)
    }
    d.pos.forEach((p, seat) => {
      const [cx, cy] = [x + at(p % n) + cell / 2, y + at(Math.floor(p / n)) + cell / 2]
      dot(ctx, cx, cy, cell * 0.5, C.ink)
      disc(ctx, cx, cy, cell * 0.42, SEAT[seat][0], SEAT[seat][1])
    })
    return s
  },
  battleship(ctx, d, x, y, s) {
    rounded(ctx, x, y, s, s, 22, '#2a86ae')
    const cell = (s - 16) / 10
    for (let i = 0; i < 100; i++) {
      const cx = x + 8 + (i % 10) * cell
      const cy = y + 8 + Math.floor(i / 10) * cell
      const v = d.board[i]
      const [mx, my] = [cx + cell / 2, cy + cell / 2]
      rounded(ctx, cx + 1.2, cy + 1.2, cell - 2.4, cell - 2.4, 4, v === 'x' ? SEAT[d.seat][0] : v === 's' ? '#dfe5e6' : (i + Math.floor(i / 10)) % 2 ? '#4fb0d3' : '#46a5c9')
      if (v === 'x') {
        const k = cell * 0.22
        line(ctx, [[mx - k, my - k], [mx + k, my + k]], 4, C.paper)
        line(ctx, [[mx + k, my - k], [mx - k, my + k]], 4, C.paper)
      } else if (v === 'o') dot(ctx, mx, my, cell * 0.17, C.paper)
    }
    return s
  },
}

/** an 8×8 board in two colours; `each` puts what's standing on a square at its middle */
function chequers(ctx: Ctx, x: number, y: number, s: number, light: string, dark: string, lit: number[], each: (i: number, cx: number, cy: number, cell: number) => void) {
  const o = 9
  const cell = (s - o * 2) / 8
  rounded(ctx, x, y, s, s, 20, '#7a4a2c')
  for (let i = 0; i < 64; i++) {
    ctx.fillStyle = lit.includes(i) ? C.gold : ((i >> 3) + i) % 2 ? dark : light
    ctx.fillRect(x + o + (i % 8) * cell, y + o + (i >> 3) * cell, cell + 0.5, cell + 0.5)
  }
  for (let i = 0; i < 64; i++) each(i, x + o + ((i % 8) + 0.5) * cell, y + o + ((i >> 3) + 0.5) * cell, cell)
}
