// Draws the shareable result card (1080×1350, portrait — fits WhatsApp status / Instagram)
// on a canvas in the player's browser. No server involved.

import type { Kind } from '../games/chess/engine'
import { KNIGHT_EYE, PIECE_ART } from '../games/chess/pieces'
import { MARK_7, MARK_L } from '../components/Logo'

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
  /** Sudoku: the solved grid, clues in ink and the rest in the winner's colour, plus stats */
  | { kind: 'sudoku'; puzzle: string; solution: string; seat: Seat01; stats: [string, string][] }
  /** Othello: the final board, with the last square played marked, plus stats */
  | { kind: 'othello'; board: string; last?: number; stats: [string, string][] }
  /** Oware: the final pits (seat 1's row across the top, right to left), plus stats */
  | { kind: 'oware'; pits: number[]; stats: [string, string][] }
  /** Dots & Boxes: the final board with every box in its owner's colour, plus stats */
  /** Ludo: the final board — yards in their colours (null = not in play), every token where it ended */
  | { kind: 'ludo'; yards: { x: number; y: number; hex: string | null }[]; tokens: { x: number; y: number; hex: string; home: boolean }[]; stats: [string, string][] }
  | { kind: 'dots'; size: number; lines: string; boxes: string; initials: [string, string]; stats: [string, string][] }
  /** Crossword: the finished grid, each square in the colour of whoever claimed it first ('.' unsolved, '#' blank) */
  | { kind: 'crossword'; rows: number; cols: number; colours: string; stats: [string, string][] }
  /** Battleship: the loser's sea as the winner left it — hits in the winner's colour, misses, unhit ships, plus stats */
  | { kind: 'battleship'; board: string; seat: Seat01; stats: [string, string][] }
  /** Quoridor: the final 9×9 board — both pawns, every wall in its owner's colour (codes as in the game's engine), plus stats */
  | { kind: 'quoridor'; pos: [number, number]; walls: number[]; stats: [string, string][] }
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
  /** the line under the winner's name, when "WINS 2 — 1" doesn't fit the game (e.g. "SOLVED IN 6:42") */
  headline?: string
  detail: CardDetail
  /** the all-time head-to-head, in seat order, e.g. "LASH 7 — 5 SEVEN · ALL-TIME" — replaces the "MATCH RESULT" label */
  rivalry?: string
  /** shown in the footer, e.g. "lash-vs-seven.web.app/wordhunt" */
  link: string
}

const W = 1080
const H = 1350
const M = 72 // outer margin

const C = {
  paper: '#f3ead8',
  paper2: '#e8dcc2',
  slot: '#fbf7ee',
  ink: '#121016',
  soft: '#3b3742',
  dim: '#6f6a7a',
  hit: '#ffd23f',
  hitDeep: '#f5b800',
  good: '#1f9d55',
  lash: '#ff5a1f',
  seven: '#2d5bff',
  p3: '#1f9d55',
  p4: '#9b3fd6',
  board: '#17151c',
  tileEdge: '#cbbd9f',
}
const SEAT = [C.lash, C.seven, C.p3, C.p4]
const DISPLAY = '"Bowlby One", "Arial Black", Impact, sans-serif'
const MONO = '"DM Mono", ui-monospace, Menlo, monospace'

type Ctx = CanvasRenderingContext2D

/* ── primitives ────────────────────────────────────────────────────────── */

/** A flat box with the site's hard offset shadow and ink border. */
function block(ctx: Ctx, x: number, y: number, w: number, h: number, fill: string, shadow = 10, border = 5) {
  if (shadow) {
    ctx.fillStyle = C.ink
    ctx.fillRect(x + shadow, y + shadow, w, h)
  }
  ctx.fillStyle = fill
  ctx.fillRect(x, y, w, h)
  if (border) {
    ctx.lineWidth = border
    ctx.strokeStyle = C.ink
    ctx.strokeRect(x + border / 2, y + border / 2, w - border, h - border)
  }
}

function font(size: number, family = DISPLAY, weight = 400) {
  return `${weight} ${size}px ${family}`
}

/** Largest font size (≤ max) at which `text` fits in `width`. */
function fit(ctx: Ctx, text: string, width: number, max: number, family = DISPLAY, weight = 400) {
  let size = max
  ctx.font = font(size, family, weight)
  while (size > 12 && ctx.measureText(text).width > width) {
    size -= 2
    ctx.font = font(size, family, weight)
  }
  return size
}

/** The L and 7 of the logo, inside a tile of side `size` at (x, y) — same geometry as the site's mark. */
function logoLetters(ctx: Ctx, x: number, y: number, size: number) {
  const s = size / 54
  ctx.save()
  ctx.translate(x - 2 * s, y - 2 * s)
  ctx.scale(s, s)
  const L = new Path2D(MARK_L)
  const seven = new Path2D(MARK_7)
  ctx.save()
  ctx.translate(2.5, 2.5)
  ctx.fillStyle = C.ink
  ctx.fill(L)
  ctx.fill(seven)
  ctx.restore()
  ctx.lineWidth = 2.5
  ctx.strokeStyle = C.ink
  ctx.lineJoin = 'miter'
  for (const [p, fill] of [[L, C.lash], [seven, C.seven]] as const) {
    ctx.fillStyle = fill
    ctx.fill(p)
    ctx.stroke(p)
  }
  ctx.restore()
}

function text(ctx: Ctx, s: string, x: number, y: number, size: number, color: string, opts: { family?: string; weight?: number; align?: CanvasTextAlign; spacing?: number } = {}) {
  ctx.font = font(size, opts.family ?? DISPLAY, opts.weight ?? 400)
  ctx.fillStyle = color
  ctx.textAlign = opts.align ?? 'left'
  ctx.textBaseline = 'alphabetic'
  ;(ctx as Ctx & { letterSpacing?: string }).letterSpacing = `${opts.spacing ?? 0}px`
  ctx.fillText(s, x, y)
  ;(ctx as Ctx & { letterSpacing?: string }).letterSpacing = '0px'
}

function ellipsize(ctx: Ctx, s: string, width: number) {
  if (ctx.measureText(s).width <= width) return s
  let t = s
  while (t.length > 1 && ctx.measureText(`${t}…`).width > width) t = t.slice(0, -1)
  return `${t}…`
}

/** A letter tile like the game boards: paper face, darker bottom edge, lit top edge. */
function tile(ctx: Ctx, x: number, y: number, size: number, lit: boolean) {
  const edge = Math.max(4, size * 0.08)
  ctx.fillStyle = lit ? C.hit : C.slot
  ctx.fillRect(x, y, size, size)
  ctx.fillStyle = lit ? C.hitDeep : C.tileEdge
  ctx.fillRect(x, y + size - edge, size, edge)
}
function tileLetter(ctx: Ctx, x: number, y: number, size: number, letter: string) {
  text(ctx, letter, x + size / 2, y + size * 0.7, size * 0.52, C.ink, { align: 'center' })
}

function avatar(ctx: Ctx, cx: number, cy: number, r: number, name: string, seat: SeatN) {
  ctx.fillStyle = C.ink
  ctx.beginPath()
  ctx.arc(cx + 5, cy + 5, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.fillStyle = SEAT[seat]
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.lineWidth = 5
  ctx.strokeStyle = C.ink
  ctx.stroke()
  const initials = name
    .trim()
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
  text(ctx, initials || '?', cx, cy + r * 0.36, r * 0.95, C.paper, { align: 'center' })
}

function stamp(ctx: Ctx, label: string, x: number, y: number, size: number, bg: string, fg: string, angle: number) {
  ctx.save()
  ctx.font = font(size)
  const w = ctx.measureText(label).width + size * 0.9
  const h = size * 1.45
  ctx.translate(x, y)
  ctx.rotate(angle)
  block(ctx, -w / 2, -h / 2, w, h, bg, 0, 4)
  text(ctx, label, 0, h * 0.2, size, fg, { align: 'center' })
  ctx.restore()
}

/* ── card ──────────────────────────────────────────────────────────────── */

export async function drawShareCard(input: CardInput): Promise<Blob> {
  // the card uses the site's webfonts — make sure they're ready before drawing
  await Promise.all([
    document.fonts.load(font(100)),
    document.fonts.load(font(30, MONO, 500)),
    document.fonts.load(font(30, MONO, 400)),
  ]).catch(() => {})

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')!

  // paper + dot grain
  ctx.fillStyle = C.paper
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = 'rgba(18,16,22,0.09)'
  for (let y = 9; y < H; y += 22) for (let x = 9; x < W; x += 22) ctx.fillRect(x, y, 3, 3)

  // header: logo + game stamp
  block(ctx, M, M, 72, 72, C.hit, 7, 4)
  logoLetters(ctx, M, M, 72)
  text(ctx, 'LASH VS', M + 96, M + 32, 30, C.ink)
  text(ctx, 'SEVEN', M + 96, M + 66, 30, C.ink)
  stamp(ctx, input.game.toUpperCase(), W - M - 150, M + 38, 34, C.ink, C.paper, -0.04)

  // headline: the winner's name on a yellow sticker, then the score
  const draw = input.winner < 0
  const winnerName = draw ? 'DRAW' : input.players[input.winner].name.toUpperCase()
  const label = input.rivalry ?? (draw ? 'NOBODY BLINKED' : 'MATCH RESULT')
  const labelSize = fit(ctx, label, W - 2 * M - label.length * 5, 26, MONO, 500)
  text(ctx, label, W / 2, 262, labelSize, C.soft, { family: MONO, weight: 500, align: 'center', spacing: 5 })
  const headSize = fit(ctx, winnerName, W - 2 * M - 80, 150)
  ctx.font = font(headSize)
  const nameW = Math.min(ctx.measureText(winnerName).width, W - 2 * M - 80)
  ctx.save()
  ctx.translate(W / 2, 372)
  ctx.rotate(-0.025)
  block(ctx, -nameW / 2 - 34, -headSize * 0.62, nameW + 68, headSize * 1.14, draw ? C.slot : C.hit, 12, 6)
  text(ctx, winnerName, 0, headSize * 0.33, headSize, C.ink, { align: 'center' })
  ctx.restore()
  text(ctx, input.headline ?? (draw ? input.scoreLine : `WINS ${input.scoreLine}`), W / 2, 548, 64, C.ink, { align: 'center' })

  // player cards: two side by side, or three or four as a 2×2 grid of shorter cards
  const cardY = 610
  const cardW = (W - 2 * M - 48) / 2
  const many = input.players.length > 2
  const cardH = many ? 96 : 210
  input.players.forEach((p, i) => {
    const x = M + (i % 2) * (cardW + 48)
    const y = cardY + Math.floor(i / 2) * (cardH + 18)
    const won = input.winner === i
    block(ctx, x, y, cardW, cardH, won ? '#fff6d6' : C.slot, many ? 7 : 10, 5)
    ctx.fillStyle = SEAT[p.seat]
    if (many) {
      ctx.fillRect(x + 5, y + 5, 12, cardH - 10)
      avatar(ctx, x + 62, y + cardH / 2, 28, p.name, p.seat)
      ctx.font = font(26)
      text(ctx, ellipsize(ctx, p.name.toUpperCase(), cardW - 220), x + 104, y + 58, 26, C.ink)
      text(ctx, p.score, x + cardW - 26, y + 66, 52, C.ink, { align: 'right' })
      if (won) stamp(ctx, 'WINNER', x + cardW - 120, y + 4, 18, C.ink, C.hit, 0.06)
      return
    }
    ctx.fillRect(x + 5, y + 5, cardW - 10, 16)
    avatar(ctx, x + 70, y + 112, 44, p.name, p.seat)
    ctx.font = font(34)
    text(ctx, ellipsize(ctx, p.name.toUpperCase(), cardW - 150), x + 132, y + 88, 34, C.ink)
    text(ctx, p.score, x + 132, y + 160, 64, C.ink)
    text(ctx, p.meta.toUpperCase(), x + 132, y + 192, 20, C.dim, { family: MONO, weight: 500, spacing: 2 })
    if (won) stamp(ctx, 'WINNER', x + cardW - 70, y + 4, 22, C.ink, C.hit, 0.06)
  })

  // game highlight panel
  const px = M
  const py = 880
  const pw = W - 2 * M
  const ph = 300
  block(ctx, px, py, pw, ph, C.board, 12, 0)
  drawDetail(ctx, input.detail, px, py, pw, ph, input.players)

  // footer
  text(ctx, 'THINK YOU CAN BEAT ME?', M, 1262, 40, C.ink)
  text(ctx, input.link, M, 1302, 26, C.soft, { family: MONO, weight: 500 })
  const date = new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })
  text(ctx, date.toUpperCase(), W - M, 1302, 22, C.dim, { family: MONO, weight: 500, align: 'right', spacing: 2 })

  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png'))
}

function drawDetail(ctx: Ctx, d: CardDetail, x: number, y: number, w: number, h: number, players: CardPlayer[]) {
  const pad = 34
  if (d.kind === 'grid') {
    const size = 54
    const gap = 9
    const gx = x + pad
    const gy = y + (h - (size * 4 + gap * 3)) / 2
    const at = (i: number) => [gx + (i % 4) * (size + gap), gy + Math.floor(i / 4) * (size + gap)]
    d.letters.forEach((_, i) => tile(ctx, at(i)[0], at(i)[1], size, d.path.includes(i)))
    // the word's path runs between the tile faces and the letters, so every letter stays readable
    if (d.path.length > 1) {
      ctx.strokeStyle = C.lash
      ctx.lineWidth = 8
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.globalAlpha = 0.8
      ctx.beginPath()
      d.path.forEach((i, k) => {
        const cx = gx + (i % 4) * (size + gap) + size / 2
        const cy = gy + Math.floor(i / 4) * (size + gap) + size / 2
        if (k === 0) ctx.moveTo(cx, cy)
        else ctx.lineTo(cx, cy)
      })
      ctx.stroke()
      ctx.globalAlpha = 1
    }
    d.letters.forEach((l, i) => tileLetter(ctx, at(i)[0], at(i)[1], size, l))
    const rx = gx + size * 4 + gap * 3 + 56
    text(ctx, 'BEST WORD', rx, y + 74, 22, C.paper2, { family: MONO, weight: 500, spacing: 4 })
    const ws = fit(ctx, d.word, x + w - pad - rx - 150, 70)
    text(ctx, d.word, rx, y + 74 + ws + 6, ws, C.hit)
    ctx.font = font(ws)
    const wordW = ctx.measureText(d.word).width
    text(ctx, d.points, rx + wordW + 20, y + 74 + ws, 30, C.paper, { family: MONO, weight: 500 })
    statRow(ctx, d.stats, rx, y + h - 96, 250)
    return
  }
  if (d.kind === 'rounds') {
    const rowH = (h - pad * 2) / Math.max(5, d.rows.length)
    d.rows.forEach((r, i) => {
      const ry = y + pad + i * rowH
      text(ctx, String(i + 1), x + pad, ry + rowH * 0.7, 26, C.dim, { family: MONO, weight: 500 })
      text(ctx, r.word, x + pad + 54, ry + rowH * 0.72, 34, C.paper, { spacing: 2 })
      const who = r.seat === null ? 'NOBODY' : players[r.seat].name.toUpperCase()
      ctx.font = font(22, MONO, 500)
      const label = ellipsize(ctx, `${who} · ${r.note}`, 330)
      const lw = ctx.measureText(label).width + 28
      const bx = x + w - pad - lw
      ctx.fillStyle = r.seat === null ? '#2f2b38' : SEAT[r.seat]
      ctx.fillRect(bx, ry + rowH * 0.18, lw, rowH * 0.64)
      text(ctx, label, bx + 14, ry + rowH * 0.6, 22, r.seat === null ? C.dim : C.paper, { family: MONO, weight: 500 })
    })
    return
  }
  if (d.kind === 'checkers') {
    drawCheckers(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'chess') {
    drawChess(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'sudoku') {
    drawSudoku(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'oware') {
    drawOware(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'othello') {
    drawOthello(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'dots') {
    drawDots(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'ludo') {
    drawLudo(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'battleship') {
    drawBattleship(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'quoridor') {
    drawQuoridor(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'battleword') {
    drawBattleword(ctx, d, players, x, y, w, h, pad)
    return
  }
  if (d.kind === 'crossword') {
    drawCrossword(ctx, d, x, y, h, pad)
    return
  }
  if (d.kind === 'c4') {
    drawC4(ctx, d, x, y, h, pad)
    return
  }
  // ttt
  const size = 70
  const gap = 10
  const gx = x + pad + 8
  const gy = y + (h - (size * 3 + gap * 2)) / 2
  for (let i = 0; i < 9; i++) {
    const cx = gx + (i % 3) * (size + gap)
    const cy = gy + Math.floor(i / 3) * (size + gap)
    const lit = !!d.line?.includes(i)
    tile(ctx, cx, cy, size, lit)
    const v = d.board[i]
    if (v === '.') continue
    ctx.lineWidth = 10
    ctx.lineCap = 'round'
    ctx.strokeStyle = SEAT[Number(v)]
    ctx.globalAlpha = d.line && !lit ? 0.35 : 1
    ctx.beginPath()
    if (v === '0') {
      ctx.moveTo(cx + 18, cy + 18)
      ctx.lineTo(cx + size - 18, cy + size - 18)
      ctx.moveTo(cx + size - 18, cy + 18)
      ctx.lineTo(cx + 18, cy + size - 18)
    } else {
      ctx.arc(cx + size / 2, cy + size / 2, size * 0.27, 0, Math.PI * 2)
    }
    ctx.stroke()
    ctx.globalAlpha = 1
  }
  if (d.line) {
    const centre = (i: number) => [gx + (i % 3) * (size + gap) + size / 2, gy + Math.floor(i / 3) * (size + gap) + size / 2]
    const [x1, y1] = centre(d.line[0])
    const [x2, y2] = centre(d.line[2])
    const len = Math.hypot(x2 - x1, y2 - y1)
    const ux = (x2 - x1) / len
    const uy = (y2 - y1) / len
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 11
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(x1 - ux * 24, y1 - uy * 24)
    ctx.lineTo(x2 + ux * 24, y2 + uy * 24)
    ctx.stroke()
  }
  statLines(ctx, d.stats, gx + size * 3 + gap * 2 + 64, y + 86)
}

/** The part of a circle not covered by the same circle shifted by dy: a crescent, for shading. */
function crescent(ctx: Ctx, cx: number, cy: number, r: number, dy: number, colour: string) {
  ctx.save()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.clip()
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.arc(cx, cy + dy, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill('evenodd')
  ctx.restore()
}

/** A game disc like the in-game ones: flat colour, a highlight on top, a shade underneath (rim drawn by the caller). */
function disc(ctx: Ctx, cx: number, cy: number, r: number, colour: string) {
  ctx.beginPath()
  ctx.arc(cx, cy, r, 0, Math.PI * 2)
  ctx.fillStyle = colour
  ctx.fill()
  crescent(ctx, cx, cy, r, 3, 'rgba(255, 255, 255, .35)')
  crescent(ctx, cx, cy, r, -4, 'rgba(18, 16, 22, .2)')
}

/** Connect Four, drawn like the in-game board. */
function drawC4(ctx: Ctx, d: Extract<CardDetail, { kind: 'c4' }>, x: number, y: number, h: number, pad: number) {
  // framed board, recessed paper holes, rimmed discs, yellow-rimmed winners
  const cell = 38
  const gap = 6
  const inset = 12
  const bw = cell * 7 + gap * 6 + inset * 2
  const bh = cell * 6 + gap * 5 + inset * 2
  const bx = x + pad
  const by = y + (h - bh) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, bw, bh)
  ctx.strokeStyle = '#2b2833'
  ctx.lineWidth = 3
  ctx.strokeRect(bx + 1.5, by + 1.5, bw - 3, bh - 3)

  const centre = (i: number) => [
    bx + inset + (i % 7) * (cell + gap) + cell / 2,
    by + inset + Math.floor(i / 7) * (cell + gap) + cell / 2,
  ]
  const r = cell / 2
  const dr = cell * 0.44
  for (let i = 0; i < 42; i++) {
    const [cx, cy] = centre(i)
    const v = d.board[i]
    const win = !!d.line?.includes(i)
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = win ? C.hit : C.paper2
    ctx.fill()
    if (!win) crescent(ctx, cx, cy, r, 3, 'rgba(18, 16, 22, .28)')
    if (v === '.') continue
    disc(ctx, cx, cy, dr, SEAT[Number(v)])
    ctx.beginPath()
    if (win) {
      ctx.arc(cx, cy, dr - 1, 0, Math.PI * 2)
      ctx.strokeStyle = C.hit
      ctx.lineWidth = 4
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(cx, cy, dr + 2, 0, Math.PI * 2)
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 2
    } else {
      ctx.arc(cx, cy, dr - 1, 0, Math.PI * 2)
      ctx.strokeStyle = C.ink
      ctx.lineWidth = 2.5
    }
    ctx.stroke()
  }
  if (d.line) {
    const [x1, y1] = centre(d.line[0])
    const [x2, y2] = centre(d.line[d.line.length - 1])
    const len = Math.hypot(x2 - x1, y2 - y1)
    const ux = (x2 - x1) / len
    const uy = (y2 - y1) / len
    // same as in the game: a paper line with an ink edge, so it reads over the coloured discs
    ctx.lineCap = 'round'
    for (const [colour, width] of [[C.ink, 11], [C.slot, 5]] as const) {
      ctx.strokeStyle = colour
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x1 - ux * 13, y1 - uy * 13)
      ctx.lineTo(x2 + ux * 13, y2 + uy * 13)
      ctx.stroke()
    }
  }
  statLines(ctx, d.stats, bx + bw + 56, y + 86)
}

/** Dots & Boxes: the final board drawn like the in-game one — coloured lines, tinted boxes with initials. */
function drawDots(ctx: Ctx, d: Extract<CardDetail, { kind: 'dots' }>, x: number, y: number, h: number, pad: number) {
  const n = d.size
  const frame = 12
  const s = h - 2 * 21 // board side, frame included
  const bx = x + pad
  const by = y + (h - s) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, s, s)
  ctx.strokeStyle = '#2b2833'
  ctx.lineWidth = 3
  ctx.strokeRect(bx + 1.5, by + 1.5, s - 3, s - 3)
  const px = bx + frame
  const py = by + frame
  const ps = s - 2 * frame
  ctx.fillStyle = C.paper
  ctx.fillRect(px, py, ps, ps)

  // same proportions as the in-game SVG: 100 units a box, 26 of margin
  const k = ps / (n * 100 + 52)
  const u = 100 * k
  const ox = px + 26 * k
  const oy = py + 26 * k
  const h0 = n * (n + 1)

  // boxes: a light tint of the owner's colour with their initial, like the in-game board
  for (let b = 0; b < n * n; b++) {
    const v = d.boxes[b]
    if (v === '.') continue
    const seat = Number(v)
    const cx = ox + (b % n) * u
    const cy = oy + Math.floor(b / n) * u
    ctx.fillStyle = tint(SEAT[seat], seat === 0 ? 0.24 : 0.22)
    ctx.fillRect(cx, cy, u, u)
    const size = Math.round(44 * k)
    text(ctx, d.initials[seat], cx + u / 2, cy + u / 2 + size * 0.36, size, SEAT[seat], { align: 'center' })
  }

  // every line in the colour of whoever drew it
  ctx.lineWidth = 11 * k
  ctx.lineCap = 'butt'
  for (let i = 0; i < d.lines.length; i++) {
    if (d.lines[i] === '.') continue
    const horizontal = i < h0
    const j = horizontal ? i : i - h0
    const r = horizontal ? Math.floor(j / n) : Math.floor(j / (n + 1))
    const c = horizontal ? j % n : j % (n + 1)
    const x1 = ox + c * u
    const y1 = oy + r * u
    ctx.strokeStyle = SEAT[Number(d.lines[i])]
    ctx.beginPath()
    ctx.moveTo(x1, y1)
    ctx.lineTo(horizontal ? x1 + u : x1, horizontal ? y1 : y1 + u)
    ctx.stroke()
  }

  const dot = 22 * k
  ctx.fillStyle = C.ink
  for (let r = 0; r <= n; r++) for (let c = 0; c <= n; c++) ctx.fillRect(ox + c * u - dot / 2, oy + r * u - dot / 2, dot, dot)

  statLines(ctx, d.stats, bx + s + 56, y + 86)
}

/** A seat colour mixed into the paper colour, as CSS color-mix(in srgb, colour amount, paper) does. */
function tint(hex: string, amount: number) {
  const rgb = (h: string) => [1, 3, 5].map((k) => parseInt(h.slice(k, k + 2), 16))
  const a = rgb(hex)
  const p = rgb(C.paper)
  return `rgb(${a.map((v, k) => Math.round(v * amount + p[k] * (1 - amount))).join(', ')})`
}

/** Othello: the final 8×8 board drawn like the in-game one, the last square played in yellow. */
function drawOthello(ctx: Ctx, d: Extract<CardDetail, { kind: 'othello' }>, x: number, y: number, h: number, pad: number) {
  const cell = 30
  const gap = 3
  const inset = 10
  const side = cell * 8 + gap * 7 + inset * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  ctx.strokeStyle = '#2b2833'
  ctx.lineWidth = 3
  ctx.strokeRect(bx + 1.5, by + 1.5, side - 3, side - 3)
  for (let i = 0; i < 64; i++) {
    const cx = bx + inset + (i % 8) * (cell + gap)
    const cy = by + inset + Math.floor(i / 8) * (cell + gap)
    const last = i === d.last
    ctx.fillStyle = last ? C.hit : C.paper
    ctx.fillRect(cx, cy, cell, cell)
    ctx.fillStyle = last ? C.hitDeep : C.tileEdge
    ctx.fillRect(cx, cy + cell - 2, cell, 2)
    const v = d.board[i]
    if (v === '.') continue
    const r = cell * 0.42
    disc(ctx, cx + cell / 2, cy + cell / 2, r, SEAT[Number(v)])
    ctx.beginPath()
    ctx.arc(cx + cell / 2, cy + cell / 2, r - 1, 0, Math.PI * 2)
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 2
    ctx.stroke()
  }
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Oware: two rows of six pits as they ended — seeds drawn loose, the count in the corner. */
function drawOware(ctx: Ctx, d: Extract<CardDetail, { kind: 'oware' }>, x: number, y: number, h: number, pad: number) {
  const cell = 62
  const gap = 8
  const inset = 14
  const bar = 6
  const w = cell * 6 + gap * 5 + inset * 2
  const hh = cell * 2 + gap + inset * 2 + bar * 2
  const bx = x + pad
  const by = y + (h - hh) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, w, hh)
  const rows: [number, number[]][] = [
    [1, [11, 10, 9, 8, 7, 6]],
    [0, [0, 1, 2, 3, 4, 5]],
  ]
  rows.forEach(([seat, pits], r) => {
    const ry = by + inset + r * (cell + gap + bar * 2)
    // the owner's colour along the outside edge of their row
    ctx.fillStyle = SEAT[seat]
    ctx.fillRect(bx + inset, r === 0 ? ry - bar - 2 : ry + cell + 2, w - inset * 2, bar)
    pits.forEach((i, k) => {
      const cx = bx + inset + k * (cell + gap)
      ctx.fillStyle = C.paper
      ctx.fillRect(cx, ry, cell, cell)
      ctx.fillStyle = C.tileEdge
      ctx.fillRect(cx, ry + cell - 3, cell, 3)
      const n = d.pits[i]
      if (n > 12) {
        text(ctx, String(n), cx + cell / 2, ry + cell / 2 + 12, 32, C.ink, { align: 'center' })
        return
      }
      // seeds on a little grid so they don't overlap
      const per = n > 6 ? 4 : 3
      const sr = n > 6 ? 5 : 6.5
      const step = (cell - 16) / per
      for (let j = 0; j < n; j++) {
        const sx = cx + 8 + step * (j % per) + step / 2
        const sy = ry + 8 + step * Math.floor(j / per) + step / 2
        disc(ctx, sx, sy, sr, C.ink)
      }
      if (n) text(ctx, String(n), cx + cell - 5, ry + cell - 7, 14, C.dim, { family: MONO, weight: 500, align: 'right' })
    })
  })
  statLines(ctx, d.stats, bx + w + 56, y + 86)
}

/** Ludo: the board at the end, every token where it finished. */
function drawLudo(ctx: Ctx, d: Extract<CardDetail, { kind: 'ludo' }>, x: number, y: number, h: number, pad: number) {
  const side = Math.min(h - pad * 2, 330)
  const u = side / 15
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx - 6, by - 6, side + 12, side + 12)
  // the cross of track squares
  for (let r = 0; r < 15; r++)
    for (let c = 0; c < 15; c++) {
      if ((r >= 6 && r <= 8) === (c >= 6 && c <= 8)) continue
      ctx.fillStyle = C.paper
      ctx.fillRect(bx + c * u + 1, by + r * u + 1, u - 2, u - 2)
    }
  for (const yd of d.yards) {
    ctx.fillStyle = yd.hex ?? '#3a3644'
    ctx.fillRect(bx + yd.x * u, by + yd.y * u, u * 6, u * 6)
    ctx.fillStyle = '#211e28'
    ctx.fillRect(bx + (yd.x + 1) * u, by + (yd.y + 1) * u, u * 4, u * 4)
  }
  ctx.fillStyle = C.ink
  ctx.fillRect(bx + 6 * u, by + 6 * u, u * 3, u * 3)
  for (const t of d.tokens) {
    const tx = bx + t.x * u
    const ty = by + t.y * u
    disc(ctx, tx + 2, ty + 3, u * 0.36, C.ink)
    disc(ctx, tx, ty, u * 0.36, t.hex)
    if (t.home) disc(ctx, tx, ty, u * 0.14, C.ink)
  }
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Sudoku: the solved grid — clues in ink, the squares the winner filled in their colour. */
function drawSudoku(ctx: Ctx, d: Extract<CardDetail, { kind: 'sudoku' }>, x: number, y: number, h: number, pad: number) {
  const cell = 27
  const thin = 2
  const thick = 5
  const frame = 8
  const side = cell * 9 + thin * 6 + thick * 2 + frame * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  // position of column/row k, with thicker gaps between the 3×3 boxes
  const at = (k: number) => frame + k * cell + (k - Math.floor(k / 3)) * thin + Math.floor(k / 3) * thick
  for (let i = 0; i < 81; i++) {
    const cx = bx + at(i % 9)
    const cy = by + at(Math.floor(i / 9))
    const given = d.puzzle[i] !== '.'
    ctx.fillStyle = given ? C.paper2 : C.paper
    ctx.fillRect(cx, cy, cell, cell)
    text(ctx, d.solution[i], cx + cell / 2, cy + cell / 2 + 7, 20, given ? C.ink : SEAT[d.seat], { align: 'center' })
  }
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Checkers: the final board drawn like the in-game one — crowned pieces wear a crown. */
function drawCheckers(ctx: Ctx, d: Extract<CardDetail, { kind: 'checkers' }>, x: number, y: number, h: number, pad: number) {
  const cell = 31
  const frame = 9
  const side = cell * 8 + frame * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  for (let i = 0; i < 64; i++) {
    const r = Math.floor(i / 8)
    const c = i % 8
    const cx = bx + frame + c * cell
    const cy = by + frame + r * cell
    const dark = (r + c) % 2 === 1
    ctx.fillStyle = i === d.last ? C.hit : dark ? '#3a3542' : C.paper
    ctx.fillRect(cx, cy, cell, cell)
    const v = d.board[i]
    if (v === '.') continue
    const seat = Number(v) % 2
    const king = v === '2' || v === '3'
    const rad = cell * 0.4
    disc(ctx, cx + cell / 2, cy + cell / 2, rad, SEAT[seat])
    ctx.beginPath()
    ctx.arc(cx + cell / 2, cy + cell / 2, rad - 1, 0, Math.PI * 2)
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 2
    ctx.stroke()
    if (king) {
      // the same crown as the board: five points, drawn in paper
      const s = rad * 1.1
      const ox = cx + cell / 2 - s / 2
      const oy = cy + cell / 2 - s / 2
      const pts = [[3, 18], [5, 7], [9.5, 12], [12, 5], [14.5, 12], [19, 7], [21, 18]]
      ctx.beginPath()
      pts.forEach(([px, py], k) => (k ? ctx.lineTo : ctx.moveTo).call(ctx, ox + (px / 24) * s, oy + (py / 24) * s))
      ctx.closePath()
      ctx.fillStyle = C.slot
      ctx.fill()
    }
  }
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Chess: the final board with the in-game pieces, the last move marked. */
function drawChess(ctx: Ctx, d: Extract<CardDetail, { kind: 'chess' }>, x: number, y: number, h: number, pad: number) {
  const cell = 31
  const frame = 9
  const side = cell * 8 + frame * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  for (let i = 0; i < 64; i++) {
    const cx = bx + frame + (i % 8) * cell
    const cy = by + frame + (i >> 3) * cell
    ctx.fillStyle = d.last?.includes(i) ? C.hit : ((i >> 3) + i) % 2 === 1 ? '#3b8284' : '#e7ebe4'
    ctx.fillRect(cx, cy, cell, cell)
    const v = d.board[i]
    if (v === '.') continue
    const kind = v.toLowerCase() as Kind
    ctx.save()
    ctx.translate(cx, cy)
    ctx.scale(cell / 48, cell / 48)
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.strokeStyle = C.ink
    const white = v !== kind
    ctx.fillStyle = white ? '#f6f0e4' : '#26242c'
    ctx.lineWidth = 2.8
    const body = new Path2D(PIECE_ART[kind].body)
    ctx.fill(body)
    ctx.stroke(body)
    ctx.lineWidth = 2.2
    if (!white) ctx.strokeStyle = '#cfc8bc'
    ctx.stroke(new Path2D(PIECE_ART[kind].detail))
    if (kind === 'n') disc(ctx, ...KNIGHT_EYE, white ? C.ink : '#cfc8bc')
    ctx.restore()
  }
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Quoridor: the board as it ended — goal rows tinted, walls in their owner's colour, both pawns. */
function drawQuoridor(ctx: Ctx, d: Extract<CardDetail, { kind: 'quoridor' }>, x: number, y: number, h: number, pad: number) {
  const cell = 24
  const gap = 6
  const frame = 9
  const unit = cell + gap
  const side = cell * 9 + gap * 8 + frame * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  for (let i = 0; i < 81; i++) {
    const r = Math.floor(i / 9)
    ctx.fillStyle = r === 0 ? '#7a4a3a' : r === 8 ? '#3d4a86' : '#3a3542'
    ctx.fillRect(bx + frame + (i % 9) * unit, by + frame + r * unit, cell, cell)
  }
  for (const code of d.walls) {
    const seat = code >= 128 ? 1 : 0
    const down = code % 128 >= 64
    const at = code % 64
    const wx = bx + frame + (at % 8) * unit
    const wy = by + frame + Math.floor(at / 8) * unit
    ctx.fillStyle = SEAT[seat]
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 1.5
    if (down) {
      ctx.fillRect(wx + cell, wy, gap, cell * 2 + gap)
      ctx.strokeRect(wx + cell, wy, gap, cell * 2 + gap)
    } else {
      ctx.fillRect(wx, wy + cell, cell * 2 + gap, gap)
      ctx.strokeRect(wx, wy + cell, cell * 2 + gap, gap)
    }
  }
  d.pos.forEach((p, seat) => {
    const cx = bx + frame + (p % 9) * unit + cell / 2
    const cy = by + frame + Math.floor(p / 9) * unit + cell / 2
    disc(ctx, cx, cy, cell * 0.38, SEAT[seat])
    ctx.beginPath()
    ctx.arc(cx, cy, cell * 0.38, 0, Math.PI * 2)
    ctx.strokeStyle = C.ink
    ctx.lineWidth = 2
    ctx.stroke()
  })
  statLines(ctx, d.stats, bx + side + 56, y + 86)
}

/** Battleword: both players' boards as colours only, side by side, each headed by who guessed and the word they were after. */
function drawBattleword(ctx: Ctx, d: Extract<CardDetail, { kind: 'battleword' }>, players: CardPlayer[], x: number, y: number, w: number, h: number, pad: number) {
  const tile = 32
  const gap = 6
  const gridW = tile * 5 + gap * 4
  const colW = (w - pad * 2) / 2
  const top = y + (h - (tile * 6 + gap * 5)) / 2 + 18
  const fill = { '2': C.good, '1': C.hit, '0': '#3a3542' } as Record<string, string>
  ;[0, 1].forEach((s) => {
    const gx = x + pad + s * colW
    const p = players[s]
    text(ctx, ellipsize(ctx, p.name.toUpperCase(), colW - 24), gx, top - 18, 22, SEAT[s], { family: MONO, weight: 500, spacing: 3 })
    text(ctx, d.words[1 - s], gx + gridW + 30, top + 40, 34, C.paper)
    text(ctx, 'THEIR WORD', gx + gridW + 30, top + 4, 16, C.paper2, { family: MONO, weight: 500, spacing: 3 })
    for (let r = 0; r < 6; r++)
      for (let i = 0; i < 5; i++) {
        const v = d.grids[s][r]?.[i]
        ctx.fillStyle = v ? fill[v] : '#25222c'
        ctx.fillRect(gx + i * (tile + gap), top + r * (tile + gap), tile, tile)
      }
  })
}

/** Label/value pairs stacked vertically on the dark panel. */
function statLines(ctx: Ctx, stats: [string, string][], x: number, y: number) {
  stats.forEach(([label, value], i) => {
    const sy = y + i * 92
    text(ctx, label.toUpperCase(), x, sy, 20, C.paper2, { family: MONO, weight: 500, spacing: 4 })
    text(ctx, value.toUpperCase(), x, sy + 46, 40, C.paper)
  })
}

/** Label/value pairs side by side, for panels with less height to spare. */
function statRow(ctx: Ctx, stats: [string, string][], x: number, y: number, colW: number) {
  stats.forEach(([label, value], i) => {
    const sx = x + i * colW
    text(ctx, label.toUpperCase(), sx, y, 20, C.paper2, { family: MONO, weight: 500, spacing: 3 })
    text(ctx, value.toUpperCase(), sx, y + 46, 40, C.paper)
  })
}

/** Battleship: a 10×10 sea — hits as crosses in the winner's colour, misses as dots, ships never hit in grey. */
function drawBattleship(ctx: Ctx, d: Extract<CardDetail, { kind: 'battleship' }>, x: number, y: number, h: number, pad: number) {
  const cell = 22
  const gap = 3
  const inset = 10
  const side = cell * 10 + gap * 9 + inset * 2
  const bx = x + pad
  const by = y + (h - side) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, side, side)
  for (let i = 0; i < 100; i++) {
    const cx = bx + inset + (i % 10) * (cell + gap)
    const cy = by + inset + Math.floor(i / 10) * (cell + gap)
    const v = d.board[i]
    ctx.fillStyle = v === 's' ? C.dim : '#2f2b38'
    ctx.fillRect(cx, cy, cell, cell)
    const mx = cx + cell / 2
    const my = cy + cell / 2
    if (v === 'x') {
      ctx.fillStyle = SEAT[d.seat]
      ctx.fillRect(cx, cy, cell, cell)
      ctx.strokeStyle = C.paper
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(mx - 6, my - 6)
      ctx.lineTo(mx + 6, my + 6)
      ctx.moveTo(mx + 6, my - 6)
      ctx.lineTo(mx - 6, my + 6)
      ctx.stroke()
    } else if (v === 'o') {
      ctx.fillStyle = C.paper
      ctx.beginPath()
      ctx.arc(mx, my, 3.5, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  // three stats: a little tighter than statLines so they fit the panel
  d.stats.forEach(([label, value], i) => {
    const sy = y + 62 + i * 80
    text(ctx, label.toUpperCase(), bx + side + 56, sy, 20, C.paper2, { family: MONO, weight: 500, spacing: 4 })
    text(ctx, value.toUpperCase(), bx + side + 56, sy + 42, 36, C.paper)
  })
}

/** Crossword: the finished grid — claimed squares in their claimer's colour, unsolved ones in paper, no letters. */
function drawCrossword(ctx: Ctx, d: Extract<CardDetail, { kind: 'crossword' }>, x: number, y: number, h: number, pad: number) {
  const inset = 10
  const cell = Math.floor((h - 2 * 21 - 2 * inset) / Math.max(d.rows, d.cols))
  const bw = cell * d.cols + 2 * inset
  const bh = cell * d.rows + 2 * inset
  const bx = x + pad
  const by = y + (h - bh) / 2
  ctx.fillStyle = '#211e28'
  ctx.fillRect(bx, by, bw, bh)
  for (let i = 0; i < d.rows * d.cols; i++) {
    const v = d.colours[i]
    if (v === '#') continue
    const cx = bx + inset + (i % d.cols) * cell
    const cy = by + inset + Math.floor(i / d.cols) * cell
    ctx.fillStyle = v === '.' ? C.paper2 : SEAT[Number(v)]
    ctx.fillRect(cx + 1.5, cy + 1.5, cell - 3, cell - 3)
  }
  statLines(ctx, d.stats, bx + bw + 56, y + 86)
}
