import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { Chip } from '../components/Chip'
import { PAPER } from '../components/crew/paper'
import { P } from '../components/crew/paper/folds'
import { PaperFigure, PaperHead } from '../components/crew/paper/kit'
import type { Wear } from '../components/faces/wardrobe'
import type { OpsStyle } from '../components/OpsFace'
import { levelLabel } from '../match/bot'
import { ICONS } from '../pages/home/icons'
import { possessive, TOP, twistLine, type Floor } from './floors'
import { TowerCrown } from './TowerCrown'
import '../styles/hills.css'

/*
 * Paper Hills: ten hills cut from sheets of paper, one behind another, from green fields up to the
 * night sky. A guardian stands on each and Ops waits on the last; a path runs down every hill, and
 * you wait on it below yours. In the code (and the saved climbs) a hill is still a "floor".
 *
 * It's drawn 390 wide and scaled to the screen, up to WIDEST px; on a wider screen the hills carry
 * on out to both sides, so they always fill the page.
 */

const W = 390
const WIDEST = 480
/** from one hill to the next */
const STEP = 158
/** the sky above Ops' hill */
const SKY = 200
/** how much of each sheet there is; the hill in front covers the rest */
const SHEET = 420
const HEIGHT = SKY + (TOP - 1) * STEP + 300
const yOf = (n: number) => SKY + (TOP - n) * STEP

const COLOURS = ['#4fa36a', '#6dbb74', '#9acb6d', '#d5cf6a', '#f2c063', '#f29f66', '#e77f7c', '#c06a9c', '#8763a9', '#5a4f94']
const colour = (n: number) => COLOURS[n - 1]
const dark = (n: number, k: number) => `color-mix(in srgb, ${colour(n)} ${k}%, #123b3a)`

type Pt = [number, number]
/** the top edge of a hill whose guardian stands on the left; the others are flipped */
const EDGE: Pt[] = [[0, 36], [60, 16], [150, 16], [200, 34], [260, 74], [330, 98], [390, 86]]
const PEAK: Pt[] = [[0, 190], [70, 150], [120, 70], [160, 24], [230, 24], [270, 74], [320, 150], [390, 184]]
const flip = (pts: Pt[]): Pt[] => pts.map(([x, y]): Pt => [W - x, y]).reverse()
/** guardians take turns: odd hills on the left, even on the right, Ops in the middle */
const sideOf = (n: number) => (n === TOP ? 'top' : n % 2 ? 'left' : 'right')
const ROADS = {
  left: 'M90 24H128L184 70L294 112L364 210H278L220 118L140 74Z',
  right: 'M262 24H300L250 74L170 118L112 210H26L96 112L206 70Z',
  top: 'M180 30H212L236 90L170 140L96 230H20L120 130L196 88Z',
}

/** the same numbers every time, so the hills never move */
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

/** a hill's edge, carried on `out` past the strip on both sides */
function edgeOf(n: number, out: number): Pt[] {
  const mid = n === TOP ? PEAK : sideOf(n) === 'left' ? EDGE : flip(EDGE)
  const r = rng(n * 7919)
  const y = () => (n === TOP ? 170 + r() * 60 : 14 + r() * 82)
  const left: Pt[] = [], right: Pt[] = []
  for (let x = 85; x < out + 85; x += 85) {
    left.unshift([-x, y()])
    right.push([W + x, y()])
  }
  return [...left, ...mid, ...right]
}
const heightAt = (edge: Pt[], x: number) => {
  const i = Math.max(1, edge.findIndex(([a]) => a >= x))
  const [[x1, y1], [x2, y2]] = [edge[i - 1], edge[i]]
  return y1 + ((y2 - y1) * (x - x1)) / (x2 - x1)
}

/* ── what grows and stands on them ── */

const at = (x: number, y: number, s = 1) => `translate(${x} ${y}) scale(${s})`
const Pine = ({ n, x, y, s }: { n: number; x: number; y: number; s?: number }) => <g transform={at(x, y, s)}><P d="M-3 0H3V13H-3Z" c="#6a4a2a" /><P d="M0-48L18 2H-18Z" c={dark(n, 66)} /><P d="M0-48L18 2H0Z" c={dark(n, 42)} /></g>
const Acacia = ({ n, x, y, s }: { n: number; x: number; y: number; s?: number }) => <g transform={at(x, y, s)}><P d="M-3 12L-1-26H3L4 12Z" c="#8f5b34" /><P d="M-28-24L-16-38L10-42L28-26L12-18H-16Z" c={dark(n, 55)} /><P d="M0-40L10-42L28-26L12-18H0Z" c={dark(n, 34)} /></g>
const Stone = ({ x, y, s }: { x: number; y: number; s?: number }) => <g transform={at(x, y, s)}><P d="M-16 6L-10-8L4-12L16-2L18 6Z" c="#fff" /><P d="M4-12L16-2L18 6H0Z" c="#d9cfe0" /></g>
const Flower = ({ x, y, c }: { x: number; y: number; c: string }) => <g transform={at(x, y)}><P d="M-.8 0H.8V9H-.8Z" c="#2f7a4d" /><P d="M0-6L5-1L0 4L-5-1Z" c={c} /><P d="M0-3L2-1L0 1L-2-1Z" c="#fff3c4" /></g>
const Hut = ({ x, y, roof }: { x: number; y: number; roof: [string, string] }) => <g transform={at(x, y)}><P d="M-22-20H22V12H-22Z" c="#fff3d6" /><P d="M4-20H22V12H4Z" c="#e3cfa2" /><P d="M-29-18L0-44L29-18Z" c={roof[0]} /><P d="M0-44L29-18H4Z" c={roof[1]} /><P d="M-12-8H-2V12H-12Z" c="#8f5b34" /></g>
const Goat = ({ x, y }: { x: number; y: number }) => <g transform={at(x, y, 1.5)}><path d="M-5-4v5M4-4v5" stroke="#8a7358" strokeWidth="1.8" /><P d="M-8-9L5-10L6-3L-7-3Z" c="#fffaf0" /><P d="M-7-5L6-6L6-3L-7-3Z" c="#ddd2bd" /><P d="M4-10L8-14L13-11L11-8L6-6Z" c="#a9825c" /><path d="M8-14L5-17" stroke="#6a4a2a" strokeWidth="1.4" /></g>
/** a camp: your hearts fill up here, and this is where you drop back to */
const Camp = ({ x, y }: { x: number; y: number }) => (
  <g transform={at(x, y)}>
    <P d="M-1-52H1.500V-30H-1Z" c="#6a4a2a" /><g className="hm-wave"><P d="M1.500-52L22-45L1.500-38Z" c="#f0483c" /></g>
    <P d="M0-36L34 10H-34Z" c="#fffaf0" /><P d="M0-36L34 10H8Z" c="#e0d0ae" /><P d="M0-20L10 10H-10Z" c="#4d3b52" />
    <path d="M0 0L-3.200-3.200A2.100 2.100 0 0 1 0-6A2.100 2.100 0 0 1 3.200-3.200Z" transform="translate(-20 6)" fill="#f0483c" />
    <text y="26" textAnchor="middle" className="hm-camp">Camp</text>
  </g>
)
const Star = ({ x, y, r }: { x: number; y: number; r: number }) => <path d={`M${x} ${y - r}l${r / 4} ${r * 0.75} ${r * 0.75} ${r / 4} ${-r * 0.75} ${r / 4} ${-r / 4} ${r * 0.75} ${-r / 4} ${-r * 0.75} ${-r * 0.75} ${-r / 4} ${r * 0.75} ${-r / 4}Z`} fill="#fff0b0" />

const Lock = () => <svg className="hm-lock" viewBox="0 0 20 20" width="14" height="14" aria-hidden="true"><path d="M6 9V6a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.4" /><rect x="4" y="9" width="12" height="9" rx="2.5" fill="currentColor" /></svg>
const Tick = () => <svg viewBox="0 0 20 20" width="15" height="15" aria-hidden="true"><path d="M4 10.500l4 4 8-9" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" /></svg>

/** One sheet of paper: its edge, the path down it, and what stands on it. */
function Sheet({ f, out }: { f: Floor; out: number }) {
  const { n } = f
  const side = sideOf(n)
  const edge = edgeOf(n, out)
  const top = `M${edge.map((p) => p.join(' ')).join('L')}`
  const d = `${top}V${SHEET}H${edge[0][0]}Z`
  const Tree = n >= 4 && n <= 6 ? Acacia : Pine
  /** across the strip, measured from the guardian's own side */
  const x = (v: number) => (side === 'left' ? v : W - v)
  const r = rng(n * 104729)
  const far: Pt[] = []
  for (let v = 34; v < out; v += 46 + r() * 60) far.push([-v, r()], [W + v, r()])
  return (
    <svg className="hm-sheet" viewBox={`${-out} 0 ${W + out * 2} ${SHEET}`} aria-hidden="true">
      {/* the shadow it throws on the sheet behind, then the paper and its cut edge */}
      <path d={d} transform="translate(0 -7)" fill="#1c1512" opacity=".07" /><path d={d} transform="translate(0 -3)" fill="#1c1512" opacity=".1" />
      <path d={d} fill={colour(n)} /><path d={top} fill="none" stroke="#fff" strokeOpacity=".3" strokeWidth="2.500" />
      <path d={n === 1 ? 'M90 24H128L184 70L294 112L364 210L300 302H170L262 206L220 118L140 74Z' : ROADS[side]} fill="#fff3d6" />
      {far.map(([v, k]) => (k < 0.72 ? <Tree key={v} n={n} x={v} y={heightAt(edge, v) + 14 + k * 50} s={0.7 + k * 0.5} /> : <Stone key={v} x={v} y={heightAt(edge, v) + 40} s={0.6} />))}
      {side !== 'top' && (
        <>
          <Tree n={n} x={x(360)} y={126} /><Tree n={n} x={x(328)} y={116} s={0.86} />
          {f.checkpoint ? <Camp x={x(62)} y={112} />
            : n === 1 ? <><Hut x={x(64)} y={116} roof={['#e4573d', '#b83c28']} /><Flower x={x(18)} y={122} c="#ff8fb3" /><Flower x={x(112)} y={128} c="#ffd23f" /><Flower x={x(104)} y={190} c="#ff8fb3" /><Flower x={x(30)} y={186} c="#ffd23f" /><Tree n={n} x={x(40)} y={262} /><Tree n={n} x={x(74)} y={278} s={0.8} /></>
            : n === 2 ? <><Tree n={n} x={x(30)} y={104} s={0.8} /><Flower x={x(66)} y={104} c="#fffaf0" /><Flower x={x(84)} y={122} c="#ff8fb3" /><Flower x={x(50)} y={128} c="#ffd23f" /></>
            : n === 3 ? <Hut x={x(62)} y={114} roof={['#4a7af2', '#2f56bd']} />
            : n === 5 ? <><Goat x={x(44)} y={104} /><Goat x={x(82)} y={124} /></>
            : n === 6 ? <><Tree n={n} x={x(40)} y={112} /><Stone x={x(80)} y={122} s={0.7} /></>
            : n === 8 ? <><Tree n={n} x={x(34)} y={110} s={0.9} /><Tree n={n} x={x(62)} y={122} s={0.7} /></>
            : <><Stone x={x(40)} y={104} /><Stone x={x(74)} y={118} s={0.6} /></>}
        </>
      )}
      {side === 'top' && <><Stone x={304} y={176} /><Stone x={338} y={196} s={0.6} /></>}
    </svg>
  )
}

export type FloorState = 'cleared' | 'current' | 'locked'

export interface MapClimb {
  at: number
  champ?: boolean
  got?: Record<string, true>
}

export function HillsMap({ floors, climb, me, wear, onPlay }: { floors: Floor[]; climb: MapClimb; me: OpsStyle; wear?: Wear; onPlay: (f: Floor) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const [wide, setWide] = useState(W)
  const [picked, setPicked] = useState<Floor | null>(null)

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWide(el.clientWidth || W)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const scale = Math.min(wide, WIDEST) / W
  // how far the hills run past the strip on each side (rounded up, so nothing shows at the edges)
  const out = Math.max(0, Math.ceil((wide / scale - W) / 20) * 10)

  const stateOf = (n: number): FloorState => (n < climb.at || (climb.champ && n < TOP) ? 'cleared' : n === climb.at ? 'current' : 'locked')

  // open the page at your hill (once the map has its size): jump straight there, no long scroll down from Ops
  const scrolled = useRef(false)
  useEffect(() => {
    if (scrolled.current) return
    const t = setTimeout(() => {
      const r = box.current?.querySelector<HTMLElement>('.hm-me')?.getBoundingClientRect()
      if (!r) return
      scrolled.current = true
      window.scrollTo({ top: window.scrollY + r.top - innerHeight * 0.55, behavior: 'instant' })
    }, 120)
    return () => clearTimeout(t)
  }, [climb.at, wide])

  const stars = useMemo(() => {
    const r = rng(4243)
    return Array.from({ length: Math.round((W + out * 2) / 42) }, (_, i) => ({ x: -out + (i + r()) * 42, y: 16 + r() * 200, r: 4 + r() * 5 })).filter((s) => s.x < 110 || s.x > 290 || s.y < 40)
  }, [out])

  /** guardians past the first few hills stay a mystery until you get there */
  const hiddenAt = (n: number) => stateOf(n) === 'locked' && n < TOP && n > 3

  return (
    <div className="hm" ref={box} style={{ '--u': `${scale}px`, height: HEIGHT * scale } as CSSProperties}>
      <svg className="hm-sky" style={{ left: '50%', width: (W + out * 2) * scale }} viewBox={`${-out} 0 ${W + out * 2} 460`} aria-hidden="true">
        <P d={`M195-60L${330 + out * 0.5} 60L${400 + out * 0.7} 240L${360 + out * 0.6} 460H${30 - out * 0.6}L${-10 - out * 0.7} 240L${60 - out * 0.5} 60Z`} c="#403a72" /><P d={`M195 50L${290 + out * 0.2} 100L${330 + out * 0.3} 230L300 460H90L${60 - out * 0.3} 230L${100 - out * 0.2} 100Z`} c="#51498a" />
        {stars.map((s) => <Star key={s.x} {...s} />)}
        <g transform="translate(62 116)"><P d="M-26 0L-18-19L0-26L18-19L26 0L18 19L0 26L-18 19Z" c="#fff0b0" /><P d="M0-26L18-19L26 0L18 19L0 26L8 0Z" c="#f3d27a" /></g>
      </svg>
      {[...floors].reverse().map((f) => {
        const { n } = f
        const st = stateOf(n)
        const side = sideOf(n)
        const boss = n === TOP
        const icon = ICONS[f.game]
        const open = () => setPicked(f)
        return (
          <section key={n} className={`hm-hill hm-hill--${st} hm-hill--${side}`} style={{ top: `calc(${yOf(n)} * var(--u))`, '--dark': dark(n, 20) } as CSSProperties}>
            {(n === 9 || n === 7 || n === 4) && (
              <svg className="hm-cloud" style={{ animationDelay: `${-n * 13}s` }} viewBox="0 0 100 46" aria-hidden="true"><P d="M0 40L10 22L30 18L42 4L64 6L74 20L92 24L100 40Z" c="#fffaf0" /><P d="M42 4L64 6L74 20L92 24L100 40H54L62 22Z" c="#eadff0" /></svg>
            )}
            <button type="button" className="hm-guard" onClick={open} aria-label={`Hill ${n}: ${boss ? 'Ops' : hiddenAt(n) ? 'a mystery guardian' : f.guardianName}, ${st === 'current' ? 'your hill' : st === 'cleared' ? 'beaten' : 'locked'}`}>
              <PaperFigure who={PAPER[f.guardian]} mood={st === 'cleared' ? 'sulk' : climb.champ ? 'sulk' : st === 'current' ? 'smug' : 'idle'} plain still={st !== 'current'} />
            </button>
            <Sheet f={f} out={out} />
            {st === 'current' && (
              <span className="hm-me">
                <PaperHead who={PAPER[me]} wear={wear} mood={climb.champ ? 'win' : 'idle'} size={42} />
                {climb.champ && <span className="hm-me__crown"><TowerCrown size={24} /></span>}
              </span>
            )}
            <div className="hm-tag">
              <button type="button" className={`hm-badge hm-badge--${st}`} tabIndex={-1} aria-hidden="true" onClick={open}>
                <b>{n}{st === 'cleared' ? <Tick /> : st === 'locked' ? <Lock /> : null}</b>
                {st !== 'current' && !boss && <span style={{ background: icon?.bg }}><svg viewBox="0 0 48 48" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">{icon?.art}</svg></span>}
              </button>
              {st === 'current' && <button type="button" className="soft-go hm-go" aria-label={boss ? undefined : `Play ${f.guardianName}`} onClick={() => onPlay(f)}>{boss ? (climb.champ ? 'Rematch' : 'Face Ops') : 'Play'}</button>}
            </div>
          </section>
        )
      })}

      {/* on the body, so the page's entrance animation can't move it */}
      {picked && createPortal(<HillSheet f={picked} st={stateOf(picked.n)} hidden={hiddenAt(picked.n)} paid={!!climb.got?.[picked.n]} champ={climb.champ} onPlay={() => onPlay(picked)} onClose={() => setPicked(null)} />, document.body)}
    </div>
  )
}

/** A hill's details: whose it is, what you play, the twist and the chips. */
function HillSheet({ f, st, hidden, paid, champ, onPlay, onClose }: { f: Floor; st: FloorState; hidden: boolean; paid: boolean; champ?: boolean; onPlay: () => void; onClose: () => void }) {
  const boss = f.n === TOP
  return (
    <div className="home tm-sheet-wrap" onClick={onClose}>
      <div className="tm-sheet" role="dialog" aria-label={`Hill ${f.n}`} onClick={(e) => e.stopPropagation()}>
        <div className="tm-sheet__face" style={hidden ? undefined : { background: PAPER[f.guardian].bg }}>{hidden ? <span className="tm-sheet__q">?</span> : <PaperHead who={PAPER[f.guardian]} mood={st === 'cleared' ? 'lose' : st === 'current' ? 'gotcha' : 'smug'} size={86} />}</div>
        <p className="tm-sheet__n">Hill {f.n}{f.checkpoint ? ' · camp' : ''}</p>
        <h2 className="tm-sheet__title">{boss ? 'Ops herself' : hidden ? 'Who’s up there?' : `${possessive(f.guardianName)} hill`}</h2>
        <p className="tm-sheet__line">
          {f.gameName} · {levelLabel(f.level)}
          {f.twists.length > 0 && ` · ${hidden ? 'with a twist' : twistLine(f)}`}
        </p>
        <p className={`tm-sheet__line${paid ? ' tm-sheet__line--paid' : ''}`}>
          <Chip v={f.reward >= 100 ? 100 : f.reward >= 25 ? 25 : 5} size={18} /> {paid ? `${f.reward} chips collected this season` : `${f.reward} chips the first time`}
        </p>
        {st === 'current' ? (
          <button type="button" className="soft-go" onClick={onPlay}>
            {boss ? (champ ? 'Rematch Ops' : 'Face Ops') : `Play ${f.guardianName}`}
          </button>
        ) : (
          <p className="tm-sheet__line">{st === 'cleared' ? 'Beaten this season.' : 'Beat the hills before it to get here.'}</p>
        )}
      </div>
    </div>
  )
}
