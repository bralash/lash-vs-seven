import { useEffect, useRef, useState } from 'react'
import { freshLive, play, type Live } from '../games/connect4/engine'
import { freshLive as dotsLive } from '../games/dots/engine'
import { margin } from '../games/dots/DotsMatch'
import { autoplay } from './DotsLab'
import { freshLive as othelloLive } from '../games/othello/engine'
import { margin as discMargin } from '../games/othello/OthelloMatch'
import { autoplay as othelloPlay } from './OthelloLab'
import { generate } from '../games/sudoku/engine'
import { count as ckCount, freshLive as ckLive, kings } from '../games/checkers/engine'
import { autoplay as ckPlay } from './CheckersLab'
import { makePuzzle, freshLive as cwLive, answer as cwAnswer, colours as cwColours } from '../games/crossword/engine'
import { PAPER_CREW } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { drawShareCard, type CardInput } from '../match/shareCard'

// Dev-only preview of result cards (route: /dev/share), with sample data for each game.

const players = (a: { score: string; meta: string }, b: { score: string; meta: string }): CardInput['players'] => [
  { name: 'Emmanuel', seat: 0, ...a },
  { name: 'Seven', seat: 1, ...b },
]

// a real decider played through the engine, so the card shows a position that can actually happen
function c4Sample(moves: number[]): CardInput {
  let live: Live = freshLive(1, 3, { s0: 1, s1: 1 })
  for (const col of moves) {
    const n = play(live, live.turn, col)
    if (!n) throw new Error(`illegal Connect Four move: column ${col}`)
    live = n
  }
  const s = [live.scores.s0, live.scores.s1]
  return {
    game: 'Connect Four', winner: live.result?.winner ?? -1, scoreLine: `${s[0]} — ${s[1]}`, link: 'lash-vs-seven.web.app/connect4',
    players: players({ score: String(s[0]), meta: 'Orange · games won' }, { score: String(s[1]), meta: 'Blue · games won' }),
    detail: { kind: 'c4', board: live.board, line: live.result?.line, stats: [['Series', 'Best of 3'], ['Games played', String(live.game)]] },
  }
}

// a full game played through the engine
function crosswordSample(): CardInput {
  const p = makePuzzle('ghana')
  let live = cwLive(p, 0)
  // claim all but three words, alternating every two
  p.words.slice(0, -3).forEach((x, w) => {
    const seat = (Math.floor(w / 2) % 2) as 0 | 1
    live = cwAnswer({ ...live, turn: seat }, p, seat, w, x.word) ?? live
  })
  const s = [0, 1].map((k) => [...live.owners].filter((v) => v === String(k)).length)
  return {
    game: 'Crossword', winner: s[0] === s[1] ? -1 : s[0] > s[1] ? 0 : 1, scoreLine: `${s[0]} — ${s[1]}`, link: 'lash-vs-seven.web.app/crossword',
    players: players({ score: String(s[0]), meta: 'Orange · words' }, { score: String(s[1]), meta: 'Blue · words' }),
    detail: { kind: 'crossword', rows: p.rows, cols: p.cols, colours: cwColours(p, live), stats: [['Theme', 'Ghana'], ['Unsolved', '3']] },
  }
}

function dotsSample(n: number): CardInput {
  const live = autoplay(dotsLive(n, 0), 0)
  const s = [0, 1].map((k) => live.boxes.split('').filter((v) => v === String(k)).length)
  return {
    game: 'Dots & Boxes', winner: live.result?.winner ?? -1, scoreLine: `${s[0]} — ${s[1]}`, link: 'lash-vs-seven.web.app/dots',
    players: players({ score: String(s[0]), meta: 'Orange · boxes' }, { score: String(s[1]), meta: 'Blue · boxes' }),
    detail: { kind: 'dots', size: n, lines: live.lines, boxes: live.boxes, initials: ['E', 'S'], stats: [['Board', `${n}×${n}`], ['Margin', margin(s[0], s[1])]] },
  }
}

// a full game played through the engine
function othelloSample(): CardInput {
  const live = othelloPlay(othelloLive(0), 0)
  const s = [0, 1].map((k) => live.board.split('').filter((v) => v === String(k)).length)
  return {
    game: 'Othello', winner: live.result?.winner ?? -1, scoreLine: `${s[0]} — ${s[1]}`, link: 'lash-vs-seven.web.app/othello',
    players: players({ score: String(s[0]), meta: 'Orange · discs' }, { score: String(s[1]), meta: 'Blue · discs' }),
    detail: { kind: 'othello', board: live.board, last: live.last, stats: [['Margin', discMargin(s[0], s[1])], ['Squares filled', `${64 - live.board.split('').filter((v) => v === '.').length} / 64`]] },
  }
}

// a real generated puzzle
function sudokuSample(): CardInput {
  const { puzzle, solution } = generate('medium')
  const owner = [1, 1, 0, 1, -1, 0, 0, 1, 1]
  const grid = [...puzzle].map((v, i) => (owner[Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3)] >= 0 ? solution[i] : v)).join('')
  return {
    game: 'Sudoku', winner: 1, scoreLine: '3 — 5', headline: '5 BOXES TO 3', link: 'lash-vs-seven.web.app/sudoku',
    players: players({ score: '3', meta: 'boxes' }, { score: '5', meta: 'boxes' }),
    detail: { kind: 'sudoku', puzzle, grid, owner, stats: [['Time', '4:12'], ['Puzzle', 'Medium']] },
  }
}

// a full random game played through the engine
function checkersSample(): CardInput {
  const live = ckPlay(ckLive(0), 999, 11)
  const s = [ckCount(live.board, 0), ckCount(live.board, 1)]
  const w = live.result?.winner ?? -1
  return {
    game: 'Checkers', winner: w, scoreLine: `${s[0]} — ${s[1]}`, headline: w === -1 ? 'A DRAW' : s[1 - w] === 0 ? 'TOOK EVERY PIECE' : 'LEFT THEM NO MOVES', link: 'lash-vs-seven.web.app/checkers',
    players: players({ score: String(s[0]), meta: 'Orange · pieces left' }, { score: String(s[1]), meta: 'Blue · pieces left' }),
    detail: { kind: 'checkers', board: live.board, last: live.last?.to, stats: [['Pieces left', `${s[0]} — ${s[1]}`], ['Kings', `${kings(live.board, 0)} — ${kings(live.board, 1)}`]] },
  }
}

const SAMPLES: Record<string, CardInput> = {
  wordhunt: {
    game: 'Word Hunt', winner: 0, scoreLine: '6,400 — 3,900', link: 'lash-vs-seven.web.app/wordhunt',
    players: players({ score: '6,400', meta: '14 words' }, { score: '3,900', meta: '9 words' }),
    detail: { kind: 'grid', letters: 'WEITLNANPEDOCDSR'.split(''), path: [4, 1, 6, 5, 9, 10], word: 'LEANED', points: '+1,400', stats: [['Words found', '14 — 9'], ['Only you found', '6']] },
  },
  anagram: {
    game: 'Anagram Race', winner: 1, scoreLine: '2 — 3', link: 'lash-vs-seven.web.app/anagram',
    players: players({ score: '2', meta: 'rounds won' }, { score: '3', meta: 'rounds won' }),
    detail: { kind: 'rounds', rows: [
      { word: 'BRUSH', seat: 1, note: '27.1s' }, { word: 'AZURE', seat: null, note: 'time up' }, { word: 'STRIKE', seat: 0, note: '46.6s' },
      { word: 'TEMPLE', seat: 1, note: '16.0s' }, { word: 'AILERON', seat: 1, note: '0.7s' },
    ] },
  },
  ttt: {
    game: 'Tic-Tac-Toe', winner: 0, scoreLine: '2 — 1', link: 'lash-vs-seven.web.app/tictactoe',
    players: players({ score: '2', meta: 'X · games' }, { score: '1', meta: 'O · games' }),
    detail: { kind: 'ttt', board: '01.10.110'.split('').map((c, i) => ([0, 4, 8].includes(i) ? '0' : c)).join(''), line: [0, 4, 8], stats: [['Series', 'Best of 3'], ['Decider', 'Game 3']] },
  },
  connect4: c4Sample([3, 3, 4, 2, 2, 4, 5, 6, 1, 5, 4, 3, 2, 5, 5, 6]),
  dots: dotsSample(5),
  crossword: crosswordSample(),
  othello: othelloSample(),
  sudoku: sudokuSample(),
  checkers: checkersSample(),
  chess: {
    game: 'Chess', winner: 0, scoreLine: '14 — 9', headline: 'CHECKMATE', rivalry: 'Emmanuel 7 — 5 Seven · all-time', link: 'lash-vs-seven.web.app/chess',
    players: players({ score: '14', meta: 'White · points taken' }, { score: '9', meta: 'Black · points taken' }),
    detail: { kind: 'chess', board: 'r.b.k..rppppqQpp..n..n....b.p...2B.P...........N..PPPP.PPPRNB.K..R'.replace('2', '').slice(0, 64), last: [31, 13], stats: [['Moves', '14'], ['Points taken', '14 — 9']] },
  },
  oware: {
    game: 'Oware', winner: 1, scoreLine: '19 — 25', rivalry: 'Emmanuel 7 — 5 Seven · all-time', link: 'lash-vs-seven.web.app/oware',
    players: players({ score: '19', meta: 'Orange · seeds' }, { score: '25', meta: 'Blue · seeds' }),
    detail: { kind: 'oware', pits: [0, 1, 2, 3, 4, 5, 6, 7, 8, 10, 12, 14], stats: [['Moves', '86'], ['Margin', '6 seeds']] },
  },
  ludo4: {
    game: 'Ludo', winner: 2, scoreLine: '', headline: 'ALL TOKENS HOME', link: 'lash-vs-seven.web.app/ludo',
    players: [{ name: 'Emmanuel', seat: 0, score: '1/4', meta: 'home' }, { name: 'Kwabena-Junior K', seat: 1, score: '2/4', meta: 'home' }, { name: 'Ama', seat: 2, score: '4/4', meta: 'home' }, { name: 'Seven', seat: 3, score: '0/4', meta: 'home' }],
    detail: { kind: 'ludo', yards: [{ x: 0, y: 0, hex: '#e23b3b' }, { x: 9, y: 0, hex: '#1f9d55' }, { x: 9, y: 9, hex: '#ffd23f' }, { x: 0, y: 9, hex: '#2d5bff' }], tokens: [{ x: 2, y: 2, hex: '#e23b3b', home: false }, { x: 6.5, y: 7.5, hex: '#e23b3b', home: true }, { x: 7.5, y: 8.5, hex: '#ffd23f', home: true }, { x: 8.5, y: 2.5, hex: '#1f9d55', home: false }, { x: 4, y: 11, hex: '#2d5bff', home: false }], stats: [['Colours', '1 each'], ['Captures', '3 · 1 · 6 · 0']] },
  },
  quoridor: {
    game: 'Quoridor', winner: 0, scoreLine: '0 — 4', headline: '4 STEPS AHEAD', link: 'lash-vs-seven.web.app/quoridor',
    players: players({ score: '0', meta: 'steps to go' }, { score: '4', meta: 'steps to go' }),
    detail: { kind: 'quoridor', n: 7, pos: [3, 30], walls: [7, 9, 64 + 20, 128 + 27, 128 + 64 + 16], stats: [['Steps', '14 · 12'], ['Walls placed', '3 · 2'], ['Short by', '4']] },
  },
  battleship: {
    game: 'Battleship', winner: 1, scoreLine: '3 — 5', headline: 'IN 41 SHOTS', link: 'lash-vs-seven.web.app/battleship',
    players: players({ score: '3', meta: 'ships sunk' }, { score: '5', meta: 'ships sunk' }),
    detail: { kind: 'battleship', board: '..o..xxxxx.o......o...xxx..o.....o....x..o......x..ss....ox....o.....x....o..xxx....o...o..xx..o....', seat: 1, stats: [['Shots', '40 · 41'], ['Hit rate', '32% · 41%'], ['Fleet left', '2 ships']] },
  },
  battleword: {
    game: 'Battleword', winner: 0, scoreLine: '3 — 5', headline: 'CRACKED IT IN 3', link: 'lash-vs-seven.web.app/battleword',
    players: players({ score: '3', meta: 'guesses' }, { score: '5', meta: 'guesses' }),
    detail: { kind: 'battleword', grids: [['01000', '02120', '22222'], ['00000', '01001', '00210', '02220', '22220']], words: ['MANGO', 'WHALE'] },
  },
  spar: {
    game: 'Spar', winner: 0, scoreLine: '10 — 7', rivalry: 'Emmanuel 7 — 5 Seven · all-time', link: 'lash-vs-seven.web.app/spar',
    players: players({ score: '10', meta: 'points' }, { score: '7', meta: 'points' }),
    detail: { kind: 'rounds', rows: [0, 1, 1, 0, null, 0, 1, 0].map((seat, i) => ({ word: ['6♠ 7♥', 'K♦', '10♣', '7♠'][i % 4], seat: seat as 0 | 1 | null, note: i % 3 ? '+1 last card' : '+3 dry six' })) },
  },
  uno3: {
    game: 'Uno', winner: 1, scoreLine: '', link: 'lash-vs-seven.web.app/uno',
    players: [{ name: 'Emmanuel', seat: 0, score: '4', meta: 'cards' }, { name: 'Yaa', seat: 2, score: '0', meta: 'cards' }, { name: 'Seven', seat: 3, score: '11', meta: 'cards' }],
    detail: { kind: 'rounds', rows: [{ word: 'Out', seat: 2, note: 'Yaa' }, { word: '4 left', seat: 0, note: 'Emmanuel' }, { word: '11 left', seat: 3, note: 'Seven' }] },
  },
  golf: {
    game: 'Mini Golf', winner: 1, scoreLine: '14 — 12', link: 'lash-vs-seven.web.app/golf',
    players: [{ name: 'Nana Akua Serwaa-Bonsu', seat: 0, score: '14', meta: 'strokes' }, { name: 'Oluwaseun Adebayo', seat: 1, score: '12', meta: 'strokes' }],
    detail: { kind: 'rounds', rows: [1, 0, null, 1, 1, 0].map((seat, i) => ({ word: `Hole ${i + 1} · par ${2 + (i % 3)}`, seat: seat as 0 | 1 | null, note: '3–2' })) },
  },
  draw: {
    game: 'Tic-Tac-Toe', winner: -1, scoreLine: '2 — 2', link: 'lash-vs-seven.web.app/tictactoe',
    players: players({ score: '2', meta: 'X · games' }, { score: '2', meta: 'O · games' }),
    detail: { kind: 'ttt', board: '010011100', stats: [['Series', 'Best of 5'], ['Last game', 'Draw']] },
  },
}

export default function ShareLab() {
  const [urls, setUrls] = useState<Record<string, string>>({})
  const cast = useRef<HTMLDivElement>(null)
  useEffect(() => {
    Object.entries(SAMPLES).forEach(([k, c]) => drawShareCard(c, [...cast.current!.querySelectorAll<SVGSVGElement>(`[data-cast="${k}"] svg`)]).then((b) => setUrls((u) => ({ ...u, [k]: URL.createObjectURL(b) }))))
  }, [])
  return (
    <main style={{ display: 'flex', flexWrap: 'wrap', gap: 16, padding: 16, background: '#555', minHeight: '100dvh' }}>
      <div ref={cast} className="share-cast" aria-hidden="true">
        {Object.entries(SAMPLES).map(([k, c], n) => (
          <div key={k} data-cast={k}>
            {c.players.map((_, i) => <PaperFigure key={i} who={PAPER_CREW[(n * 2 + i) % PAPER_CREW.length]} mood={c.winner < 0 ? 'draw' : c.winner === i ? 'win' : 'lose'} plain still />)}
          </div>
        ))}
      </div>
      {Object.keys(SAMPLES).map((k) => (
        <figure key={k} style={{ margin: 0, width: 'min(420px, 100%)' }}>
          {urls[k] && <img src={urls[k]} alt={k} data-k={k} style={{ width: '100%', display: 'block', border: '2px solid #000' }} />}
          <figcaption style={{ color: '#fff', fontFamily: 'monospace' }}>{k}</figcaption>
        </figure>
      ))}
    </main>
  )
}
