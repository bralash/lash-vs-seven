import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties } from 'react'
import { asLook, type OpsMood, type OpsStyle } from '../components/OpsFace'
import { PotArt } from '../components/faces/anansops'
import { CapArt, ChalkboardArt } from '../components/faces/addod'
import { GoldenStoolArt, WarriorArt } from '../components/faces/asantewops'
import { BAT_PATH, SignalArt } from '../components/faces/batops'
import { TrotroArt } from '../components/faces/trotrops'
import { GoalArt } from '../components/faces/goat'
import { FistArt } from '../components/faces/hulkops'
import { TruckArt } from '../components/faces/opstimus'
import { WebArt } from '../components/faces/spidops'
import { GauntletArt } from '../components/faces/thanops'
import { PAPER } from '../components/crew/paper'
import { PaperFigure, PaperHead } from '../components/crew/paper/kit'
import { asWear, type Wear } from '../components/faces/wardrobe'
import { Portal } from '../components/Portal'
import { useSound } from '../lib/sound'
import { KEYS, load, save } from '../lib/storage'
import type { Room } from '../lobby/rooms'
import type { OpsSense } from './bot'
import { ItemArt, throwsIn, type Item } from './Throws'
import { BurstArt, CanisterArt, CubeArt, PuffArt, RocketFistArt } from './ultArt'
import { cueSecond, isSecond, Second, SECOND_OF, SECONDS, type Ult2 } from './ultSeconds'

/*
 * Ultimates: win a game in the match (a round of Spar, a game of a best-of-3; in a one-game match,
 * the match itself) and the meter under your character fills and glows. Tap your own face to fire it at
 * everyone else: a 2–3 second show on every phone, picked by the face you wear. Kratops' Spartan
 * Rage slams his axe into the middle of the screen and cracks it; Thanops' Snap lights the six
 * stones and dusts half the board, which then puts itself back; Spidops' Thwip shoots a web from
 * his card and nets the whole board; Opstimus turns into his truck and roars across the board,
 * horn blaring, leaving tyre tracks; Hulkops' Smash brings a giant fist down on the board, which jumps
 * and shakes with a shockwave; Ghops drops a Smoke Screen: a canister clinks onto the board, smoke
 * swallows it, and he steps out behind your card; Anansops spins his Web of Tales: threads tie up the board from its corners, then
 * the pot of all the world's wisdom tips over it and pours out gold; Trotrops' Kwaaa!: his trotro
 * screeches onto the board, skids to a stop while the mate calls the stops, and pulls off in a cloud
 * of dust; Batops' Night Fall: the lights go out, the bat-signal sweeps onto the board and a swarm of
 * bats flies across before the lights come back; Yaa Asantewops' War of the Golden Stool: the war drums
 * beat, the Golden Stool rises over the board in a blaze of gold and her warriors charge across
 * beneath it; Addo D's Free SHS: the school bell rings, a chalkboard drops over the board with FREE
 * SHS chalked on it, and graduation caps fly up all round; GOAT's Golazo: a goal goes up over the board with your
 * rival in it, the ball weaves across from his card and bends into the top corner while they dive the
 * wrong way, the crowd goes up, and he lifts his World Cup. Die's High Roller: a giant die tumbles onto the
 * board, stops on a six, everything jumps, and it rolls away; Cyclops' Laser Stare burns a line back and forth
 * across the board from her eye; Bot's Rocket Fist flies off her card, loops round the board and punches it.
 * Ops' own face fizzes the screen into static. Everyone has a second one too (ultSeconds.tsx), and the
 * two take turns: your first win charges the first, your next win the second. Looks only: the game underneath never changes and taps go straight through. One
 * use per win. Online it rides the reactions channel (k = 'ult', or 'ult2' for the second one); anyone can mute incoming ones.
 */

type Ult1 = 'rage' | 'snap' | 'thwip' | 'rollout' | 'smash' | 'smoke' | 'tales' | 'kwaa' | 'nightfall' | 'asante' | 'freeshs' | 'golazo' | 'highroller' | 'stare' | 'rocketfist' | 'static'
export type Ult = Ult1 | Ult2
const of = <T,>(f: (u: Ult2) => T) => Object.fromEntries((Object.keys(SECONDS) as Ult2[]).map((u) => [u, f(u)])) as Record<Ult2, T>
export const ULTS: Record<Ult, { name: string; said: string }> = {
  ...SECONDS,
  rage: { name: 'Spartan Rage', said: 'BOY.' },
  snap: { name: 'The Snap', said: 'Perfectly balanced.' },
  thwip: { name: 'Thwip', said: 'Thwip! Gotcha.' },
  rollout: { name: 'Roll Out', said: 'Opsbots, roll out!' },
  smash: { name: 'Hulk Smash', said: 'HULK SMASH!' },
  smoke: { name: 'Smoke Screen', said: 'Behind you.' },
  tales: { name: 'Web of Tales', said: 'Ananse wins again.' },
  kwaa: { name: 'Kwaaa!', said: 'Circle! Circle! Everybody down!' },
  nightfall: { name: 'Night Fall', said: 'I’m Batops.' },
  asante: { name: 'War of the Golden Stool', said: 'Then we women will fight!' },
  freeshs: { name: 'Free SHS', said: 'The battle is the Lord’s!' },
  golazo: { name: 'Golazo', said: 'GOOOAL!' },
  highroller: { name: 'High Roller', said: 'Six! Pay up.' },
  stare: { name: 'Laser Stare', said: 'Don’t blink.' },
  rocketfist: { name: 'Rocket Fist', said: 'Special delivery.' },
  static: { name: 'Static', said: 'Bzzt.' },
}
const firstOf = (look: string | null | undefined): Ult1 => (look === 'warrior' ? 'rage' : look === 'titan' ? 'snap' : look === 'spider' ? 'thwip' : look === 'prime' ? 'rollout' : look === 'brute' ? 'smash' : look === 'ghost' ? 'smoke' : look === 'anansi' ? 'tales' : look === 'trotro' ? 'kwaa' : look === 'bat' ? 'nightfall' : look === 'queen' ? 'asante' : look === 'addo' ? 'freeshs' : look === 'goat' ? 'golazo' : look === 'die' ? 'highroller' : look === 'cyclops' ? 'stare' : look === 'bot' ? 'rocketfist' : 'static')
export const ultOf = (look: string | null | undefined, second = false): Ult => (second ? SECOND_OF[asLook(look) ?? 'screen'] : firstOf(look))

/** how long each show runs, and when it lands (the hit on the faces, the shake, the dust) */
const SHOW_MS: Record<Ult, number> = { ...of((u) => SECONDS[u].ms), rage: 2700, snap: 3300, thwip: 2600, rollout: 2800, smash: 2900, smoke: 3400, tales: 3100, kwaa: 3200, nightfall: 3300, asante: 3400, freeshs: 3200, golazo: 4800, highroller: 2900, stare: 2900, rocketfist: 2700, static: 1700 }
const IMPACT_MS: Record<Ult, number> = { ...of((u) => SECONDS[u].hit), rage: 420, snap: 1400, thwip: 520, rollout: 750, smash: 800, smoke: 1800, tales: 1500, kwaa: 700, nightfall: 1300, asante: 1100, freeshs: 900, golazo: 1500, highroller: 950, stare: 600, rocketfist: 1250, static: 150 }
/** Laser Stare: how long the beam burns */
const STARE_MS = 1400
/** what the faces it lands on wear, like a throw */
const MARK: Record<Ult, Item | null> = { ...of((u) => SECONDS[u].mark), rage: 'axe', snap: 'stone', thwip: 'web', rollout: null, smash: 'rubble', smoke: 'flash', tales: 'web', kwaa: 'coins', nightfall: 'batarang', asante: 'stool', freeshs: 'book', golazo: 'ball', highroller: null, stare: null, rocketfist: null, static: null }
/** the firing card's face while it plays */
export const FIRE_MOOD: Record<Ult, OpsMood> = { ...of((u) => SECONDS[u].mood), rage: 'angry', snap: 'sorry', thwip: 'gotcha', rollout: 'gotcha', smash: 'angry', smoke: 'smug', tales: 'smug', kwaa: 'hello', nightfall: 'smug', asante: 'gotcha', freeshs: 'gotcha', golazo: 'win', highroller: 'win', stare: 'angry', rocketfist: 'gotcha', static: 'gotcha' }

interface Show {
  n: number
  ult: Ult
  from: string
  who: string
  /** fired on this phone */
  mine: boolean
  /** this phone turned incoming ultimates off: just the chip */
  quiet: boolean
}

/* ── one store for the page ── */

let scope = ''
let on = false
let muted = load(KEYS.ults) === 'off'
const charged = new Set<string>()
/** whose next one is their second: kept from match to match, so a run of one-game matches takes turns too */
const second = new Set<string>()
const firing = new Map<string, Ult>()
const struck = new Map<string, { n: number; item: Item }>()
let show: Show | null = null
let firer: { me: string | null; deliver: (second: boolean) => void } | null = null
let nextN = 0
let version = 0
const listeners = new Set<() => void>()
const notify = () => {
  version++
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
const useVersion = () => useSyncExternalStore(subscribe, () => version)
const heard = new Set<(from: string) => void>()
/** Hear every ultimate fired (Ops answers yours). */
export function onUnleash(f: (from: string) => void) {
  heard.add(f)
  return () => void heard.delete(f)
}

function setMuted(m: boolean) {
  muted = m
  save(KEYS.ults, m ? 'off' : null)
  notify()
}

function faceEl(id: string): HTMLElement | null {
  for (const el of document.querySelectorAll<HTMLElement>(`[data-ops-face="${CSS.escape(id)}"]`)) if (el.getBoundingClientRect().width > 0) return el
  return null
}

/**
 * Fills the meter of whoever wins a game in this match. Mounted by the match's room (online, pass &
 * play and against Ops); games without a sense, and the race games Word Hunt and Sudoku, have no ultimates.
 */
export function useUltEarn(room: Room, sense: OpsSense | undefined) {
  const live = !!sense && throwsIn(room.game)
  const key = `${room.game}:${room.code}:${room.createdAt}`
  useEffect(() => {
    if (scope !== key) {
      scope = key
      charged.clear()
      firing.clear()
      struck.clear()
    }
    on = live
    notify()
    return () => {
      on = false
      notify()
    }
  }, [key, live])

  const end = live && room.state ? sense!.ended(room.state) : null
  const winner = end && end.winner >= 0 ? (end.by ?? Object.entries(room.players ?? {}).find(([, p]) => p.seat === end.winner)?.[0]) : undefined
  const tag = end ? (end.tag ?? 'end') : null
  const seen = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    const was = seen.current
    seen.current = tag
    // only a game seen ending (not one that had already ended when this phone arrived)
    if (was !== undefined && tag && tag !== was && winner && !charged.has(winner)) {
      charged.add(winner)
      notify()
    }
  }, [tag, winner])
}

/** useUltEarn as a component, for screens that return early. */
export function UltEarn({ room, sense }: { room: Room; sense: OpsSense | undefined }) {
  useUltEarn(room, sense)
  return null
}

/** For a score card: is this player's ultimate on, charged, playing; and a way to fire it from this phone. */
export function useUlt(id: string | undefined) {
  useVersion()
  if (!id || !on) return null
  const ready = charged.has(id)
  const f = firer
  return {
    charged: ready,
    /** the next one is their second */
    second: second.has(id),
    firing: firing.get(id) ?? null,
    fire: ready && f && (f.me === id || f.me === null) && !show ? () => f.deliver(unleash(id, true)) : null,
  }
}

/** What an ultimate left on this face, if anything (it wears it like a throw). */
export function useStruck(id: string | undefined) {
  useVersion()
  return id ? struck.get(id) : undefined
}

/** It lands: everyone else's face wears what it left. */
function strike({ n, ult, from }: Show) {
  const item = MARK[ult]
  if (!item) return
  const targets = new Set([...document.querySelectorAll<HTMLElement>('[data-ops-face]')].map((e) => e.dataset.opsFace!).filter((t) => t !== from))
  for (const t of targets) struck.set(t, { n, item })
  notify()
}

/**
 * Play one: fired on this phone (`mine`), or heard from another (online) or Ops. `which`: whether it's their second,
 * when the phone that fired it says; otherwise it's whichever is next. Tells you which it was.
 */
export function unleash(from: string, mine: boolean, which = second.has(from)): boolean {
  charged.delete(from)
  if (which) second.delete(from)
  else second.add(from)
  const el = faceEl(from)
  const ult = ultOf(el?.dataset.opsLook, which)
  const n = ++nextN
  // pass & play shares one screen, so there's nobody to mute it for
  const quiet = !mine && muted && firer?.me !== null
  show = { n, ult, from, who: el?.dataset.opsName ?? 'Someone', mine, quiet }
  firing.set(from, ult)
  notify()
  heard.forEach((f) => f(from))
  setTimeout(() => {
    if (show?.n === n) show = null
    if (firing.get(from) === ult) firing.delete(from)
    for (const [t, s] of struck) if (s.n === n) struck.delete(t)
    notify()
  }, SHOW_MS[ult])
  return which
}

/**
 * Turns ultimates on for the screen it's mounted in, next to the ThrowLayer. `me`: whose card can
 * fire from this phone (null in pass & play: any charged card); `deliver` tells the others.
 */
export function UltLayer({ me, deliver }: { me: string | null; deliver?: (second: boolean) => void }) {
  useVersion()
  const send = useRef(deliver)
  send.current = deliver
  useEffect(() => {
    const mine = { me, deliver: (second: boolean) => send.current?.(second) }
    firer = mine
    notify()
    return () => {
      if (firer === mine) firer = null
      show = null
      notify()
    }
  }, [me])
  const s = show
  if (!s) return null
  return (
    <Portal>
      {!s.quiet && <Play key={s.n} s={s} />}
      {!s.mine && me !== null && <Chip key={`c${s.n}`} s={s} />}
    </Portal>
  )
}

/** Who fired what, on the other phones, with the switch to turn them off. */
function Chip({ s }: { s: Show }) {
  useVersion()
  return (
    <div className="ult__chip" role="status">
      <span>
        <b>{s.who}</b> used {ULTS[s.ult].name}
      </span>
      <button type="button" onClick={() => setMuted(!muted)}>
        {muted ? 'Show ultimates' : 'Mute ultimates'}
      </button>
    </div>
  )
}

/* ── the shows ── */

/** games where the clock or the ball keeps running: nothing may turn the board over or hide all of it */
const LIVE = new Set(['anagram', 'pong', 'ampe', 'shootout', 'throwback'])

const visible = (els: HTMLCollection | Element[]) =>
  [...els].filter((k) => {
    const r = k.getBoundingClientRect()
    return r.width > 4 && r.height > 4
  })

/** an element's pieces: its children, or, when those are rows (or columns) of the same kind, theirs */
function piecesOf(el: Element): Element[] {
  const kids = visible(el.children)
  const kind = kids[0]?.getAttribute('class')
  if (kids.length >= 2 && kids.every((k) => k.getAttribute('class') === kind && k.children.length >= 2)) {
    const flat = kids.flatMap((k) => visible(k.children))
    if (flat.length > kids.length) return flat
  }
  return kids
}

/**
 * The board, as best we can tell without asking each game: the element on the page with the most
 * pieces (cells, pits, cards, tiles), leaving out the score cards and the top bar. A game can point
 * at its own with data-ult-board.
 */
function findBoard(): { board: Element; pieces: Element[] } | null {
  const marked = document.querySelector('[data-ult-board]')
  if (marked) return { board: marked, pieces: piecesOf(marked) }
  const root = document.querySelector('main') ?? document.body
  let best: { board: Element; pieces: Element[] } | null = null
  for (const el of root.querySelectorAll('*')) {
    if (el.children.length < 2 || el.closest('.mt-score, .end-stage, .topbar, .react, .throw, .ult, .mt-banner, button')) continue
    const pieces = piecesOf(el)
    if (pieces.length >= 4 && pieces.length > (best?.pieces.length ?? 0)) best = { board: el, pieces }
  }
  return best
}

const shuffle = <T,>(xs: T[]) => {
  const a = [...xs]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

export interface Spot {
  x: number
  y: number
}
export interface Geo {
  /** where it lands: the middle of the board, or of the screen */
  at: Spot
  /** the firing card's face, if it's on screen */
  from: Spot | null
  /** Snap: the half of the board turning to dust, and the specks they shed */
  bits: { x: number; y: number; d: number; c: string }[]
  /** Thwip: how wide the net is (a bit wider than the board) */
  span: number
  /** Golazo: how wide the goal is, and who's in it */
  goal: number
  keeper: OpsStyle
  /** what the character firing it has on */
  wear: Wear
  /** Smoke Screen: everyone else's face, to step out behind */
  rivals: (Spot & { size: number; side: 1 | -1; face: Spot })[]
}

const centre = (r: DOMRect): Spot => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/** the part of a box that's on screen (a board scrolled half away lands in its visible half) */
function onScreen(r: DOMRect): DOMRect | null {
  const left = Math.max(r.left, 0)
  const top = Math.max(r.top, 0)
  const w = Math.min(r.right, innerWidth) - left
  const h = Math.min(r.bottom, innerHeight) - top
  return w > 40 && h > 40 ? new DOMRect(left, top, w, h) : null
}

/** a result is up (every game's score screen has the result actions): the board's no longer the point */
const resultUp = () => [...document.querySelectorAll('.mt-result-actions')].some((el) => el.getBoundingClientRect().height > 0)

function Play({ s }: { s: Show }) {
  const { play } = useSound()
  const [geo, setGeo] = useState<Geo | null>(null)
  const axe = useRef<HTMLSpanElement>(null)
  const ball = useRef<HTMLSpanElement>(null)
  /** what happens when, counted from when the show is first on screen */
  const cues = useRef<[number, () => void][]>([])
  /** Hulk Smash: what the fist does when it gets there */
  const land = useRef<(() => void) | null>(null)

  useLayoutEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
    const found = findBoard()
    // on the score screen, the middle of the screen; mid-game, the middle of the board's visible part
    const shown = found ? onScreen(found.board.getBoundingClientRect()) : null
    const br = resultUp() ? null : shown
    const at = br ? centre(br) : { x: innerWidth / 2, y: innerHeight / 2 }
    const fe = faceEl(s.from)
    const from = fe ? centre(fe.getBoundingClientRect()) : null
    cues.current = []
    const later = (ms: number, f: () => void) => cues.current.push([ms, f])
    if (s.ult !== 'smash') later(IMPACT_MS[s.ult], () => strike(s))
    const app = document.getElementById('root')
    let bits: Geo['bits'] = []
    let dusted: Element[] = []
    let undo: (() => void) | undefined

    // the other phones' seconds, and ours (ultSeconds.tsx)
    if (isSecond(s.ult)) undo = cueSecond(s.ult, { play, later, app: calm ? null : app, at, pieces: calm ? [] : found?.pieces ?? [], live: LIVE.has(scope.split(':')[0]) })

    if (s.ult === 'rage') {
      play('whoosh')
      later(IMPACT_MS.rage, () => {
        play('boom')
        navigator.vibrate?.([80, 40, 120])
        if (!calm) app?.animate([{ translate: '0 0' }, { translate: '-9px 5px' }, { translate: '8px -6px' }, { translate: '-6px 3px' }, { translate: '4px -2px' }, { translate: '0 0' }], { duration: 480, easing: 'ease-out' })
      })
    }
    if (s.ult === 'snap') {
      // half the board, picked at random
      const kids = found?.pieces ?? []
      dusted = shuffle(kids).slice(0, Math.floor(kids.length / 2))
      bits = dusted.slice(0, 40).flatMap((k) => {
        const r = k.getBoundingClientRect()
        return [0, 1, 2].map((i) => ({ x: r.left + Math.random() * r.width, y: r.top + Math.random() * r.height, d: i * 70 + Math.random() * 200, c: i % 2 ? '#8a7f6e' : '#b9ad98' }))
      })
      // the stones light one by one, then the snap
      for (let i = 0; i < 6; i++) later(320 + i * 150, () => play(i === 5 ? 'find' : 'tick'))
      later(IMPACT_MS.snap, () => {
        play('snap')
        navigator.vibrate?.(60)
        for (const k of dusted) {
          ;(k as HTMLElement).style.setProperty('--ult-d', `${Math.round(Math.random() * 300)}ms`)
          k.classList.add('ult-dust')
        }
      })
      later(SHOW_MS.snap - 200, () => dusted.forEach((k) => k.classList.remove('ult-dust')))
    }
    if (s.ult === 'thwip') {
      play('thwip')
      later(IMPACT_MS.thwip, () => {
        play('splat')
        navigator.vibrate?.(40)
      })
    }
    if (s.ult === 'rollout') {
      play('horn')
      // the shake as he thunders past the middle
      later(IMPACT_MS.rollout, () => {
        play('boom')
        navigator.vibrate?.([60, 30, 60])
        if (!calm) app?.animate([{ translate: '0 0' }, { translate: '0 4px' }, { translate: '0 -3px' }, { translate: '0 2px' }, { translate: '0 0' }], { duration: 420, easing: 'ease-out' })
      })
    }
    if (s.ult === 'smash') {
      play('whoosh')
      // every piece of the board jumps when the fist lands, then settles
      const pieces = found?.pieces ?? []
      const hit = () => {
        if (land.current !== hit) return
        land.current = null
        strike(s)
        play('boom')
        navigator.vibrate?.([120, 40, 160])
        if (!calm) {
          app?.animate([{ translate: '0 0' }, { translate: '0 12px' }, { translate: '-6px -8px' }, { translate: '5px 5px' }, { translate: '-3px -2px' }, { translate: '0 0' }], { duration: 560, easing: 'ease-out' })
          for (const k of pieces) {
            ;(k as HTMLElement).style.setProperty('--ult-d', `${Math.round(Math.random() * 120)}ms`)
            k.classList.add('ult-jump')
          }
        }
      }
      // the fist says when it has landed; the clock only stands in where it isn't drawn (reduced motion)
      land.current = hit
      later(IMPACT_MS.smash + (calm ? 0 : 500), hit)
      later(IMPACT_MS.smash + 1400, () => pieces.forEach((k) => k.classList.remove('ult-jump')))
      dusted = pieces
    }
    if (s.ult === 'smoke') {
      // the canister bounces twice and hisses, then he's there
      ;[360, 620].forEach((ms) => later(ms, () => play('clink')))
      later(720, () => play('net'))
      later(IMPACT_MS.smoke, () => {
        play('slap')
        navigator.vibrate?.([40, 60, 90])
      })
    }
    if (s.ult === 'highroller' || s.ult === 'rocketfist') {
      // it lands: a thump, and every piece of the board jumps
      const pieces = found?.pieces ?? []
      const hit = IMPACT_MS[s.ult]
      play('whoosh')
      if (s.ult === 'highroller') [260, 520, 760].forEach((ms) => later(ms, () => play('woodMove')))
      else later(500, () => play('whoosh'))
      later(hit, () => {
        play('boom')
        navigator.vibrate?.([90, 40, 110])
        if (calm) return
        app?.animate([{ translate: '0 0' }, { translate: '6px 9px' }, { translate: '-5px -6px' }, { translate: '3px 3px' }, { translate: '0 0' }], { duration: 460, easing: 'ease-out' })
        for (const k of pieces) {
          ;(k as HTMLElement).style.setProperty('--ult-d', `${Math.round(Math.random() * 120)}ms`)
          k.classList.add('ult-jump')
        }
      })
      if (s.ult === 'highroller') later(hit + 200, () => play('findBig')), later(2250, () => play('whoosh'))
      later(hit + 900, () => pieces.forEach((k) => k.classList.remove('ult-jump')))
      dusted = pieces
    }
    if (s.ult === 'stare') {
      // her eye charges, then burns
      ;[0, 180, 360].forEach((ms) => later(ms, () => play('light')))
      for (let i = 0; i < 6; i++) later(IMPACT_MS.stare + i * 230, () => play('buzz'))
      later(IMPACT_MS.stare, () => navigator.vibrate?.([40, 30, 40, 30, 40, 30, 40]))
    }
    if (s.ult === 'tales') {
      // the threads shoot in from the corners, then the pot tips and the gold pours with a tinkle
      play('thwip')
      later(350, () => play('thwip'))
      later(IMPACT_MS.tales, () => {
        play('find')
        navigator.vibrate?.(40)
      })
      for (let i = 0; i < 4; i++) later(IMPACT_MS.tales + 120 + i * 140, () => play('clink'))
    }
    if (s.ult === 'kwaa') {
      // the screech as it skids in, a thump as it stops on the board, two toots, and off
      play('whoosh')
      later(IMPACT_MS.kwaa, () => {
        play('boom')
        navigator.vibrate?.(50)
        if (!calm) app?.animate([{ translate: '0 0' }, { translate: '5px 2px' }, { translate: '-3px 0' }, { translate: '0 0' }], { duration: 320, easing: 'ease-out' })
      })
      later(IMPACT_MS.kwaa + 250, () => play('horn'))
      later(IMPACT_MS.kwaa + 650, () => play('horn'))
      later(2300, () => play('whoosh'))
    }
    if (s.ult === 'nightfall') {
      // the lights go out, the signal thuds on over the board, the bats rush past
      play('whoosh')
      later(IMPACT_MS.nightfall, () => {
        play('boom')
        navigator.vibrate?.(60)
      })
      later(IMPACT_MS.nightfall + 300, () => play('whoosh'))
    }
    if (s.ult === 'asante') {
      // the war drums: two slow beats, three quick, then the stool lands; the warriors run past
      ;[0, 320, 640, 800, 960].forEach((ms) => later(ms, () => play('boom')))
      later(IMPACT_MS.asante, () => {
        play('find')
        navigator.vibrate?.(60)
      })
      later(1700, () => play('whoosh'))
    }
    if (s.ult === 'freeshs') {
      // the school bell, the board thuds down, the caps fly
      for (let i = 0; i < 6; i++) later(i * 90, () => play('ping'))
      later(IMPACT_MS.freeshs, () => {
        play('boom')
        navigator.vibrate?.(50)
      })
      later(1500, () => play('start'))
    }
    if (s.ult === 'golazo') {
      // the whistle, three touches on the way, the shot, then the net and the crowd
      play('whistle')
      ;[420, 680, 940].forEach((ms) => later(ms, () => play('tap')))
      later(IMPACT_MS.golazo - 330, () => play('kick'))
      later(IMPACT_MS.golazo, () => {
        play('net')
        play('roar')
        navigator.vibrate?.([60, 40, 120])
      })
      // and the cup
      later(2750, () => play('findBig'))
      later(3000, () => play('roar'))
    }
    if (s.ult === 'static') {
      play('buzz')
      navigator.vibrate?.([30, 30, 30, 30, 30])
      if (!calm) app?.classList.add('ult-glitch')
      later(1000, () => app?.classList.remove('ult-glitch'))
    }
    const span = Math.min(Math.max(br ? Math.max(br.width, br.height) * 1.15 : Math.min(innerWidth, innerHeight) * 0.85, 220), Math.max(innerWidth, innerHeight) * 1.1)
    const rivals = [...new Map([...document.querySelectorAll<HTMLElement>('[data-ops-face]')].map((e) => [e.dataset.opsFace, e] as const).filter(([id, e]) => id !== s.from && e.getBoundingClientRect().width > 0)).values()].map((e) => {
      const r = e.getBoundingClientRect()
      const size = Math.max(r.width * 1.15, 52)
      const c = centre(r)
      // over the shoulder away from their name (the rest of their card), if there's room
      let card: Element | null = e.parentElement
      while (card && card.getBoundingClientRect().width < r.width * 2.2) card = card.parentElement
      const out = card && centre(card.getBoundingClientRect()).x < c.x ? 1 : -1
      const reach = c.x + out * (r.width * 0.75 + size / 2)
      const side = reach > 4 && reach < innerWidth - 4 ? out : -out
      return { x: c.x + side * r.width * 0.75, y: Math.max(c.y - r.height * 0.15, size / 2 + 4), size, side, face: c } as Geo['rivals'][number]
    })
    const other = [...document.querySelectorAll<HTMLElement>('[data-ops-face]')].find((e) => e.dataset.opsFace !== s.from)
    setGeo({ at, from, bits, span, goal: Math.min(Math.max(span * 0.95, 200), 320, innerWidth - 32, innerHeight * 0.75), keeper: asLook(other?.dataset.opsLook) ?? 'bot', wear: asWear(fe?.dataset.opsWear), rivals })

    return () => {
      land.current = null
      undo?.()
      app?.classList.remove('ult-glitch')
      dusted.forEach((k) => k.classList.remove('ult-dust', 'ult-jump'))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // The clock starts once the show is on screen, as its animations do: a phone busy with a 3D board can take a
  // while over that first picture, and the shake and the hits on the faces used to come before what caused them.
  useLayoutEffect(() => {
    if (!geo) return
    const timers: ReturnType<typeof setTimeout>[] = []
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        for (const [ms, f] of cues.current) timers.push(setTimeout(f, ms))
      })
    })
    return () => {
      cancelAnimationFrame(raf)
      timers.forEach(clearTimeout)
    }
  }, [geo])

  // the axe: out of his card, spinning, into the middle of the screen; and home again at the end
  useLayoutEffect(() => {
    if (!geo || s.ult !== 'rage' || !axe.current) return
    const { at, from } = geo
    const o = from ?? { x: at.x, y: innerHeight + 80 }
    const pos = (p: Spot, rot: number, sc: number) => ({ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${rot}deg) scale(${sc})` })
    const el = axe.current
    const a = el.animate([pos(o, 0, 0.3), pos(at, 1060, 1.15), pos(at, 1060 - 8, 1)], { duration: IMPACT_MS.rage + 120, easing: 'cubic-bezier(.5,0,.9,.6)', fill: 'forwards' })
    const back = setTimeout(() => el.animate([pos(at, 1052, 1), pos(o, 0, 0.3)], { duration: 420, easing: 'ease-in', fill: 'forwards' }), SHOW_MS.rage - 480)
    return () => {
      a.cancel()
      clearTimeout(back)
    }
  }, [geo, s.ult])

  // the ball: weaves from his card down to the edge of the box, then bends into the top corner and drops in the net
  useLayoutEffect(() => {
    if (!geo || s.ult !== 'golazo' || !ball.current) return
    const { at, goal } = geo
    const o = geo.from ?? { x: at.x, y: -40 }
    const spot = { x: at.x - goal * 0.3, y: Math.min(at.y + goal * 0.42, innerHeight - 24) }
    const top = { x: at.x + goal * 0.37, y: at.y - goal * 0.17 }
    const total = IMPACT_MS.golazo - 200 + 420
    const shot = (IMPACT_MS.golazo - 200 - 330) / total
    const net = (IMPACT_MS.golazo - 200) / total
    const pos = (x: number, y: number, rot: number, sc: number, offset: number) => ({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${rot}deg) scale(${sc})`, offset })
    const len = Math.hypot(spot.x - o.x, spot.y - o.y) || 1
    const sway = Math.min(46, len * 0.2)
    const run = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24
      const k = Math.sin(t * Math.PI * 3) * sway
      return pos(o.x + (spot.x - o.x) * t - ((spot.y - o.y) / len) * k, o.y + (spot.y - o.y) * t + ((spot.x - o.x) / len) * k, t * 900, 0.75 + t * 0.45, t * shot)
    })
    const bend = Array.from({ length: 10 }, (_, i) => {
      const t = (i + 1) / 10
      // out wide first, then it comes back
      const cx = at.x + goal * 0.62
      const cy = at.y + goal * 0.1
      const q = (a: number, b: number, c: number) => (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c
      return pos(q(spot.x, cx, top.x), q(spot.y, cy, top.y), 900 + t * 700, 1.2 - t * 0.45, shot + (net - shot) * t)
    })
    const a = ball.current.animate([...run, ...bend, pos(top.x + 4, top.y + goal * 0.32, 1720, 0.75, 1)], { duration: total, delay: 200, easing: 'linear', fill: 'both' })
    return () => a.cancel()
  }, [geo, s.ult])

  // the fist: out of her card, spiralling in round the board, nose first, into the middle of it
  useLayoutEffect(() => {
    if (!geo || s.ult !== 'rocketfist' || !ball.current) return
    const { at } = geo
    const o = geo.from ?? { x: at.x, y: innerHeight + 60 }
    const d = Math.max(Math.hypot(o.x - at.x, o.y - at.y), 120)
    const a0 = Math.atan2(o.y - at.y, o.x - at.x)
    const spot = (t: number): Spot => {
      const near = Math.min(1, t * 4)
      const r = (most: number) => (d + (Math.min(d, most) - d) * near) * (1 - t)
      const a = a0 + t * Math.PI * 2.5
      return { x: at.x + Math.cos(a) * r(innerWidth * 0.42), y: at.y + Math.sin(a) * r(innerHeight * 0.4) }
    }
    let turn = 0
    const steps = Array.from({ length: 41 }, (_, i) => {
      const t = i / 40
      const p = spot(t)
      const q = i < 40 ? spot(Math.min(t + 0.02, 1)) : p
      if (i < 40) {
        const want = (Math.atan2(q.y - p.y, q.x - p.x) * 180) / Math.PI
        turn += ((((want - turn) % 360) + 540) % 360) - 180
      }
      return { transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${0.45 + t * 0.85})` }
    })
    const a = ball.current.animate(steps, { duration: IMPACT_MS.rocketfist - 150, delay: 150, easing: 'cubic-bezier(.4,.1,.8,.8)', fill: 'both' })
    return () => a.cancel()
  }, [geo, s.ult])

  // the stare: the beam's far end runs back and forth over the board, the scorch drawn right behind it
  const scorch = useMemo(() => {
    if (!geo || s.ult !== 'stare') return null
    const w = Math.min(geo.span * 0.76, innerWidth - 40)
    const h = Math.min(geo.span * 0.6, innerHeight * 0.5)
    return [[-0.5, -0.5], [0.5, -0.24], [-0.46, 0.04], [0.5, 0.3]].map(([x, y]) => ({ x: geo.at.x + x * w, y: geo.at.y + y * h }))
  }, [geo, s.ult])
  useLayoutEffect(() => {
    if (!geo || !scorch || !axe.current || !ball.current) return
    const o = geo.from ?? { x: geo.at.x, y: -20 }
    const legs = scorch.slice(1).map((p, i) => Math.hypot(p.x - scorch[i].x, p.y - scorch[i].y))
    const all = legs.reduce((a, b) => a + b, 0)
    const spots = Array.from({ length: 49 }, (_, i) => {
      let left = (i / 48) * all
      let k = 0
      while (k < legs.length - 1 && left > legs[k]) left -= legs[k++]
      const t = Math.min(1, left / legs[k])
      return { x: scorch[k].x + (scorch[k + 1].x - scorch[k].x) * t, y: scorch[k].y + (scorch[k + 1].y - scorch[k].y) * t }
    })
    const run = { duration: STARE_MS, delay: IMPACT_MS.stare, easing: 'linear', fill: 'both' } as const
    const beam = axe.current.animate(spots.map((p) => ({ transform: `translate(${o.x}px, ${o.y}px) rotate(${Math.atan2(p.y - o.y, p.x - o.x)}rad) scaleX(${Math.hypot(p.x - o.x, p.y - o.y) / 100})` })), run)
    const spark = ball.current.animate(spots.map((p) => ({ transform: `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)` })), run)
    return () => {
      beam.cancel()
      spark.cancel()
    }
  }, [geo, scorch])

  const cracks = useMemo(() => crackPaths(), [])
  if (!geo) return null
  if (isSecond(s.ult)) return <Second ult={s.ult} geo={geo} live={LIVE.has(scope.split(':')[0])} by={`${s.mine ? 'You' : s.who} · ${ULTS[s.ult].name}`} />
  const vars = { '--x': `${geo.at.x}px`, '--y': `${geo.at.y}px`, '--ms': `${SHOW_MS[s.ult]}ms` } as CSSProperties
  const said = (
    <div className="ult__said">
      <span className="ult__by">
        {s.mine ? 'You' : s.who} · {ULTS[s.ult].name}
      </span>
      <strong>{ULTS[s.ult].said}</strong>
    </div>
  )

  return (
    <div className={`ult ult--${s.ult}`} style={vars} aria-hidden="true">
      {s.ult === 'rage' && (
        <>
          <div className="ult__flash" />
          <svg className="ult__crack" width="100%" height="100%">
            <g transform={`translate(${geo.at.x} ${geo.at.y})`}>
              {cracks.map((d, i) => (
                <g key={i} style={{ '--i': i } as CSSProperties}>
                  <path d={d} pathLength={1} stroke="var(--ink)" strokeWidth="5" />
                  <path d={d} pathLength={1} stroke="#fff" strokeWidth="1.5" />
                </g>
              ))}
            </g>
          </svg>
          <span ref={axe} className="ult__axe">
            <ItemArt item="axe" size={150} />
          </span>
        </>
      )}
      {s.ult === 'snap' && (
        <>
          <div className="ult__flash ult__flash--white" />
          {geo.bits.map((b, i) => (
            <span key={i} className="ult__speck" style={{ left: b.x, top: b.y, background: b.c, '--d': `${b.d}ms` } as CSSProperties} />
          ))}
          <span className="ult__gauntlet">
            <GauntletArt size={150} />
          </span>
        </>
      )}
      {s.ult === 'thwip' && (
        <>
          {/* the strand: out of his card to the middle of the board (from below if his card's off screen) */}
          <svg className="ult__strand" width="100%" height="100%">
            <path d={`M${geo.from?.x ?? geo.at.x} ${geo.from?.y ?? innerHeight + 20}L${geo.at.x} ${geo.at.y}`} pathLength={1} stroke="var(--ink)" strokeWidth="5" />
            <path d={`M${geo.from?.x ?? geo.at.x} ${geo.from?.y ?? innerHeight + 20}L${geo.at.x} ${geo.at.y}`} pathLength={1} stroke="#fff" strokeWidth="2" />
          </svg>
          <span className="ult__web" style={{ '--w': `${geo.span}px` } as CSSProperties}>
            <WebArt size={geo.span} />
          </span>
        </>
      )}
      {s.ult === 'rollout' && (
        <>
          {/* tyre tracks left behind, then the truck itself, left to right across the board */}
          <span className="ult__tracks" />
          <span className="ult__truck">
            <TruckArt width={Math.min(260, innerWidth * 0.6)} />
          </span>
        </>
      )}
      {s.ult === 'smash' && (
        <>
          {/* the fist hangs at the top of the screen a moment, then comes down; a shockwave rings out from where it lands */}
          <span className="ult__ring" />
          <span className="ult__fist" onAnimationEnd={(e) => e.animationName === 'ult-fist' && land.current?.()}>
            <FistArt size={Math.min(220, innerWidth * 0.5)} />
          </span>
        </>
      )}
      {s.ult === 'smoke' && (
        <>
          {/* the canister, the smoke over the board, and him stepping out behind everyone else */}
          <span className="ult__canister">
            <CanisterArt size={34} />
          </span>
          {Array.from({ length: 16 }, (_, i) => {
            // rings of puffs, middle first
            const a = i * 2.4
            const r = Math.sqrt(i / 16) * geo.span * 0.46
            return (
              <span key={i} className="ult__puff" style={{ '--px': `${Math.cos(a) * r}px`, '--py': `${Math.sin(a) * r}px`, '--i': i, width: geo.span * 0.42 } as CSSProperties}>
                <PuffArt tone={i} />
              </span>
            )
          })}
          {geo.rivals.map((r, i) => (
            <span key={i} className="ult__behind" style={{ left: r.x, top: r.y, '--side': r.side } as CSSProperties}>
              <PaperHead who={PAPER.ghost} mood="smug" size={r.size} wear={geo.wear} />
            </span>
          ))}
        </>
      )}
      {s.ult === 'highroller' && (
        <span className="ult__die">
          <CubeArt size={Math.min(geo.span * 0.44, 150, innerHeight * 0.34)} />
        </span>
      )}
      {s.ult === 'stare' && scorch && (
        <>
          <svg className="ult__scorch" width="100%" height="100%">
            <path d={`M${scorch.map((p) => `${p.x} ${p.y}`).join('L')}`} pathLength={1} stroke="#2a1712" strokeWidth="11" />
            <path d={`M${scorch.map((p) => `${p.x} ${p.y}`).join('L')}`} pathLength={1} stroke="#ff7a3c" strokeWidth="4" />
          </svg>
          {geo.from && <span className="ult__charge" style={{ left: geo.from.x, top: geo.from.y }} />}
          <span ref={axe} className="ult__laser" />
          <span ref={ball} className="ult__spark">
            <BurstArt size={46} />
          </span>
        </>
      )}
      {s.ult === 'rocketfist' && (
        <>
          <span className="ult__pow">
            <BurstArt size={Math.min(geo.span * 0.85, 260, innerHeight * 0.6)} />
          </span>
          <span ref={ball} className="ult__rocket">
            <RocketFistArt width={Math.min(150, innerWidth * 0.4)} />
          </span>
        </>
      )}
      {s.ult === 'tales' && (
        <>
          {/* threads from each corner of the board to its middle, crossing it like a web */}
          <svg className="ult__threads" width="100%" height="100%">
            {[[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1.15], [0, 1.15]].map(([dx, dy], i) => {
              const d = `M${geo.at.x + (dx * geo.span) / 2} ${geo.at.y + (dy * geo.span) / 2}L${geo.at.x} ${geo.at.y}`
              return (
                <g key={i} style={{ '--i': i } as CSSProperties}>
                  <path d={d} pathLength={1} stroke="var(--ink)" strokeWidth="4" />
                  <path d={d} pathLength={1} stroke="#fbf7ee" strokeWidth="1.6" />
                </g>
              )
            })}
          </svg>
          {/* the pot of wisdom drops in over the board and tips; the gold pours out */}
          <span className="ult__pot">
            <PotArt size={Math.min(150, innerWidth * 0.36)} />
          </span>
          {Array.from({ length: 14 }, (_, i) => (
            <span key={i} className="ult__gold" style={{ '--gx': `${((i * 37) % 100) / 100 - 0.5}`, '--i': i } as CSSProperties} />
          ))}
        </>
      )}
      {s.ult === 'kwaa' && (
        <>
          {/* skid marks where it stopped, the dust it leaves, the tro itself, and the stops the mate calls */}
          <span className="ult__skid" />
          <span className="ult__dust" />
          <span className="ult__tro">
            <TrotroArt width={Math.min(280, innerWidth * 0.66)} />
          </span>
          {['Circle!', 'Kaneshie!', 'Madina!'].map((stop, i) => (
            <span key={stop} className="ult__stop" style={{ '--i': i } as CSSProperties}>
              {stop}
            </span>
          ))}
        </>
      )}
      {s.ult === 'nightfall' && (
        <>
          {/* the dark, with a pool of light where the signal lands; the beam; the signal; the bats */}
          <div className="ult__night" />
          <span className="ult__beam" />
          <span className="ult__signal">
            <SignalArt size={Math.min(geo.span * 0.8, 240)} />
          </span>
          <svg className="ult__bats" width="100%" height="100%">
            {Array.from({ length: 12 }, (_, i) => (
              <g key={i} className="ult__bat" style={{ '--i': i, '--by': `${((i * 53) % 100) - 50}px` } as CSSProperties}>
                <path d={BAT_PATH} transform={`translate(${geo.at.x} ${geo.at.y}) scale(${0.7 + ((i * 7) % 5) * 0.15})`} fill="#14161c" stroke="#3a3d47" strokeWidth=".8" />
              </g>
            ))}
          </svg>
        </>
      )}
      {s.ult === 'asante' && (
        <>
          {/* the drums' pulse, the Golden Stool rising over the board, the warriors charging beneath it */}
          <span className="ult__drum" />
          <span className="ult__goldstool">
            <GoldenStoolArt size={Math.min(geo.span * 0.7, 200)} />
          </span>
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i} className="ult__warrior" style={{ '--i': i, '--row': i % 2 } as CSSProperties}>
              <WarriorArt size={Math.min(56, innerWidth * 0.13)} />
            </span>
          ))}
        </>
      )}
      {s.ult === 'freeshs' && (
        <>
          {/* the chalkboard drops over the board, then the caps are tossed up all round it */}
          <span className="ult__chalk">
            <ChalkboardArt width={Math.min(geo.span * 0.9, 280)} />
          </span>
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className="ult__cap" style={{ '--i': i, '--cx': `${((i * 41) % 100) / 100 - 0.5}`, '--rot': `${((i * 67) % 90) - 45}deg` } as CSSProperties}>
              <CapArt size={Math.min(44, innerWidth * 0.11)} />
            </span>
          ))}
        </>
      )}
      {s.ult === 'golazo' && (
        <>
          {/* the goal goes up, your rival dives the wrong way, the ball goes in, and it rains paper */}
          <span className="ult__goal" style={{ '--w': `${geo.goal}px` } as CSSProperties}>
            <GoalArt width={geo.goal} />
            <span className="ult__keeper">
              <PaperFigure who={PAPER[geo.keeper]} mood="panic" plain still />
            </span>
          </span>
          <span ref={ball} className="ult__ball">
            <ItemArt item="ball" size={Math.max(30, geo.goal * 0.14)} />
          </span>
          {/* full time: he lifts his World Cup */}
          <span className="ult__lift" style={{ '--w': `${Math.min(geo.goal * 0.9, innerHeight * 0.56)}px` } as CSSProperties}>
            <PaperFigure who={PAPER.goat} mood="win" wear={geo.wear} plain />
          </span>
          {Array.from({ length: 26 }, (_, i) => (
            <span key={i} className="ult__ticker" style={{ '--i': i, left: `${(i * 37 + 4) % 100}%`, background: ['#7cc3ee', '#fffdf6', '#f3b83a', '#549fd0'][i % 4] } as CSSProperties} />
          ))}
        </>
      )}
      {s.ult === 'static' && (
        <svg className="ult__noise" width="100%" height="100%">
          <filter id="ult-noise">
            <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="1">
              <animate attributeName="seed" values="1;7;3;9;5;2" dur=".3s" repeatCount="indefinite" />
            </feTurbulence>
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#ult-noise)" />
        </svg>
      )}
      {said}
    </div>
  )
}

/** jagged cracks out from where the axe lands (drawn around 0,0) */
function crackPaths() {
  const reach = Math.max(innerWidth, innerHeight) * 0.55
  const out: string[] = []
  const rays = 9
  for (let i = 0; i < rays; i++) {
    let ang = (i / rays) * Math.PI * 2 + Math.random() * 0.5
    let x = 0
    let y = 0
    let d = 'M0 0'
    const len = reach * (0.45 + Math.random() * 0.55)
    const steps = 6
    for (let k = 0; k < steps; k++) {
      ang += (Math.random() - 0.5) * 0.7
      const seg = len / steps
      x += Math.cos(ang) * seg
      y += Math.sin(ang) * seg
      d += ` L${x.toFixed(1)} ${y.toFixed(1)}`
      // now and then a short branch off the side
      if (k > 1 && Math.random() < 0.35) {
        const b = ang + (Math.random() < 0.5 ? -1 : 1) * (0.6 + Math.random() * 0.5)
        out.push(`M${x.toFixed(1)} ${y.toFixed(1)} l${(Math.cos(b) * seg * 1.2).toFixed(1)} ${(Math.sin(b) * seg * 1.2).toFixed(1)}`)
      }
    }
    out.push(d)
  }
  return out
}
