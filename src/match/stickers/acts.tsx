import type { ReactNode } from 'react'
import { P, Weave } from '../../components/crew/paper/folds'
import type { Look } from '../../components/crew/paper/faces'
import type { Cue } from '../../lib/sound'
import { A, At, Ball, Burst, Dust, FALL, Heart, Paw, Praying, Steam, ThumbUp, Twinkle, type Pair } from './bits'

/*
 * What each sticker does: the six everyone has, and the ones from the shop. The sender's own character
 * comes up out of their score card and acts it out: the faces they pull, what they do with their
 * head, a paper prop, and its sound. Props are drawn as they end up, so a still of one (the tray, the shop) is the same picture without its moves.
 */

export interface On {
  /** the middle of their eyes, and how wide apart those are; the head is 110 square */
  x: number
  y: number
  w: number
}
export interface Act {
  /** the faces, and when (ms) */
  moods: [number, Look][]
  sounds: [number, Cue][]
  /** what the head does: which move, after, for, and how many times */
  head?: [move: 'nod' | 'hop' | 'shake' | 'tremble' | 'yawn' | 'lean' | 'droop' | 'jump' | 'run', d: number, t: number, n?: number]
  /** something heavy lands (s) */
  thud?: number
  /** worn, held up or falling on the head itself */
  on?: (at: On, hand: Pair) => ReactNode
  /** beside the head, drawn round its own middle: 34 each way */
  side?: (hand: Pair) => ReactNode
  /** has writing on it, so it isn't turned round for a sender on the right */
  text?: boolean
}

const INK = '#1c1512', CREAM = '#fffaf0', RED = '#e2371f', RED2 = '#ad2413', GOLD = '#ffd257', GOLD2 = '#d99a1f', GREEN = '#47c26d', GREEN2 = '#2a9b4e', WOOD = '#e08a3a', WOOD2 = '#a8551b', SKY = '#8fd3f2', SKY2 = '#5fb2dc'

export const ACTS: Record<string, Act> = {
  /* ── Everyone's six ── */
  fire: {
    moods: [[0, 'smug'], [420, 'win']], sounds: [[60, 'whoosh'], [420, 'blast'], [760, 'find']], head: ['hop', 0.4, 0.3, 4],
    on: () => <>{[[26, 20, 0.62, -16], [84, 20, 0.62, 16], [55, 9, 0.8, 0]].map(([x, y, s, r], i) => <At key={i} x={x} y={y - 12} s={s} r={r}><Flame d={0.2 + i * 0.1} /></At>)}</>,
    side: () => <At y={6} s={1.05}><Flame d={0.1} /></At>,
  },
  lol: {
    moods: [[0, 'giggle'], [900, 'sleep'], [1300, 'giggle']], sounds: [[120, 'bead5'], [280, 'bead3'], [440, 'bead5'], [600, 'bead3'], [900, 'end']], head: ['hop', 0.1, 0.2, 4],
    side: () => (
      <A k="rise" d={0.75} t={0.5} x={-70} y={34}><A k="nudge" d={1.2} t={0.8} n="infinite" y={-7}>
        <P d="M-26 30V-10L-19-24L-6-31H8L20-24L26-10V30L17 22L9 31L0 23L-9 31L-17 22Z" c={CREAM} /><P d="M8-31L20-24L26-10V30L17 22L9 31L2 24Z" c="#d9d6e6" />
        <path d="M-15-9l6-5 6 5M5-9l6-5 6 5" fill="none" stroke={INK} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
        <P d="M-11-1H13L9 11L1 15L-7 11Z" c={INK} /><P d="M-5 9L1 6L7 9L1 15Z" c="#f0567f" />
        <path d="M-17-35L-9-41H10L18-35L10-30H-9Z" fill="none" stroke={GOLD} strokeWidth="5" strokeLinejoin="round" />
      </A></A>
    ),
  },
  wow: {
    moods: [[0, 'idle'], [260, 'shock']], sounds: [[240, 'slap'], [420, 'ooh']], head: ['tremble', 0.3, 0.1, 9],
    on: ({ x, y, w }, h) => <>{[-1, 1].map((s) => <At key={s} x={x + s * Math.min(37, w * 0.5 + 16)} y={y + 27} sx={s as 1 | -1} r={s * -16} s={0.95}><A k="come" t={0.26} x={-40} y={50} e={FALL}><Paw c={h} close thumb="in" /></A></At>)}</>,
    side: () => <>{[[-24, -24, -40], [2, -34, 0], [26, -20, 40]].map(([x, y, r], i) => <At key={i} x={x - 12} y={y + 24} r={r + 20}><A k="pop" d={0.28 + i * 0.07} t={0.3} o="50% 100%"><P d="M-6-22H6L3 12H-3Z" c="#ffc531" /><P d="M0-22H6L3 12H0Z" c="#e09f1e" /></A></At>)}</>,
  },
  grr: {
    moods: [[0, 'salty'], [380, 'angry']], sounds: [[60, 'tick'], [380, 'slam'], [600, 'spill'], [820, 'seed'], [940, 'seed']], head: ['jump', 0.34, 0.4], thud: 0.4,
    side: () => (
      <>
        <At x={4} y={8}><A k="come" d={0.34} t={0.3} x={-10} y={22} r={-32} o="100% 100%">
          <At r={34}><P d="M-32-8H32V4H-32Z" c="#a8551b" /><P d="M-32-36H32V-8H-32Z" c="#fff0d6" /><P d="M-24-36h8v14h-8ZM-8-36h8v14h-8ZM8-36h8v14h-8ZM24-36h8v14h-8ZM-32-22h8v14h-8ZM-16-22h8v14h-8ZM0-22h8v14h-8ZM16-22h8v14h-8Z" c="#47a86a" /><P d="M-28 4H-20V26H-28ZM20 4H28V26H20Z" c="#e08a3a" /></At>
        </A></At>
        {[[-28, -24, RED, 0.36], [-8, -40, '#4a7dff', 0.42], [18, -38, RED, 0.48], [36, -20, '#4a7dff', 0.44]].map(([x, y, c, d], i) => <At key={i} x={x as number} y={y as number}><A k="come" d={d as number} t={0.35} x={-(x as number) * 0.6} y={46} r={300} e="ease-out"><P d="M-8-3L-4-8H4L8-3V3L4 8H-4L-8 3Z" c={c as string} /><P d="M0-8H4L8-3V3L4 8H0Z" c={c === RED ? RED2 : '#2d55c9'} /></A></At>)}
      </>
    ),
  },
  gg: {
    moods: [[0, 'hello'], [460, 'gg']], sounds: [[120, 'whoosh'], [460, 'glove'], [540, 'find']], head: ['nod', 0.46, 0.4, 2], thud: 0.46,
    side: (h) => (
      <>
        <At x={-19} y={2}><A k="come" d={0.1} t={0.36} x={-44} e={FALL}><At r={90}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At></A></At>
        <At x={19} y={2}><A k="come" d={0.1} t={0.36} x={60} e={FALL}><At r={-90}><Paw c={FRIEND} up={[0, 0, 0, 0]} thumb="in" /></At></A></At>
        <At y={-14}>{[-34, 0, 34].map((r, i) => <g key={r} transform={`rotate(${r})`}><A k="pop" d={0.46 + i * 0.04} t={0.25} o="50% 100%"><P d="M-4-28H4L2-13H-2Z" c="#ffc531" /></A></g>)}</At>
        <Burst d={0.46} r={36} n={10} />
      </>
    ),
  },
  hurry: {
    moods: [[0, 'wait'], [1000, 'sleep']], sounds: [[200, 'tick'], [500, 'tick'], [800, 'tick'], [1100, 'tick'], [1400, 'end']], head: ['droop', 0.9, 1.3],
    on: ({ x, y }) => (
      <At x={x} y={y + 14}><A k="grow" d={0.15} t={1.3} o="50% 0%" e="cubic-bezier(.3,.6,.4,1)">
        <P d="M-30-2L-12 6L0 2L12 6L30-2L26 20L16 34L8 31L0 48L-8 32L-17 36L-26 20Z" c={CREAM} /><P d="M0 2L12 6L30-2L26 20L16 34L8 31L0 48Z" c="#d9d2c6" />
        <path d="M-14 14L-10 32M13 13L10 31M0 14V40" stroke="#b9b0a2" strokeWidth="2.500" strokeLinecap="round" />
        <P d="M0-2L-12-7L-26-1L-14 6L0 4Z" c="#fff" /><P d="M0-2L12-7L26-1L14 6L0 4Z" c="#e9e3d8" />
      </A></At>
    ),
    side: () => (
      <At y={10}><A k="come" d={0.1} t={2} x={34} e="linear">
        <P d="M-38 20L-32 10H20L38 20L34 25H-38Z" c="#ffb27a" /><P d="M4 10H20L38 20L34 25H4Z" c="#e58a4c" /><P d="M-38 20L-36-6L-28-9L-22-2L-20 14Z" c="#ffb27a" />
        <path d="M-34-8L-39-20M-28-9L-25-21" stroke="#e58a4c" strokeWidth="4" strokeLinecap="round" /><circle cx="-39" cy="-21" r="4" fill={INK} /><circle cx="-25" cy="-22" r="4" fill={INK} />
        <P d="M-16 8L-14-14L0-26H12L26-14L28 6L18 14H-8Z" c="#7a5cd6" /><P d="M12-26L26-14L28 6L18 14H6Z" c="#5a3fb0" /><path d="M20 4L16-10L4-14L-5-5L-1 6L9 5L10-3L4-4" fill="none" stroke="#c9b8ff" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </A></At>
    ),
  },

  /* ── Ghana ── */
  chale: {
    moods: [[0, 'hello'], [900, 'win']], sounds: [[120, 'thwip'], [420, 'bead2'], [600, 'bead4'], [780, 'bead2']], head: ['nod', 0.35, 0.36, 3],
    side: (h) => <A k="rise" t={0.35} y={40}><A k="wag" d={0.35} t={0.36} n={3} r={22} o="50% 80%"><At s={1.1} y={2}><Paw c={h} up={[0, 0, 0, 1]} thumb="out" /></At></A></A>,
  },
  herh: {
    moods: [[0, 'shock'], [300, 'angry']], sounds: [[300, 'slap'], [620, 'slap'], [940, 'slam']], head: ['lean', 0.25, 0.32, 3],
    side: (h) => <A k="come" t={0.25} x={-40}><A k="nudge" d={0.25} t={0.32} n={3} x={16}><At r={90} s={1.1} x={-4}><Paw c={h} up={[1, 0, 0, 0]} thumb="in" /></At></A></A>,
  },
  ei: {
    moods: [[0, 'idle'], [260, 'shock']], sounds: [[260, 'thwip'], [420, 'ping'], [560, 'ping']], head: ['jump', 0.26, 0.5],
    on: ({ x, y, w }) => (
      <>
        {[-1, 1].map((s) => (
          <At key={s} x={x + s * Math.max(w, 40) * 0.33} y={y}>
            <A k="pop" d={0.26} t={0.5} e="cubic-bezier(.2,2.4,.4,1)" o={s < 0 ? '100% 100%' : '0% 100%'}>
              <path d={`M0 0l${s * 7}-3l${s * -5}-5l${s * 11}-3l${s * -4}-6`} fill="none" stroke="#8c8496" strokeWidth="4" strokeLinejoin="round" />
              <At x={s * 11} y={-24}><P d="M-6-13H6L13-5V6L6 13H-6L-13 6V-5Z" c={CREAM} /><P d="M3-13H6L13-5V6L6 13H1Z" c="#ddd4c6" /><circle r="5" cx={s * 2} fill={INK} /></At>
            </A>
          </At>
        ))}
      </>
    ),
    side: () => <>{[-13, 13].map((x, i) => <At key={x} x={x} r={x / 2}><A k="drop" d={0.4 + i * 0.14} t={0.25} y={-90} e={FALL}><P d="M-8-30H8L5 10H-5Z" c={RED} /><P d="M1-30H8L5 10H1Z" c={RED2} /><P d="M-6 16H6V28H-6Z" c={RED} /><P d="M1 16H6V28H1Z" c={RED2} /></A></At>)}</>,
  },
  ayekoo: {
    moods: [[0, 'win']], sounds: [[300, 'slap'], [560, 'slap'], [820, 'slap'], [1080, 'slap'], [1340, 'slap']], head: ['hop', 0.2, 0.26, 5],
    side: (h) => (
      <A k="rise" t={0.3} y={40}>
        <A k="nudge" d={0.17} t={0.26} n={5} x={-13}><At x={-7} r={14} s={0.95}><Paw c={h} close thumb="in" /></At></A>
        <A k="nudge" d={0.17} t={0.26} n={5} x={13}><At x={9} r={-14} s={0.95} sx={-1}><Paw c={[h[1], h[0]]} close thumb="in" /></At></A>
        {[0.3, 0.82, 1.34].map((d) => <At key={d} y={-6}><Burst d={d} r={30} n={7} /></At>)}
      </A>
    ),
  },
  sharp: {
    moods: [[0, 'smug'], [520, 'gotcha']], sounds: [[120, 'whoosh'], [520, 'light'], [640, 'bead8']], head: ['nod', 0.5, 0.4],
    side: (h) => (
      <A k="rise" t={0.35} y={40} r={-30}>
        <At y={4}>
          <P d="M-9 14H9V30H-9Z" c={h[1]} />
          {[[0, 4], [8, 14], [15, 26]].map(([x, r], i) => <g key={x} transform={`translate(${x - 1} -8) rotate(${r})`}><P d={`M-3.700 6V${-22 + i * 3}L0 ${-26 + i * 3}L3.700 ${-22 + i * 3}V6Z`} c={h[i % 2]} /></g>)}
          <P d="M-8-8H12L16-3V9L9 19H-7L-12 8Z" c={h[0]} /><P d="M4-8H12L16-3V9L9 19H2Z" c={h[1]} />
          <path d="M-9 2L-22-3L-24-16L-14-23L-5-17L-4-7" fill="none" stroke={h[0]} strokeWidth="7.500" strokeLinejoin="round" />
        </At>
        <Twinkle x={24} y={-26} r={13} d={0.52} />
      </A>
    ),
  },
  smallsmall: {
    moods: [[0, 'think'], [1100, 'smug']], sounds: [[250, 'bead6'], [520, 'bead4'], [790, 'bead2'], [1060, 'bead0']], head: ['lean', 0.3, 1],
    side: (h) => (
      <A k="rise" t={0.3} y={40}>
        <P d="M-8 12H18V32H-8Z" c={h[1]} /><P d="M-6-10H16L20-4V14L12 22H-4L-10 12Z" c={h[0]} /><P d="M6-10H16L20-4V14L12 22H4Z" c={h[1]} />
        <A k="nudge" d={0.25} t={0.9} y={-9}><P d="M-4-10L-24-20L-30-15L-26-9L-8 0Z" c={h[0]} /></A>
        <P d="M-6 6L-24 2L-30 7L-25 12L-6 16Z" c={h[1]} />
        <At x={-24} y={-3.500}><A k="beat" d={0.3} t={0.27} n={4}><P d="M-3-2L0-4L3-2V2L0 4L-3 2Z" c="#ffc531" /></A></At>
      </A>
    ),
  },

  /* ── Football ── */
  goal: {
    moods: [[0, 'shock'], [420, 'win']], sounds: [[60, 'kick'], [420, 'net'], [460, 'roar']], head: ['hop', 0.5, 0.3, 4],
    side: () => (
      <>
        <A k="wag" d={0.4} t={0.4} r={3} o="0% 100%">
          <g stroke="#d8cfbf" strokeWidth="2">{[-22, -11, 0, 11, 22].map((v) => <path key={v} d={`M${v}-26V30M-32 ${v}H32`} />)}</g>
          <P d="M-36-32H36V-26H-36Z" c={CREAM} /><P d="M-36-32H-30V32H-36Z" c={CREAM} /><P d="M30-32H36V32H30Z" c="#d9d2c6" />
        </A>
        <At x={6} y={2}><A k="come" t={0.42} x={-120} y={34} r={-400}><Ball /></A></At>
        <At x={6} y={2}><Burst d={0.42} r={20} /></At>
      </>
    ),
  },
  offside: {
    moods: [[0, 'wow'], [350, 'angry']], sounds: [[250, 'whistle'], [420, 'whoosh'], [760, 'whoosh']], head: ['shake', 0.4, 0.34, 3],
    side: (h) => (
      <A k="rise" t={0.25} y={50}>
        <A k="wag" d={0.3} t={0.34} n={4} r={18} o="20% 100%">
          <P d="M-20-36H-15V34H-20Z" c={WOOD2} />
          <P d="M-15-36H26V-4H-15Z" c={RED} /><P d="M6-36H26V-20H6ZM-15-20H6V-4H-15Z" c={GOLD} />
          <At x={-17} y={22} s={0.62}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
        </A>
      </A>
    ),
  },
  redcard: {
    moods: [[0, 'angry']], sounds: [[60, 'whistle'], [420, 'slap']], head: ['lean', 0.35, 0.4], thud: 0.42,
    side: (h) => <A k="drop" d={0.12} t={0.3} y={90} r={40}><At r={10}><P d="M-15-36H15V8H-15Z" c="#ff4a31" /><P d="M15-36V8H-15Z" c="#cf2a16" /><At y={16} s={0.85}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At></At></A>,
  },
  var: {
    moods: [[0, 'think'], [1250, 'wow']], sounds: [[100, 'bar'], [450, 'tick'], [650, 'tick'], [850, 'tick'], [1250, 'buzz']], head: ['lean', 0.4, 0.8],
    side: () => (
      <A k="come" t={0.35} x={80}>
        <P d="M-12 22H12L16 32H-16Z" c="#6c6979" /><P d="M-36-28H36V22H-36Z" c="#2b2430" /><P d="M36-28V22H0Z" c="#14101a" /><P d="M-30-22H30V16H-30Z" c="#3f9a5a" /><P d="M-30-22H-15V16H-30ZM0-22H15V16H0Z" c="#4fb06b" />
        <At x={4} y={-2} s={0.5}><A k="come" d={0.45} t={0.8} x={-50} y={20} e="steps(5)"><Ball /></A></At>
        <A k="grow" d={0.45} t={0.4}><path d="M-22-15H26V9H-22Z" fill="none" stroke={CREAM} strokeWidth="3" /></A>
        <A k="beat" t={0.4} n={5}><circle cx="24" cy="-16" r="4" fill={RED} /></A>
      </A>
    ),
  },
  owngoal: {
    moods: [[0, 'smug'], [430, 'ouch'], [1100, 'sorry']], sounds: [[60, 'kick'], [430, 'post'], [470, 'ooh']], head: ['droop', 0.43, 0.5], thud: 0.43,
    on: () => <At x={64} y={2}><A k="drop" t={0.43} y={-120} x={60} e={FALL}><A k="wag" d={0.43} t={0.5} n={2} r={25}><At s={1.15}><Ball /></At></A></A></At>,
    side: () => <><Twinkle x={-20} y={-14} r={13} d={0.45} /><Twinkle x={4} y={4} r={17} d={0.55} /><Twinkle x={24} y={-16} r={11} d={0.65} /></>,
  },
  fulltime: {
    moods: [[0, 'wait'], [900, 'gg']], sounds: [[250, 'tick'], [450, 'tick'], [650, 'tick'], [900, 'fullTime']], head: ['nod', 0.9, 0.3, 3],
    side: () => (
      <A k="drop" t={0.25} y={-90} e={FALL}><A k="wag" d={0.9} t={0.14} n={6} r={9}>
        <P d="M-6-36H6V-26H-6Z" c="#8c8496" /><P d="M20-26L27-19L22-14L15-21Z" c="#6c6979" />
        <P d="M-13-28H13L30-11V13L13 30H-13L-30 13V-11Z" c="#c9c2d3" /><P d="M0-28H13L30-11V13L13 30H0Z" c="#9a92a8" /><P d="M-10-21H10L22-8V10L10 23H-10L-22 10V-8Z" c={CREAM} />
        <At y={1}><A k="spin" d={0.2} t={0.7} o="50% 100%" e="linear"><path d="M0 0V-17" stroke={RED} strokeWidth="5" strokeLinecap="round" /></A><circle r="4" fill={INK} /></At>
      </A></A>
    ),
  },

  /* ── Trash talk ── */
  tooeasy: {
    moods: [[0, 'smug']], sounds: [[0, 'whoosh'], [420, 'clack'], [900, 'light']], head: ['nod', 0.5, 0.5, 2],
    on: ({ x, y, w }) => (
      <At x={x} y={y} s={Math.max(w, 44) / 50}>
        <A k="drop" t={0.42} y={-95} r={-24} e={FALL}>
          <P d="M-34-9H34V-3H-34Z" c={INK} /><P d="M-32-9H-3L-6 9L-13 14H-23L-30 8Z" c="#2b2430" /><P d="M3-9H32L30 8L23 14H13L6 9Z" c="#2b2430" />
          <P d="M-18-9H-3L-6 9L-13 14Z" c="#14101a" /><P d="M17-9H32L30 8L23 14Z" c="#14101a" />
          <A k="pop" d={0.85} t={0.35}><P d="M-27-6h7l-7 12z" c={CREAM} /><P d="M8-6h7l-7 12z" c={CREAM} /></A>
        </A>
      </At>
    ),
  },
  sitdown: {
    moods: [[0, 'angry']], sounds: [[60, 'whoosh'], [430, 'slam']], thud: 0.43,
    side: () => (
      <At y={4} s={0.86}>
        <A k="drop" d={0.08} t={0.36} y={-150} r={26} e={FALL}>
          <P d="M-24-52H-16V34H-24Z" c={WOOD} /><P d="M16-52H24V34H16Z" c={WOOD2} />
          <P d="M-20-48H20V-37H-20Z" c="#f0a355" /><P d="M0-48H20V-37H0Z" c="#d07a2c" /><P d="M-20-30H20V-19H-20Z" c="#f0a355" /><P d="M0-30H20V-19H0Z" c="#d07a2c" />
          <P d="M-26-6H20L30 6H-32Z" c="#ffc078" /><P d="M0-6H20L30 6H2Z" c="#eb9a4a" /><P d="M-32 6H30V12H-32Z" c={WOOD2} /><P d="M-32 12H-24V40H-32Z" c="#d07a2c" /><P d="M22 12H30V40H22Z" c="#8c4414" />
        </A>
        <At y={36}><Dust d={0.43} w={34} /></At>
      </At>
    ),
  },
  isthatall: {
    moods: [[0, 'sleep'], [1500, 'wow']], sounds: [[150, 'end'], [1480, 'snap']], head: ['yawn', 0, 1.4],
    on: ({ x, y }) => (
      <At x={x + 10} y={y + 22}>
        <A k="away" d={1.4} t={0.1}><A k="grow" t={1.4} o="0% 20%"><P d="M0 0L22-12L42-9L54 6L52 27L38 41L17 40L5 24Z" c="#a9dcf5" /><P d="M54 6L52 27L38 41L17 40L28 16Z" c="#74bfe4" /><P d="M19-4L29-8L24 5Z" c={CREAM} /></A></A>
        <At x={28} y={16}><Burst d={1.48} r={16} c={SKY2} n={6} /></At>
      </At>
    ),
  },
  lucky: {
    moods: [[0, 'pity'], [1000, 'salty']], sounds: [[350, 'bead0'], [510, 'bead2'], [670, 'bead4'], [830, 'bead6']], head: ['shake', 1, 0.3, 3],
    side: () => (
      <At y={4} s={0.9}>
        <path d="M2 6Q4 24 16 34" stroke="#1c7a3e" strokeWidth="6" fill="none" strokeLinecap="round" />
        {[45, 135, 225, 315].map((r, i) => (
          <g key={r} transform={`rotate(${r})`}><A k="pop" d={0.35 + i * 0.16} t={0.3} o="50% 100%"><P d="M0 0L-15-12L-15-25L-6-31L0-25L6-31L15-25L15-12Z" c={GREEN} /><P d="M0 0V-25L6-31L15-25L15-12Z" c={GREEN2} /></A></g>
        ))}
      </At>
    ),
  },
  calculated: {
    moods: [[0, 'think'], [1250, 'gotcha']], sounds: [[450, 'seed'], [690, 'seed'], [930, 'seed'], [1250, 'find']], head: ['nod', 1.25, 0.4],
    side: () => (
      <At s={0.9}><A k="rise" d={0.1} t={0.3} y={40}>
        <P d="M-36-36H36V36H-36Z" c={WOOD2} /><P d="M-36-36H36L30-30H-30V30L-36 36Z" c={WOOD} /><P d="M-30-30H30V30H-30Z" c="#fff0d6" />
        {[-18, 0, 18].map((y, r) => (
          <g key={y}><path d={`M-30 ${y}H30`} stroke="#8c7a66" strokeWidth="3" />
            {[0, 1, 2].map((i) => <A key={i} k="come" x={-24} d={0.4 + r * 0.24 + (2 - i) * 0.07} t={0.16} e="ease-in"><At x={1 + i * 11} y={y}><P d="M-5-4L0-8L5-4V4L0 8L-5 4Z" c={['#ff6b4a', '#ffc531', '#4a7dff'][r]} /><P d="M0-8L5-4V4L0 8Z" c={['#d9452a', '#dba81f', '#2d55c9'][r]} /></At></A>)}
          </g>
        ))}
      </A></At>
    ),
  },
  rematch: {
    moods: [[0, 'hello']], sounds: [[300, 'post'], [620, 'post'], [940, 'post']], head: ['nod', 0.3, 0.32, 3],
    side: () => (
      <At y={-32} s={0.98}>
        <P d="M-5-6H5V8H-5Z" c="#8c4414" />
        <A k="wag" d={0.3} t={0.32} n={3} r={20} o="50% 0%"><P d="M-8 4H8L20 18L25 44H-25L-20 18Z" c={GOLD} /><P d="M0 4H8L20 18L25 44H0Z" c={GOLD2} /><P d="M-31 44H31V52H-31Z" c="#ffe39a" /><P d="M0 44H31V52H0Z" c="#c08512" /><P d="M-7 52H7L4 62H-4Z" c="#8c4414" /></A>
        <A k="puff" d={0.3} t={0.32} n={3}><g stroke="#ffc531" strokeWidth="5" fill="none" strokeLinecap="round"><path d="M-38 14Q-46 28-40 42" /><path d="M38 14Q46 28 40 42" /></g></A>
      </At>
    ),
  },

  /* ── Chop bar ── */
  jollof: {
    moods: [[0, 'wow'], [520, 'love']], sounds: [[100, 'bar'], [500, 'clink'], [620, 'find']], head: ['lean', 0.5, 0.7],
    side: () => (
      <>
        <P d="M-34 4H34L28 26L20 31H-20L-28 26Z" c="#5a5566" /><P d="M4 4H34L28 26L20 31H4Z" c="#3d3947" /><P d="M-40 6H-32V13H-40ZM32 6H40V13H32Z" c="#3d3947" />
        <P d="M-30 4L-22-7L-10-13L8-14L22-8L30 4Z" c="#ff7a2e" /><P d="M8-14L22-8L30 4H4Z" c="#d9541a" />
        <g fill="#ffb067">{[[-18, -3], [-6, -8], [4, -2], [16, -5], [-10, 0]].map(([x, y]) => <path key={x} d={`M${x} ${y}l5-2 1 3-5 2z`} />)}</g><P d="M-2-13L4-18L10-13L4-9Z" c={GREEN} />
        <A k="away" d={0.45} t={0.4} x={26} y={-46} r={60}><g className="sa-gone" transform="translate(0 -4)"><P d="M-32 2L-20-12H20L32 2Z" c="#8c8799" /><P d="M4-12H20L32 2H4Z" c="#6c6979" /><P d="M-6-19H6V-12H-6Z" c={INK} /></g></A>
        <Steam y={-20} d={0.6} />
      </>
    ),
  },
  kelewele: {
    moods: [[0, 'win'], [900, 'giggle']], sounds: [[300, 'seed'], [500, 'seed'], [700, 'seed'], [900, 'pot']], head: ['hop', 0.25, 0.3, 4],
    side: () => (
      <>
        {[[-16, -14, 0.1], [0, -20, 0.25], [15, -13, 0.4], [-6, -6, 0.5], [8, -5, 0.55]].map(([x, y, d]) => <At key={x} x={x} y={y} r={x * 2}><A k="come" d={d} t={0.5} y={-70} r={260} e={FALL}><P d="M-8-6L1-9L9-4V5L0 9L-8 4Z" c="#ffb638" /><P d="M1-1L9-4V5L0 9Z" c="#b3601a" /><P d="M-8-6L1-1L0 9L-8 4Z" c="#e08a26" /></A></At>)}
        <A k="nudge" d={0.3} t={0.2} n={4} y={3}><P d="M-28-4H28L10 34H-10Z" c="#f4ead6" /><P d="M2-4H28L10 34H2Z" c="#d6c8ab" /><path d="M-20 4H18M-16 12H14M-12 20H10" stroke="#a89a80" strokeWidth="2" /></A>
      </>
    ),
  },
  waakye: {
    moods: [[0, 'wait'], [750, 'lucky']], sounds: [[200, 'deal'], [420, 'deal'], [750, 'findBig']], head: ['jump', 0.75, 0.4],
    side: () => (
      <>
        <P d="M-36 12L-20-4H20L36 12L18 30H-18Z" c="#2f7d46" />
        <A k="grow" d={0.45} t={0.35} o="50% 100%"><P d="M-24 12L-14-8L4-14L18-8L25 12L12 22H-12Z" c="#8a4a35" /><P d="M4-14L18-8L25 12L12 22H4Z" c="#6a3324" /><g fill="#c98a6a">{[[-12, 2], [-2, -6], [2, 8], [12, 0], [-6, 12]].map(([x, y]) => <path key={x} d={`M${x} ${y}l4-2 2 3-4 2z`} />)}</g>
          <At x={12} y={-10}><P d="M-10 0L-6-9L4-11L11-4L9 6L-2 9Z" c={CREAM} /><circle r="4.500" cx="1" cy="-1" fill="#ffb638" /></At></A>
        <A k="wag" d={0.2} t={0.4} r={-14} o="100% 100%"><P d="M-36 12L-20-4L-10 14L-18 30Z" c="#4da866" /></A>
        <A k="wag" d={0.25} t={0.4} r={14} o="0% 100%"><P d="M36 12L20-4L10 14L18 30Z" c="#26683a" /></A>
        <At y={-4}><Burst d={0.75} r={32} /></At>
      </>
    ),
  },
  banku: {
    moods: [[0, 'love']], sounds: [[250, 'splash'], [600, 'slap'], [900, 'slap']], head: ['nod', 0.5, 0.3, 3],
    side: () => (
      <>
        <P d="M-36 14H36L24 32H-24Z" c="#3d3947" /><P d="M4 14H36L24 32H4Z" c="#2b2833" />
        <P d="M-32 14L-26 1L-14-3L-4 3L0 14Z" c="#fff3d6" /><P d="M-14-3L-4 3L0 14H-14Z" c="#ddcca4" />
        <A k="drop" t={0.28} y={-90} r={60} e={FALL}><A k="wag" d={0.45} t={0.3} n={3} r={12}>
          <P d="M-14 2L-4-14L16-16L26-5L18 8L-2 12Z" c="#8f9db0" /><P d="M-14 2L26-5L18 8L-2 12Z" c="#66748a" /><P d="M24-6L38-19L36 6Z" c="#66748a" /><circle cx="-3" cy="-3" r="3" fill={INK} /><path d="M6-10V6M13-11V4" stroke="#4f5b6e" strokeWidth="2.500" />
        </A></A>
        <At x={-26} y={10}><P d="M-3-4L2-7L7-3L5 3L-1 4Z" c={RED} /></At>
        <Steam x={-16} y={-8} d={0.3} />
      </>
    ),
  },
  hungry: {
    moods: [[0, 'pity'], [800, 'wow']], sounds: [[200, 'buzz'], [600, 'clink'], [850, 'clink'], [1100, 'clink']], head: ['tremble', 0.15, 0.1, 5],
    on: ({ x, y }) => <At x={x + 10} y={y + 32}><A k="grow" d={0.4} t={0.8} o="50% 0%"><P d="M-5 0H5L7 16L0 24L-7 16Z" c={SKY} /><P d="M0 0H5L7 16L0 24Z" c={SKY2} /></A></At>,
    side: (h) => (
      <>
        {[-1, 1].map((s) => (
          <A key={s} k="nudge" d={0.45 + (s > 0 ? 0.12 : 0)} t={0.25} n={4} y={-12}><At x={s * 17} y={4}>
            {s < 0 ? <P d="M-9-36H-5V-22H-2V-36H2V-22H5V-36H9V-16L3-10V8H-3V-10L-9-16Z" c="#c9c2d3" /> : <><P d="M-4-38L6-32V-8H4V8H-4Z" c="#c9c2d3" /><P d="M1-35L6-32V-8H1Z" c="#8c8496" /></>}
            <At y={14} s={0.7}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
          </At></A>
        ))}
      </>
    ),
  },
  chopmoney: {
    moods: [[0, 'gotcha'], [700, 'smug']], sounds: [[250, 'deal'], [430, 'deal'], [610, 'deal'], [790, 'deal'], [1000, 'find']], head: ['lean', 0.2, 0.9],
    side: (h) => (
      <>
        {[0, 1, 2, 3].map((i) => <At key={i} x={4 + i * 3} y={-14 - i * 2} r={-26 + i * 17}><A k="away" d={0.25 + i * 0.18} t={0.7} x={20 + i * 14} y={-34 + (i % 2) * 44} r={200} e="ease-out"><Note /></A></At>)}
        <A k="nudge" d={0.25} t={0.18} n={4} x={5}><At x={-10} y={12} r={24}><At x={10} y={-10} r={-18}><Note /></At><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At></A>
      </>
    ),
  },

  /* ── Pidgin ── */
  wahala: {
    moods: [[0, 'panic'], [1300, 'unlucky']], sounds: [[80, 'whoosh'], [400, 'whoosh'], [720, 'whoosh'], [1300, 'boom']], head: ['tremble', 0.1, 0.12, 9],
    side: () => (
      <A k="come" t={0.5} x={80}>
        {[[-26, 34, 10], [-15, 28, 10], [-4, 22, 9], [6, 15, 9], [16, 10, 8], [25, 5, 7]].map(([y, w, h], i) => <A key={y} k="nudge" d={i * 0.06} t={0.3} n="infinite" x={i % 2 ? 7 : -7}><P d={`M${-w} ${y}L${-w + 6} ${y - 4}H${w - 6}L${w} ${y}L${w - 7} ${y + h - 3}H${-w + 7}Z`} c={i % 2 ? '#8a8798' : '#aaa6b8'} /><P d={`M4 ${y - 4}H${w - 6}L${w} ${y}L${w - 7} ${y + h - 3}H4Z`} c={i % 2 ? '#6c6979' : '#8a8798'} /></A>)}
        <A k="nudge" t={0.4} n="infinite" x={-20} y={8}><P d="M12-16L22-20L24-12L14-9Z" c={RED} /></A><A k="nudge" t={0.5} n="infinite" x={18} y={-8}><P d="M-22 2L-12 0L-13 8L-21 9Z" c={GOLD} /></A>
      </A>
    ),
  },
  abeg: {
    moods: [[0, 'sorry'], [500, 'pity']], sounds: [[300, 'disc2'], [620, 'disc1'], [940, 'disc0']], head: ['droop', 0.2, 1.4],
    on: (_, h) => <At x={55} y={98} s={0.95}><A k="rise" t={0.3} y={40}><A k="nudge" d={0.3} t={0.32} n={4} y={-8}><Praying c={h} /></A></A></At>,
    side: () => <><At y={-6}><A k="beat" d={0.3} t={0.5} n={3}><Heart /><path d="M0-10L-6-1L5 5L-1 13" fill="none" stroke={CREAM} strokeWidth="4" strokeLinejoin="round" /></A></At></>,
  },
  charley: {
    moods: [[0, 'win']], sounds: [[80, 'join'], [700, 'bead4'], [900, 'bead6']], head: ['hop', 0.1, 0.4, 3],
    side: (h) => <A k="rise" t={0.3} y={50}><A k="wag" d={0.25} t={0.4} n={4} r={26} o="50% 100%"><At s={1.2} y={-2}><Paw c={h} /></At></A></A>,
  },
  ebiyou: {
    text: true, moods: [[0, 'wait'], [450, 'think'], [1300, 'gotcha']], sounds: [[200, 'thwip'], [520, 'disc1'], [760, 'disc2'], [1300, 'light']], head: ['lean', 0.4, 0.9],
    side: () => <A k="pop" d={0.15} t={0.4} o="50% 100%"><A k="wag" d={0.55} t={0.5} n={3} r={13} o="50% 100%"><P d="M-22-16L-18-29L-6-36H10L22-26V-10L6 2V12H-8V-6L8-16V-21L5-24H-3L-8-20V-13Z" c="#a06fdc" /><P d="M4-36H10L22-26V-10L6 2V12H0V-3L8-16V-21L5-24H4Z" c="#7a4fc4" /><P d="M-8 18H6V31H-8Z" c="#a06fdc" /><P d="M0 18H6V31H0Z" c="#7a4fc4" /></A></A>,
  },
  makeisee: {
    moods: [[0, 'wow']], sounds: [[300, 'clack'], [650, 'whoosh'], [1100, 'whoosh']], head: ['shake', 0.5, 0.9, 2],
    on: ({ x, y, w }, h) => (
      <At x={x} y={y + 2} s={Math.max(w, 44) / 48}><A k="rise" t={0.3} y={50}>
        {[-1, 1].map((s) => <g key={s}><P d={`M${s * 16 - 15}-10L${s * 16 - 9}-16H${s * 16 + 9}L${s * 16 + 15}-10V10L${s * 16 + 9} 16H${s * 16 - 9}L${s * 16 - 15} 10Z`} c="#2b2430" /><P d={`M${s * 16 - 10}-6L${s * 16 - 5}-11H${s * 16 + 5}L${s * 16 + 10}-6V6L${s * 16 + 5} 11H${s * 16 - 5}L${s * 16 - 10} 6Z`} c={SKY} /><P d={`M${s * 16 + 5}-11L${s * 16 + 10}-6V6L${s * 16 + 5} 11H${s * 16 - 2}Z`} c={SKY2} /><P d={`M${s * 16 - 7}-5l6-3-5 9z`} c={CREAM} /></g>)}
        <At x={-36} y={8} s={0.6} r={20}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At><At x={36} y={8} s={0.6} r={-20} sx={-1}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
      </A></At>
    ),
  },
  ideycome: {
    moods: [[0, 'panic'], [1000, 'sorry']], sounds: [[150, 'horn'], [900, 'horn']], head: ['run', 0.1, 0.2, 8],
    side: () => (
      <A k="come" t={1.1} x={120} e="cubic-bezier(.2,.7,.4,1)"><A k="nudge" t={0.16} n={10} y={-3}>
        <P d="M-36-18L-28-26H26L36-18V16H-36Z" c="#ffd257" /><P d="M6-26H26L36-18V16H6Z" c="#e0a62a" /><P d="M-36 0H36V7H-36Z" c={RED} />
        <P d="M-32-16L-27-21H-14V-4H-32ZM-10-21H6V-4H-10ZM10-21H24L31-15V-4H10Z" c="#bfe6f7" /><P d="M-38 8H-32V14H-38Z" c={CREAM} />
        <P d="M-20-33H18V-26H-20Z" c={WOOD2} />
        {[-20, 20].map((x) => <At key={x} x={x} y={18}><A k="spin" t={0.35} n={5} e="linear"><P d="M-5-10H5L10-5V5L5 10H-5L-10 5V-5Z" c={INK} /><P d="M-2-5H2L5-2V2L2 5H-2L-5 2V-2Z" c="#c9c2d3" /><P d="M-1-9H1V-5H-1Z" c="#c9c2d3" /></A></At>)}
      </A><At x={36} y={22}><A k="puff" d={0.2} t={0.4} n={3} x={18}><P d="M0 4L4-4L12-5L17 1L12 7Z" c="#c9c2d3" /></A></At></A>
    ),
  },

  /* ── Church ── */
  amen: {
    moods: [[0, 'draw'], [500, 'gg']], sounds: [[350, 'toll'], [900, 'bead7']], head: ['nod', 0.9, 0.6],
    on: () => <At x={55} y={-2}><A k="drop" d={0.2} t={0.5} y={-60}><A k="nudge" d={0.7} t={0.8} n="infinite" y={-3}><path d="M-22 0L-14-6H14L22 0L14 6H-14Z" fill="none" stroke={GOLD} strokeWidth="6" strokeLinejoin="round" /><path d="M0 6H14L22 0L14-6" fill="none" stroke={GOLD2} strokeWidth="6" strokeLinejoin="round" /></A></A></At>,
    side: (h) => <A k="rise" t={0.4} y={50}><Praying c={h} /><At y={-8}><Burst d={0.6} r={34} n={9} /></At></A>,
  },
  hallelujah: {
    moods: [[0, 'win']], sounds: [[150, 'trumpet'], [300, 'clink'], [550, 'clink'], [800, 'clink'], [1050, 'clink']], head: ['hop', 0.2, 0.25, 6],
    side: (h) => (
      <A k="rise" t={0.3} y={50}><A k="wag" d={0.2} t={0.25} n={6} r={16} o="50% 100%">
        <At y={20} s={0.75}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
        <At y={-10}><P d="M-12-27H12L28-11V9L12 25H-12L-28 9V-11Z" c={RED} /><P d="M2-27H12L28-11V9L12 25H2Z" c={RED2} /><P d="M-9-19H9L20-8V6L9 17H-9L-20 6V-8Z" c="#fff3d6" /><P d="M2-19H9L20-8V6L9 17H2Z" c="#e5d3ab" />
          {[0, 60, 120, 180, 240, 300].map((r) => <g key={r} transform={`rotate(${r + 30} 0 -1)`}><P d="M-5-27H5V-21H-5Z" c={GOLD} /></g>)}</At>
      </A></A>
    ),
  },
  bloodjesus: {
    moods: [[0, 'panic'], [520, 'angry']], sounds: [[60, 'whoosh'], [480, 'slam'], [600, 'toll']], head: ['tremble', 0, 0.1, 4], thud: 0.48,
    side: () => (
      <>
        <A k="drop" d={0.15} t={0.33} y={-130} e={FALL}><P d="M-28-30L0-36L28-30V4L16 22L0 34L-16 22L-28 4Z" c="#ff5a42" /><P d="M0-36L28-30V4L16 22L0 34Z" c="#c22c18" /><P d="M-20-23L0-28L20-23V2L11 16L0 24L-11 16L-20 2Z" c={RED2} /><P d="M-4-20H4V-9H13V-1H4V16H-4V-1H-13V-9H-4Z" c={CREAM} /><P d="M0-20H4V-9H13V-1H4V16H0Z" c="#e2d6c4" /></A>
        <Burst d={0.48} r={36} n={10} c="#ff9d8c" />
      </>
    ),
  },
  testimony: {
    moods: [[0, 'hello'], [500, 'win']], sounds: [[120, 'clack'], [480, 'bead3'], [680, 'bead5'], [880, 'bead7'], [1100, 'roar']], head: ['lean', 0.4, 0.3, 4],
    side: (h) => (
      <A k="rise" t={0.35} y={60}><A k="wag" d={0.45} t={0.3} n={4} r={8} o="50% 100%"><At r={-14}>
        <P d="M-6-8H6L4 34H-4Z" c="#3d3947" /><P d="M1-8H6L4 34H1Z" c={INK} /><P d="M-8-34H8L15-26V-14L8-6H-8L-15-14V-26Z" c="#c9c2d3" /><P d="M2-34H8L15-26V-14L8-6H2Z" c="#8c8496" /><path d="M-13-24H14M-14-16H14M-5-33V-7M5-33V-7" stroke="#6c6979" strokeWidth="2" />
        <At y={14} s={0.72}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
      </At></A>{[0.5, 0.8, 1.1].map((d) => <A key={d} k="puff" d={d} t={0.5} x={10} y={-10}><path d="M18-34Q27-27 25-15M27-41Q39-30 35-12" fill="none" stroke="#ffc531" strokeWidth="4.500" strokeLinecap="round" /></A>)}</A>
    ),
  },
  godwhen: {
    text: true, moods: [[0, 'think'], [700, 'pity'], [1400, 'lose']], sounds: [[300, 'deal'], [600, 'deal'], [900, 'deal'], [1300, 'end']], head: ['droop', 0.5, 1.4],
    side: () => (
      <At r={5}><A k="rise" t={0.3} y={40}>
        <P d="M-28-22H28V32H-28Z" c={CREAM} /><P d="M28-22V32H-4Z" c="#e5dccb" />
        <path d="M-9-2Q-8-9 0-9Q9-9 8-2Q7 4 0 7V13" fill="none" stroke={RED} strokeWidth="6" strokeLinecap="round" /><circle cy="22" r="4" fill={RED} />
        {[2, 1, 0].map((i) => <A key={i} k="away" d={0.3 + i * 0.3} t={0.5} x={34 - i * 26} y={70} r={i % 2 ? -120 : 140} e="ease-in"><g className="sa-gone"><P d="M-28-22H28V32H-28Z" c={i % 2 ? '#f2e8d6' : CREAM} /><path d={['M-4-4V20M-10-1L-4-6', 'M-9-2Q-4-10 4-6Q9 0-9 20H10', 'M-8-6H8L-1 5Q10 7 6 15Q0 23-9 17'][i]} fill="none" stroke={INK} strokeWidth="5" strokeLinejoin="round" strokeLinecap="round" /></g></A>)}
        <P d="M-28-32H28V-18H-28Z" c={RED} /><P d="M2-32H28V-18H2Z" c={RED2} /><P d="M-16-37H-11V-27H-16ZM11-37H16V-27H11Z" c={INK} />
      </A></At>
    ),
  },
  jesus: {
    moods: [[0, 'idle'], [280, 'panic']], sounds: [[250, 'blast'], [420, 'boom']], head: ['jump', 0.28, 0.5], thud: 0.3,
    side: () => (
      <>
        <P d="M-34-20L-24-34L-6-38L14-37L30-27L34-15L20-10H-26Z" c="#6c6979" /><P d="M4-38L14-37L30-27L34-15L20-10H4Z" c="#4f4c5c" />
        <A k="grow" d={0.25} t={0.12} o="50% 0%"><A k="beat" d={0.4} t={0.18} n={3}><P d="M-2-14H14L5 4H17L-8 36L-1 13H-13Z" c="#ffd23f" /><P d="M8-14H14L5 4H17L-8 36L2 9H-3Z" c="#e8960c" /></A></A>
        <At y={32}><Dust d={0.36} w={16} /></At>
      </>
    ),
  },

  /* ── Game night ── */
  thinking: {
    moods: [[0, 'think']], sounds: [[200, 'tick'], [500, 'tick'], [800, 'tick'], [1100, 'tick'], [1400, 'tick']], head: ['lean', 0.2, 1.6],
    side: () => <A k="pop" t={0.35}><At x={-10} y={8}><A k="spin" t={2} e="linear" n="infinite"><Gear c={['#ffb638', '#d98a1a']} /></A></At><At x={19} y={-19} s={0.62} r={18}><A k="spin" t={1.24} e="linear" n="infinite" r={-720}><Gear c={['#6fb6f2', '#3f86cf']} /></A></At></A>,
  },
  sweating: {
    moods: [[0, 'nervous']], sounds: [[200, 'whoosh'], [560, 'whoosh'], [920, 'whoosh'], [1280, 'whoosh']], head: ['tremble', 0, 0.12, 14],
    on: ({ x, y }) => <>{[-34, 34].map((s, i) => <At key={s} x={x + s} y={y - 14}><A k="nudge" d={i * 0.25} t={0.5} n={4} y={22}><P d="M0-11L8 3L4 9H-4L-8 3Z" c={SKY} /><P d="M0-11L8 3L4 9H0Z" c={SKY2} /></A></At>)}</>,
    side: (h) => (
      <A k="rise" t={0.3} y={40}><A k="wag" d={0.2} t={0.36} n={5} r={20} o="50% 100%">
        <P d="M-34-10L-22-28L0-36L22-28L34-10L8 14H-8Z" c="#ffb638" /><Weave x={-24} y={-26} w={48} cols={6} rows={3} h={10} c={RED} /><P d="M-34-10L-22-28L-24-10L-8 14ZM34-10L22-28L24-10L8 14Z" c={GREEN2} />
        <path d="M0 12L-20-24M0 12L0-33M0 12L20-24" stroke={WOOD2} strokeWidth="2.500" /><At y={22} s={0.7}><Paw c={h} up={[0, 0, 0, 0]} thumb="in" /></At>
      </A></A>
    ),
  },
  bigbrain: {
    moods: [[0, 'think'], [1150, 'smug']], sounds: [[250, 'bead0'], [480, 'bead2'], [710, 'bead4'], [940, 'bead6'], [1150, 'findBig']], head: ['nod', 1.15, 0.4],
    side: () => (
      <At y={-2}><A k="grow" t={1.1} d={0.1} e="steps(4)"><A k="beat" d={1.2} t={0.35} n={3}>
        <P d="M-34 4L-31-15L-18-27L-4-28V28L-20 25L-31 17Z" c="#ff9db3" /><P d="M34 4L31-15L18-27L4-28V28L20 25L31 17Z" c="#e87592" /><P d="M-4-28H4V28H-4Z" c="#c9506f" />
        <path d="M-10-17L-21-12L-17-3L-28 3M-10 1L-19 9L-13 17M10-17L20-14L15-5L27 1M10 3L20 9L14 18" fill="none" stroke="#c9506f" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
      </A></A><Burst d={1.15} r={38} n={10} /></At>
    ),
  },
  oops: {
    moods: [[0, 'smug'], [650, 'sorry']], sounds: [[250, 'disc2'], [450, 'disc1'], [650, 'smash'], [720, 'spill'], [820, 'spill']], head: ['jump', 0.65, 0.35],
    on: ({ x, y }, h) => <At x={x + 4} y={y + 34} r={-68} s={0.85}><A k="pop" d={0.7} t={0.25}><Paw c={h} close thumb="in" /></A></At>,
    side: () => (
      <At y={24}>
        <A k="away" d={0.6} t={0.05}><g className="sa-gone"><A k="wag" d={0.2} t={0.22} n={2} r={24} o="50% 100%"><P d="M-8-44H8L6-34L18-22L16 4L8 10H-8L-16 4L-18-22L-6-34Z" c="#6fb6f2" /><P d="M0-44H8L6-34L18-22L16 4L8 10H0Z" c="#3f86cf" /></A></g></A>
        {[[-22, 0, -20], [-6, -5, 30], [12, 1, -40], [26, -3, 60], [3, 5, 10]].map(([x, y, r], i) => <At key={x} x={x} y={y} r={r}><A k="come" d={0.63} t={0.25} x={-x * 0.7} y={-18} r={90}><P d="M-10 6L-6-9L7-7L11 5Z" c={i % 2 ? '#3f86cf' : '#6fb6f2'} /></A></At>)}
        <A k="grow" d={0.7} t={0.4}><P d="M-34 9L-20 5H22L34 9L20 13H-22Z" c={SKY} /></A><Dust d={0.65} w={20} />
      </At>
    ),
  },
  onemore: {
    moods: [[0, 'sorry'], [800, 'win']], sounds: [[200, 'disc2'], [500, 'bead5'], [900, 'bead5'], [1300, 'bead8']], head: ['lean', 0.3, 0.4, 3],
    side: (h) => <A k="rise" t={0.35} y={60}><A k="wag" d={0.4} t={0.4} n={3} r={14} o="50% 100%"><At s={1.2} x={3} y={6}><Paw c={h} up={[1, 0, 0, 0]} thumb="in" /></At></A><At x={-10} y={-20}><Burst d={1.3} r={13} n={7} /></At></A>,
  },
  niceone: {
    moods: [[0, 'win'], [700, 'gotcha']], sounds: [[150, 'thwip'], [420, 'glove'], [500, 'find']], head: ['nod', 0.42, 0.35, 2], thud: 0.42,
    side: (h) => <><At y={0}><Burst d={0.42} r={34} n={10} /></At><A k="grow" d={0.12} t={0.32} e="cubic-bezier(.2,1.9,.4,1)"><At s={1.1} y={5} r={-6}><ThumbUp c={h} /></At></A></>,
  },

  /* ── Faces: the face is the thing, so it's bigger and its prop is small ── */
  f_smug: {
    moods: [[0, 'smug'], [900, 'giggle'], [1500, 'smug']], sounds: [[250, 'seed'], [430, 'seed'], [900, 'bead3'], [1050, 'bead2'], [1200, 'bead1']], head: ['hop', 0.9, 0.18, 4],
    side: () => (
      <A k="rise" t={0.3} y={50}>
        {[[-15, -18], [-4, -25], [8, -20], [17, -13], [-8, -12], [4, -11]].map(([x, y], i) => <At key={i} x={x} y={y}><A k="nudge" d={0.25 + (i % 3) * 0.12} t={0.36} n={4} y={-10}><P d="M-7 1L-5-6L2-8L8-3L6 5L-2 7Z" c={CREAM} /><P d="M2-8L8-3L6 5L-2 7L1 0Z" c="#ffe39a" /></A></At>)}
        <P d="M-24-10H24L17 32H-17Z" c={CREAM} /><P d="M-24-10H-14L-10 32H-17ZM-5-10H5L4 32H-4ZM14-10H24L17 32H10Z" c={RED} />
      </A>
    ),
  },
  f_gotcha: {
    moods: [[0, 'smug'], [620, 'gotcha']], sounds: [[150, 'tick'], [350, 'tick'], [600, 'snap'], [620, 'slam']], head: ['jump', 0.62, 0.35], thud: 0.62,
    side: () => (
      <At y={14}><A k="come" t={0.3} x={70}>
        <P d="M-34 4H26L36 16H-26Z" c={WOOD} /><P d="M-26 16H36V22H-26Z" c={WOOD2} />
        <P d="M-16 7L-4-8L8 7L-2 12Z" c="#ffd23f" /><P d="M-4-8L8 7L-2 12Z" c="#e09f1e" />
        <A k="wag" d={0.3} t={0.32} r={-70} o="0% 100%" e={FALL}><path d="M-28 8L-18-14H16L10 10" fill="none" stroke="#8c8496" strokeWidth="5" strokeLinejoin="round" /></A>
      </A><At y={-4}><Burst d={0.62} r={26} /></At></At>
    ),
  },
  f_love: {
    moods: [[0, 'love']], sounds: [[200, 'disc0'], [380, 'disc1'], [900, 'disc0'], [1080, 'disc1'], [1300, 'find']], head: ['lean', 0.1, 0.9, 2],
    side: () => <At y={2}><A k="pop" t={0.35}><A k="beat" d={0.2} t={0.35} n={5}><At s={1.2}><Heart /></At></A></A>{[[-24, -26, 0.4], [26, -24, 0.7], [2, -34, 1]].map(([x, y, d]) => <At key={x} x={x} y={y} s={0.34}><A k="come" d={d} t={0.6} y={70}><Heart c="#ff8fab" d="#f0567f" /></A></At>)}</At>,
  },
  f_panic: {
    moods: [[0, 'panic']], sounds: [[60, 'horn'], [800, 'horn']], head: ['tremble', 0, 0.1, 18],
    side: () => (
      <A k="rise" t={0.25} y={40}>
        <g className="sa-turn"><P d="M0-6L-40-26V14Z" c="#ff8a6e" /><P d="M0-6L40-26V14Z" c="#ff8a6e" /></g>
        <P d="M-18 14V-14L-10-24H10L18-14V14Z" c="#ff4a31" /><P d="M2-24H10L18-14V14H2Z" c="#c22c18" /><P d="M-10-12L-6-17V8H-10Z" c="#ffb0a0" /><P d="M-26 14H26V28H-26Z" c="#3d3947" /><P d="M2 14H26V28H2Z" c={INK} />
      </A>
    ),
  },
  f_salty: {
    moods: [[0, 'salty']], sounds: [[250, 'threaded'], [570, 'threaded'], [890, 'threaded'], [1210, 'threaded']], head: ['droop', 0.4, 1.4],
    on: () => (
      <At x={72} y={-10}><A k="wag" d={0.2} t={0.32} n={5} r={18}>
        <At r={205} s={0.9}><P d="M-13-10H13L17 22H-17Z" c="#d6eef8" /><P d="M2-10H13L17 22H2Z" c="#a8cfe0" /><P d="M-12 2H12L15 22H-15Z" c={CREAM} /><P d="M-10-22H10L13-10H-13Z" c="#8c8496" /><P d="M2-22H10L13-10H2Z" c="#6c6979" /></At>
      </A>{[-24, -14, -4, -18, -8].map((x, i) => <At key={i} x={x} y={24}><A k="puff" d={0.3 + i * 0.16} t={0.6} n={2} y={26}><P d="M-3 0L0-3L3 0L0 3Z" c={CREAM} /></A></At>)}</At>
    ),
  },
  f_sleep: {
    text: true, moods: [[0, 'pity'], [500, 'sleep']], sounds: [[500, 'end'], [1500, 'disc0']], head: ['droop', 0.4, 1.6],
    side: () => (
      <At y={16} x={-6}><A k="come" d={0.1} t={0.4} x={70}><P d="M-36-8L-28-15H24L34-7L36 10L26 17H-26L-36 9Z" c="#cfe0ff" /><P d="M4-15H24L34-7L36 10L26 17H4Z" c="#9db8ea" /><path d="M-26-6Q0 2 26-7" fill="none" stroke="#7f9cd6" strokeWidth="2.500" /></A>
        <At x={16} y={-36}><A k="nudge" d={0.6} t={0.7} n="infinite" y={-6}><P d="M-9-10H9V-4L-2 6H9V12H-10V6L1-4H-9Z" c={CREAM} /></A></At></At>
    ),
  },
}

/** the other hand in a fist bump */
const FRIEND: Pair = ['#ffd257', '#e0a62a']
function Flame({ d = 0 }: { d?: number }) {
  return (
    <A k="grow" d={d} t={0.35} o="50% 100%"><A k="beat" d={d + 0.35} t={0.34} n={5} o="50% 100%">
      <P d="M-20 26L-28 6L-20-12L-15-3L-9-24L3-40L8-20L16-28L27-4L25 14L17 27Z" c="#ff6b2e" /><P d="M3-40L8-20L16-28L27-4L25 14L17 27H2Z" c="#d9431a" />
      <P d="M-13 26L-17 10L-8-5L-3 3L4-14L14 3L16 15L11 26Z" c="#ffb62e" /><P d="M4-14L14 3L16 15L11 26H2Z" c="#f08e1c" />
      <P d="M-6 26L-8 15L0 4L8 16L6 26Z" c="#fff0a8" />
    </A></A>
  )
}
function Note() {
  return <><P d="M-19-11H19V11H-19Z" c="#7ed08f" /><P d="M19-11V11H-19Z" c="#5cb673" /><circle r="6.500" fill="#e8f7df" /><path d="M-15-7V7M15-7V7" stroke="#e8f7df" strokeWidth="2.500" /></>
}
function Gear({ c }: { c: Pair }) {
  return <>{[0, 45, 90, 135].map((r) => <g key={r} transform={`rotate(${r})`}><P d="M-5-25H5V25H-5Z" c={r % 90 ? c[1] : c[0]} /></g>)}<P d="M-8-19H8L19-8V8L8 19H-8L-19 8V-8Z" c={c[0]} /><P d="M8-19L19-8V8L8 19H0V-19Z" c={c[1]} /><circle r="7" fill={CREAM} /></>
}
