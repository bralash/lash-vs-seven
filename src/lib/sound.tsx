import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { KEYS, load, save } from './storage'

export type Cue = 'tap' | 'join' | 'start' | 'error' | 'find' | 'findBig' | 'tick' | 'end' | 'whoosh' | 'splat' | 'boom' | 'snap' | 'buzz' | 'thwip' | 'horn' | 'taunt' | 'woodMove' | 'seed' | 'woodTake' | 'woodFall' | 'toll' | 'clack' | 'pong' | 'ping' | 'smash' | 'cue' | 'clink' | 'pot' | 'whistle' | 'fullTime' | 'kick' | 'net' | 'post' | 'glove' | 'roar' | 'ooh' | 'trumpet' | 'drums' | 'shell' | 'splash' | 'blast' | 'sinking' | 'disc0' | 'disc1' | 'disc2' | 'spill' | 'bar' | 'light' | 'slap' | 'slam' | 'deal' | Glass

/** glass beads: only ever knocks (below) */
type Glass = 'threaded' | `bead${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9}`

/** football: sounds that aren't beeps or knocks (a whistle, washes of noise) */
type Special = 'whistle' | 'fullTime' | 'net' | 'roar' | 'ooh' | 'shell' | 'splash' | 'blast' | 'sinking'

// Short synthesized cues — no audio files to load.
const CUES: Record<Exclude<Cue, Special | Glass>, { type: OscillatorType; notes: number[]; gap: number; len: number; vol: number }> = {
  tap: { type: 'square', notes: [660], gap: 0, len: 0.05, vol: 0.04 },
  find: { type: 'sine', notes: [659.25, 880], gap: 0.06, len: 0.16, vol: 0.12 },
  findBig: { type: 'sine', notes: [523.25, 659.25, 783.99, 1046.5], gap: 0.06, len: 0.2, vol: 0.13 },
  tick: { type: 'square', notes: [1200], gap: 0, len: 0.04, vol: 0.03 },
  end: { type: 'triangle', notes: [784, 587.33, 392], gap: 0.12, len: 0.3, vol: 0.14 },
  join: { type: 'sine', notes: [523.25, 659.25, 783.99], gap: 0.08, len: 0.18, vol: 0.12 },
  start: { type: 'sine', notes: [392, 523.25, 659.25, 1046.5], gap: 0.07, len: 0.2, vol: 0.12 },
  whoosh: { type: 'sine', notes: [420, 760], gap: 0.05, len: 0.08, vol: 0.05 },
  splat: { type: 'sawtooth', notes: [150, 70], gap: 0.04, len: 0.12, vol: 0.08 },
  boom: { type: 'sawtooth', notes: [110, 70, 45], gap: 0.06, len: 0.22, vol: 0.12 },
  snap: { type: 'square', notes: [2200, 1400], gap: 0.02, len: 0.04, vol: 0.06 },
  buzz: { type: 'sawtooth', notes: [90, 95, 88], gap: 0.07, len: 0.09, vol: 0.05 },
  thwip: { type: 'triangle', notes: [1800, 900, 520], gap: 0.025, len: 0.05, vol: 0.07 },
  horn: { type: 'square', notes: [233, 294, 233, 294], gap: 0.16, len: 0.15, vol: 0.06 },
  taunt: { type: 'square', notes: [660, 520, 660, 520], gap: 0.09, len: 0.07, vol: 0.05 },
  // table tennis: the racket, and the ball off the table
  pong: { type: 'triangle', notes: [520], gap: 0, len: 0.05, vol: 0.09 },
  ping: { type: 'sine', notes: [1500], gap: 0, len: 0.04, vol: 0.06 },
  // pool: the cue on the ball, two balls meeting, one dropping
  cue: { type: 'triangle', notes: [340], gap: 0, len: 0.05, vol: 0.08 },
  clink: { type: 'sine', notes: [2300], gap: 0, len: 0.035, vol: 0.07 },
  pot: { type: 'triangle', notes: [190, 120], gap: 0.05, len: 0.1, vol: 0.12 },
  smash: { type: 'square', notes: [420, 210], gap: 0.02, len: 0.09, vol: 0.12 },
  // wins from the shop: the champion banner's fanfare, the talking drums under the Ghana colours
  trumpet: { type: 'square', notes: [523.25, 523.25, 659.25, 783.99, 1046.5], gap: 0.12, len: 0.14, vol: 0.06 },
  drums: { type: 'sine', notes: [196, 147, 196, 131, 196, 147], gap: 0.13, len: 0.1, vol: 0.16 },
  // a chip landing on the pile
  clack: { type: 'square', notes: [1900, 1300], gap: 0.012, len: 0.025, vol: 0.05 },
  // chess: beeps for where the knocks below can't play, and a low bell for check
  woodMove: { type: 'triangle', notes: [240], gap: 0, len: 0.05, vol: 0.1 },
  seed: { type: 'triangle', notes: [620], gap: 0, len: 0.03, vol: 0.06 },
  woodTake: { type: 'triangle', notes: [260, 170], gap: 0.05, len: 0.07, vol: 0.12 },
  woodFall: { type: 'triangle', notes: [130, 90], gap: 0.07, len: 0.14, vol: 0.14 },
  toll: { type: 'sine', notes: [196, 293.66], gap: 0.03, len: 0.9, vol: 0.08 },
  error: { type: 'sawtooth', notes: [180, 140], gap: 0.09, len: 0.14, vol: 0.06 },
  // connect four: a disc landing low, in the middle and high in the frame; discs on the counter; the bar; a winning disc
  disc0: { type: 'triangle', notes: [190], gap: 0, len: 0.07, vol: 0.12 },
  disc1: { type: 'triangle', notes: [260], gap: 0, len: 0.06, vol: 0.11 },
  disc2: { type: 'triangle', notes: [340], gap: 0, len: 0.05, vol: 0.1 },
  spill: { type: 'triangle', notes: [520], gap: 0, len: 0.03, vol: 0.06 },
  bar: { type: 'triangle', notes: [150, 210], gap: 0.05, len: 0.06, vol: 0.09 },
  light: { type: 'sine', notes: [880], gap: 0, len: 0.14, vol: 0.07 },
  // spar: a card slapped on a table, the one that decides it, and one dealt
  slap: { type: 'triangle', notes: [250], gap: 0, len: 0.04, vol: 0.1 },
  slam: { type: 'triangle', notes: [170, 110], gap: 0.02, len: 0.1, vol: 0.15 },
  deal: { type: 'triangle', notes: [900], gap: 0, len: 0.02, vol: 0.04 },
  // football: the boot, the post and the gloves are knocks (below); these beeps stand in where knocks can't play
  kick: { type: 'triangle', notes: [140, 90], gap: 0.03, len: 0.08, vol: 0.12 },
  post: { type: 'sine', notes: [1180, 2950], gap: 0, len: 0.4, vol: 0.05 },
  glove: { type: 'square', notes: [300, 200], gap: 0.02, len: 0.05, vol: 0.06 },
}

/*
 * Knocks: a ball on a bat or a table is a click of noise ringing through a few short resonances, not a
 * beep. Each is a burst of noise through band-pass filters (the hollow "tok") plus quickly dying tones
 * (the ring of the ball and the body of the bat or table), nudged a little each time so no two hits
 * sound the same, with a touch of hall echo.
 */
interface Knock {
  /** [frequency, how long it rings in s, loudness] */
  modes: [number, number, number][]
  /** the click: band-passed noise around these frequencies */
  click: { freqs: number[]; q: number; len: number; vol: number }
  /** how much of it comes back off the walls */
  room: number
  /** a note in a tune: always the same pitch */
  tuned?: boolean
}
const KNOCKS: Partial<Record<Cue, Knock>> = {
  // the ball off the rubber: a soft, woody "tok"
  pong: { modes: [[1050, 0.035, 0.05], [2400, 0.02, 0.025], [420, 0.05, 0.03]], click: { freqs: [1400, 3200], q: 2.2, len: 0.018, vol: 0.5 }, room: 0.16 },
  // the ball off the table: brighter and hollower, with the thump of the top under it
  ping: { modes: [[3100, 0.03, 0.035], [5200, 0.015, 0.015], [190, 0.06, 0.04]], click: { freqs: [3600, 6500], q: 3, len: 0.012, vol: 0.45 }, room: 0.2 },
  // a smash: a hard crack off the bat
  smash: { modes: [[900, 0.04, 0.09], [2100, 0.025, 0.05], [300, 0.07, 0.06]], click: { freqs: [1800, 4200], q: 1.2, len: 0.025, vol: 0.9 }, room: 0.24 },
  // the boot on the ball: a deep leather thump
  kick: { modes: [[120, 0.1, 0.16], [260, 0.06, 0.08], [520, 0.03, 0.03]], click: { freqs: [500, 1600], q: 0.9, len: 0.03, vol: 1 }, room: 0.2 },
  // the ball off the woodwork: a clang that rings on
  post: { modes: [[1180, 0.7, 0.05], [2950, 0.45, 0.03], [4700, 0.25, 0.015], [610, 0.5, 0.03]], click: { freqs: [2500, 5200], q: 2, len: 0.02, vol: 0.8 }, room: 0.35 },
  // an oware seed dropped among the others: a small, hard clack in a hollow
  seed: { modes: [[540, 0.05, 0.07], [1240, 0.03, 0.045], [2900, 0.012, 0.02]], click: { freqs: [1700, 3900], q: 1.8, len: 0.01, vol: 0.5 }, room: 0.1 },
  // a chess piece set down: felt on a heavy board; one taking another: harder, with a clack; a king toppling
  woodMove: { modes: [[210, 0.07, 0.14], [460, 0.045, 0.07], [980, 0.02, 0.025]], click: { freqs: [700, 1900], q: 1.4, len: 0.016, vol: 0.6 }, room: 0.22 },
  woodTake: { modes: [[180, 0.09, 0.18], [520, 0.05, 0.1], [1350, 0.03, 0.05]], click: { freqs: [1100, 2800], q: 1.2, len: 0.022, vol: 1 }, room: 0.3 },
  woodFall: { modes: [[120, 0.2, 0.22], [290, 0.12, 0.12], [640, 0.06, 0.05]], click: { freqs: [500, 1500], q: 0.9, len: 0.04, vol: 1.1 }, room: 0.45 },
  // a disc hitting the stack in a wooden frame: the further it fell, the deeper and harder
  disc0: { modes: [[165, 0.1, 0.17], [410, 0.06, 0.1], [1450, 0.03, 0.045]], click: { freqs: [1200, 3000], q: 1.3, len: 0.02, vol: 1 }, room: 0.2 },
  disc1: { modes: [[230, 0.08, 0.13], [560, 0.05, 0.08], [1700, 0.025, 0.04]], click: { freqs: [1500, 3400], q: 1.5, len: 0.016, vol: 0.8 }, room: 0.18 },
  disc2: { modes: [[310, 0.06, 0.1], [740, 0.04, 0.065], [2000, 0.02, 0.035]], click: { freqs: [1800, 3900], q: 1.7, len: 0.013, vol: 0.65 }, room: 0.16 },
  spill: { modes: [[480, 0.04, 0.05], [1300, 0.025, 0.035], [2700, 0.012, 0.02]], click: { freqs: [1900, 4300], q: 1.6, len: 0.01, vol: 0.5 }, room: 0.16 },
  bar: { modes: [[140, 0.09, 0.12], [330, 0.05, 0.06]], click: { freqs: [600, 1700], q: 0.8, len: 0.045, vol: 0.9 }, room: 0.2 },
  // a card slapped down: a flat smack with the planks under it; the last one, with the whole table
  slap: { modes: [[170, 0.05, 0.1], [420, 0.03, 0.05]], click: { freqs: [1300, 3000], q: 0.7, len: 0.03, vol: 1 }, room: 0.12 },
  slam: { modes: [[95, 0.16, 0.24], [210, 0.1, 0.16], [560, 0.05, 0.07]], click: { freqs: [900, 2600], q: 0.6, len: 0.045, vol: 1.5 }, room: 0.34 },
  // the thread pulled out of the tray with its beads on: a little rattle
  threaded: { modes: [[1320, 0.05, 0.03], [2100, 0.03, 0.025], [3300, 0.02, 0.015]], click: { freqs: [2600, 5400], q: 1.2, len: 0.03, vol: 0.55 }, room: 0.16 },
  deal: { modes: [[700, 0.012, 0.01]], click: { freqs: [2600, 5200], q: 0.8, len: 0.028, vol: 0.4 }, room: 0.06 },
  // the ball into the gloves: a dull slap
  glove: { modes: [[220, 0.05, 0.08], [700, 0.03, 0.03]], click: { freqs: [900, 2400], q: 0.7, len: 0.045, vol: 1.1 }, room: 0.2 },
}
// glass beads going on a thread, each a step up the scale (Dot Rush)
;[523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51, 1567.98, 1760].forEach((f, k) => {
  KNOCKS[`bead${k}` as Cue] = { modes: [[f, 0.2, 0.06], [f * 2.76, 0.09, 0.022], [f * 5.4, 0.03, 0.01]], click: { freqs: [3400, 6200], q: 2.4, len: 0.008, vol: 0.3 }, room: 0.18, tuned: true }
})

let longNoise: AudioBuffer | null = null
/** two seconds of noise, for the net and the crowd */
function noiseOf(ctx: BaseAudioContext) {
  if (!longNoise || longNoise.sampleRate !== ctx.sampleRate) {
    longNoise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
    const ch = longNoise.getChannelData(0)
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
  }
  return longNoise
}

/** a wash of noise through a filter that slides from one pitch to another, swelling in and dying away */
function wash(ctx: BaseAudioContext, w: { type: BiquadFilterType; from: number; to: number; q: number; len: number; vol: number; attack: number; delay?: number }) {
  const t = ctx.currentTime + (w.delay ?? 0)
  const src = ctx.createBufferSource()
  src.buffer = noiseOf(ctx)
  const f = ctx.createBiquadFilter()
  f.type = w.type
  f.Q.value = w.q
  f.frequency.setValueAtTime(w.from, t)
  f.frequency.exponentialRampToValueAtTime(w.to, t + w.len)
  const g = ctx.createGain()
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(w.vol, t + w.attack)
  g.gain.exponentialRampToValueAtTime(0.0001, t + w.len)
  src.connect(f).connect(g).connect(ctx.destination)
  src.start(t, Math.random())
  src.stop(t + w.len + 0.05)
}

/** a referee's whistle: a high note trilled by the pea inside it */
function whistle(ctx: BaseAudioContext, len: number, delay = 0) {
  const t = ctx.currentTime + delay
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = 2850
  const lfo = ctx.createOscillator()
  lfo.frequency.value = 28
  const depth = ctx.createGain()
  depth.gain.value = 160
  lfo.connect(depth).connect(osc.frequency)
  // the trill wobbles the loudness too
  const trem = ctx.createGain()
  trem.gain.value = 0.7
  const wobble = ctx.createGain()
  wobble.gain.value = 0.3
  lfo.connect(wobble).connect(trem.gain)
  const amp = ctx.createGain()
  amp.gain.setValueAtTime(0.0001, t)
  amp.gain.exponentialRampToValueAtTime(0.06, t + 0.02)
  amp.gain.setValueAtTime(0.06, t + len - 0.06)
  amp.gain.exponentialRampToValueAtTime(0.0001, t + len)
  osc.connect(trem).connect(amp).connect(ctx.destination)
  osc.start(t)
  lfo.start(t)
  osc.stop(t + len + 0.05)
  lfo.stop(t + len + 0.05)
}

const SPECIAL: Record<Special, (ctx: BaseAudioContext) => void> = {
  whistle: (ctx) => whistle(ctx, 0.32),
  // full time: two short blasts and a long one
  fullTime: (ctx) => {
    whistle(ctx, 0.22)
    whistle(ctx, 0.22, 0.32)
    whistle(ctx, 0.75, 0.64)
  },
  // the ball into the net: a soft swish
  net: (ctx) => wash(ctx, { type: 'bandpass', from: 2600, to: 900, q: 0.9, len: 0.32, vol: 0.12, attack: 0.012 }),
  // a shell going over: a whistle of air that falls
  shell: (ctx) => {
    wash(ctx, { type: 'lowpass', from: 900, to: 120, q: 0.8, len: 0.3, vol: 0.3, attack: 0.008 })
    wash(ctx, { type: 'bandpass', from: 1900, to: 620, q: 7, len: 0.62, vol: 0.1, attack: 0.2, delay: 0.05 })
  },
  // into the water: a slap, then the column falling back
  splash: (ctx) => {
    wash(ctx, { type: 'lowpass', from: 1500, to: 260, q: 0.6, len: 0.28, vol: 0.32, attack: 0.01 })
    wash(ctx, { type: 'bandpass', from: 1500, to: 3200, q: 0.6, len: 0.85, vol: 0.08, attack: 0.14, delay: 0.08 })
  },
  // on a ship: a thump you feel, and what comes off it
  blast: (ctx) => {
    wash(ctx, { type: 'lowpass', from: 1100, to: 55, q: 0.9, len: 0.75, vol: 0.55, attack: 0.006 })
    wash(ctx, { type: 'bandpass', from: 2600, to: 500, q: 0.7, len: 0.3, vol: 0.14, attack: 0.006 })
  },
  // going under: a groan and a long rush of water
  sinking: (ctx) => {
    wash(ctx, { type: 'bandpass', from: 170, to: 70, q: 6, len: 1.5, vol: 0.4, attack: 0.25, delay: 0.25 })
    wash(ctx, { type: 'lowpass', from: 420, to: 950, q: 0.6, len: 1.9, vol: 0.14, attack: 0.7, delay: 0.3 })
  },
  // the crowd up on its feet
  roar: (ctx) => {
    wash(ctx, { type: 'lowpass', from: 650, to: 1150, q: 0.6, len: 1.9, vol: 0.2, attack: 0.3 })
    wash(ctx, { type: 'bandpass', from: 1700, to: 2300, q: 0.8, len: 1.6, vol: 0.05, attack: 0.35 })
  },
  // the crowd's "ooh": a vowel that falls away
  ooh: (ctx) => {
    wash(ctx, { type: 'bandpass', from: 560, to: 330, q: 5, len: 1.1, vol: 0.32, attack: 0.18 })
    wash(ctx, { type: 'lowpass', from: 500, to: 350, q: 0.5, len: 1.0, vol: 0.06, attack: 0.2 })
  },
}

let noiseBuf: AudioBuffer | null = null
const echoes = new WeakMap<BaseAudioContext, AudioNode>()
/** a short hall: two quiet reflections off the walls, the second a little duller */
function hallOf(ctx: BaseAudioContext) {
  let into = echoes.get(ctx)
  if (into) return into
  const input = ctx.createGain()
  for (const [delay, gain, cut] of [[0.045, 0.5, 5000], [0.11, 0.3, 2500]] as const) {
    const d = ctx.createDelay(0.5)
    d.delayTime.value = delay
    const g = ctx.createGain()
    g.gain.value = gain
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = cut
    input.connect(d).connect(f).connect(g).connect(ctx.destination)
  }
  into = input
  echoes.set(ctx, into)
  return into
}
function knock(ctx: BaseAudioContext, k: Knock) {
  const t = ctx.currentTime
  const vary = () => 0.93 + Math.random() * 0.14
  const out = ctx.createGain()
  // level with the app's other sounds
  out.gain.value = 0.5 * vary()
  out.connect(ctx.destination)
  const send = ctx.createGain()
  send.gain.value = k.room
  out.connect(send).connect(hallOf(ctx))
  if (!noiseBuf || noiseBuf.sampleRate !== ctx.sampleRate) {
    noiseBuf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.05), ctx.sampleRate)
    const ch = noiseBuf.getChannelData(0)
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1
  }
  const pitch = k.tuned ? 1 : vary()
  for (const f of k.click.freqs) {
    const src = ctx.createBufferSource()
    src.buffer = noiseBuf
    const bp = ctx.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = f * pitch
    bp.Q.value = k.click.q
    const g = ctx.createGain()
    g.gain.setValueAtTime(k.click.vol, t)
    g.gain.exponentialRampToValueAtTime(0.001, t + k.click.len)
    src.connect(bp).connect(g).connect(out)
    src.start(t)
    src.stop(t + k.click.len + 0.01)
  }
  for (const [f, len, vol] of k.modes) {
    const osc = ctx.createOscillator()
    osc.type = 'sine'
    // a hit's pitch drops a touch as it rings out
    osc.frequency.setValueAtTime(f * pitch * 1.04, t)
    osc.frequency.exponentialRampToValueAtTime(f * pitch, t + len)
    const g = ctx.createGain()
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(vol, t + 0.002)
    g.gain.exponentialRampToValueAtTime(0.0001, t + len)
    osc.connect(g).connect(out)
    osc.start(t)
    osc.stop(t + len + 0.02)
  }
}

/** ten seconds of a quiet room with a fire going, looped: a low hush and the odd crackle */
let hush: AudioBuffer | null = null
function hushOf(ctx: BaseAudioContext) {
  if (hush && hush.sampleRate === ctx.sampleRate) return hush
  const n = ctx.sampleRate * 10
  hush = ctx.createBuffer(1, n, ctx.sampleRate)
  const ch = hush.getChannelData(0)
  let low = 0
  for (let i = 0; i < n; i++) {
    low = low * 0.985 + (Math.random() * 2 - 1) * 0.015
    // fades at both ends, so the loop has no seam
    ch[i] = low * 1.6 * Math.min(1, i / 9000, (n - i) / 9000)
  }
  for (let k = 0; k < 26; k++) {
    const at = Math.floor(Math.random() * (n - 3000))
    const loud = 0.05 + Math.random() ** 3 * 0.35
    const len = 60 + Math.random() * 500
    for (let i = 0; i < len * 5; i++) ch[at + i] += (Math.random() * 2 - 1) * loud * Math.exp(-i / len)
  }
  return hush
}

interface SoundApi {
  /** a quiet room in the background, while it's on */
  ambience: (on: boolean) => void
  muted: boolean
  toggle: () => void
  play: (cue: Cue) => void
}

const SoundContext = createContext<SoundApi | null>(null)

/**
 * What kind of audio this page makes, on an iPhone (Safari 17+). 'ambient' is plain sound effects:
 * they mix with music from other apps, follow the silent switch, and never show on the lock screen
 * as something playing ('playback' does all three the other way, like a video). The mic needs
 * 'play-and-record' while a voice note is being recorded, and a voice note being played has 'playback'
 * for just as long as it talks: it's someone speaking to you, so it's heard with the phone on silent.
 */
const session = () => (navigator as Navigator & { audioSession?: { type: string } }).audioSession
function setAudioSession(type: 'ambient' | 'play-and-record' | 'playback') {
  const s = session()
  if (!s || s.type === type) return
  try {
    s.type = type
  } catch {
    /* not this browser */
  }
}

/** recordings open: a quick second press can start one before the last has quite closed */
let mics = 0
const afterMic = new Set<() => void>()
/** a voice note is being played */
let noteOn = false
const aroundNote = new Set<() => void>()
/** what the phone's audio should be, as things stand */
const settle = () => setAudioSession(mics ? 'play-and-record' : noteOn ? 'playback' : 'ambient')
/** a voice note is about to play, or it's over: call both, always */
export function noteStarts() {
  noteOn = true
  settle()
  aroundNote.forEach((f) => f())
}
export function noteEnds() {
  if (!noteOn) return
  noteOn = false
  settle()
  aroundNote.forEach((f) => f())
}
/** On an iPhone the game's own sounds wait while a note talks: 'playback' would let them out on a silent phone too. */
const hushed = () => noteOn && !!session()
/** the mic is about to open: nothing touches the phone's audio until it's over */
export function micStarts() {
  mics++
  settle()
}
/** the mic is off (one call for every `micStarts`): back to plain sound effects, and whatever plays sound starts its audio afresh */
export function micEnds() {
  mics = Math.max(0, mics - 1)
  if (mics) return
  settle()
  afterMic.forEach((f) => f())
}
export const micIsOpen = () => mics > 0
/** runs `f` each time the mic goes off; returns how to stop that */
export function onMicEnd(f: () => void) {
  afterMic.add(f)
  return () => void afterMic.delete(f)
}

export function SoundProvider({ children }: { children: ReactNode }) {
  const [muted, setMuted] = useState(() => load(KEYS.sound) === 'off')
  const ctxRef = useRef<AudioContext | null>(null)
  const syncNow = useRef(() => {})
  /**
   * The audio was taken away (another app, the lock screen, a call, the mic for a voice note). An iPhone often leaves it stuck
   * after that, silent even when it says it's running, so the next tap starts it afresh.
   */
  const stale = useRef(false)

  /**
   * The audio, awake. Phones put it to sleep (screen locked, another app, a call, the mic for a voice
   * note) and it can start asleep when the first sound isn't from a tap; it never wakes by itself.
   */
  const wake = useCallback(() => {
    let ctx = ctxRef.current
    if (!ctx || ctx.state === 'closed') {
      const fresh = (ctx = ctxRef.current = new AudioContext())
      // an iPhone call or alarm "interrupts" it, and it can stay stuck after
      fresh.onstatechange = () => {
        if ((fresh.state as string) === 'interrupted') stale.current = true
        syncNow.current()
      }
    }
    if (ctx.state !== 'running') ctx.resume().catch(() => {})
    return ctx
  }, [])
  const roomWanted = useRef(false)
  const room = useRef<{ ctx: AudioContext; src: AudioBufferSourceNode; gain: GainNode } | null>(null)
  const quiet = useRef(muted)
  quiet.current = muted
  /** starts or stops the room to match what's wanted: never while muted, or with the page out of sight */
  const syncRoom = useCallback(() => {
    const ctx = ctxRef.current
    const want = roomWanted.current && !quiet.current && !hushed() && document.visibilityState === 'visible' && ctx?.state === 'running'
    const on = room.current
    if (on && (!want || on.ctx !== ctx)) {
      room.current = null
      try {
        on.gain.gain.setTargetAtTime(0, on.ctx.currentTime, 0.15)
        on.src.stop(on.ctx.currentTime + 0.8)
      } catch {
        /* already gone with its audio */
      }
    }
    if (!want || !ctx || room.current) return
    const src = ctx.createBufferSource()
    src.buffer = hushOf(ctx)
    src.loop = true
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0, ctx.currentTime)
    gain.gain.setTargetAtTime(0.11, ctx.currentTime, 0.9)
    src.connect(gain).connect(ctx.destination)
    src.start()
    room.current = { ctx, src, gain }
  }, [])
  syncNow.current = syncRoom
  const ambience = useCallback(
    (on: boolean) => {
      roomWanted.current = on
      syncRoom()
    },
    [syncRoom],
  )
  useEffect(() => {
    syncRoom()
    document.addEventListener('visibilitychange', syncRoom)
    return () => document.removeEventListener('visibilitychange', syncRoom)
  }, [muted, syncRoom])
  const unlocked = useRef<AudioContext | null>(null)
  /** done with this audio: the next sound or tap makes a new one */
  const drop = useCallback(() => {
    const old = ctxRef.current
    ctxRef.current = null
    unlocked.current = null
    old?.close().catch(() => {})
  }, [])
  // After a voice note the old audio can be stuck, silent. A new one is tried at once, for sounds that come before
  // the next tap; that tap starts it afresh again, in case the phone wouldn't let it start without one.
  useEffect(
    () =>
      onMicEnd(() => {
        stale.current = true
        if (!ctxRef.current) return
        drop()
        try {
          if (!quiet.current) wake()
        } catch {
          /* audio unavailable */
        }
      }),
    [drop, wake],
  )
  // a voice note coming or going: the room hushes and comes back, and the next tap starts the audio afresh, in case the change left it stuck
  useEffect(() => {
    const f = () => {
      if (!noteOn && session()) stale.current = true
      syncNow.current()
    }
    aroundNote.add(f)
    return () => void aroundNote.delete(f)
  }, [])
  /** a tap's wake: also a silent blip, which is what actually unlocks the audio on an iPhone */
  const unlock = useCallback(() => {
    // (while a voice note's being recorded, a tap mustn't take the phone's audio off the mic)
    if (mics) return
    settle()
    if (stale.current && !noteOn) {
      stale.current = false
      drop()
    }
    const ctx = wake()
    if (ctx.state === 'running' && unlocked.current === ctx) return
    const blip = ctx.createBufferSource()
    blip.buffer = ctx.createBuffer(1, 1, 22050)
    blip.connect(ctx.destination)
    blip.start(0)
    if (ctx.state === 'running') unlocked.current = ctx
  }, [drop, wake])
  // every tap or key wakes it (browsers only let a tap do that)
  useEffect(() => {
    if (muted) return
    const onTap = () => {
      try {
        unlock()
      } catch {
        /* audio unavailable */
      }
    }
    // leaving the page (another app, the lock screen) marks it for a fresh start on the next tap,
    // which is the only thing a phone lets start it again
    const onShow = () => {
      if (document.visibilityState === 'hidden') stale.current = true
    }
    const onHide = () => void (stale.current = true)
    // an iPhone only lets the end of a touch (or a click) start audio, not the touch going down
    window.addEventListener('pointerdown', onTap, true)
    window.addEventListener('touchend', onTap, true)
    window.addEventListener('click', onTap, true)
    window.addEventListener('keydown', onTap, true)
    document.addEventListener('visibilitychange', onShow)
    window.addEventListener('pagehide', onHide)
    return () => {
      window.removeEventListener('pagehide', onHide)
      window.removeEventListener('pointerdown', onTap, true)
      window.removeEventListener('touchend', onTap, true)
      window.removeEventListener('click', onTap, true)
      window.removeEventListener('keydown', onTap, true)
      document.removeEventListener('visibilitychange', onShow)
    }
  }, [muted, unlock])

  const play = useCallback(
    (cue: Cue) => {
      if (muted || hushed()) return
      try {
        const ctx = wake()
        const k = KNOCKS[cue]
        if (k) return knock(ctx, k)
        if (cue in SPECIAL) return SPECIAL[cue as Special](ctx)
        const { type, notes, gap, len, vol } = CUES[cue as Exclude<Cue, Special | Glass>]
        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator()
          const gain = ctx.createGain()
          osc.type = type
          osc.frequency.value = freq
          osc.connect(gain).connect(ctx.destination)
          const t = ctx.currentTime + i * gap
          gain.gain.setValueAtTime(vol, t)
          gain.gain.exponentialRampToValueAtTime(0.001, t + len)
          osc.start(t)
          osc.stop(t + len + 0.02)
        })
      } catch {
        /* audio unavailable */
      }
    },
    [muted, wake],
  )

  const toggle = useCallback(() => {
    setMuted((m) => {
      save(KEYS.sound, m ? 'on' : 'off')
      return !m
    })
  }, [])

  const api = useMemo(() => ({ muted, toggle, play, ambience }), [muted, toggle, play, ambience])
  return <SoundContext.Provider value={api}>{children}</SoundContext.Provider>
}

export function useSound() {
  const api = useContext(SoundContext)
  if (!api) throw new Error('useSound must be used inside <SoundProvider>')
  return api
}
