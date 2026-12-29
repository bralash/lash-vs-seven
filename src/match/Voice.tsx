import { onValue, ref, remove, set } from 'firebase/database'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Portal } from '../components/Portal'
import { db } from '../lib/firebase'
import { micEnds, micIsOpen, micStarts, noteEnds, noteStarts, onMicEnd } from '../lib/sound'
import { KEYS, load, save } from '../lib/storage'
import { roomPath, type Room } from '../lobby/rooms'
import { mission } from './missions'
import { useRoomFaces } from './useRoomFaces'
import { Walkie, type WalkieShows } from './Walkie'

/*
 * Voice notes in an online match: hold the walkie-talkie, talk (10 seconds at most), let go and it plays on the
 * other phones' walkie-talkies, with your face on the screen. A tap while one plays mutes them all, and a tap
 * brings them back. Each player keeps only their latest clip at matches/{game}/{code}/voice/{uid}; it's
 * deleted 30 seconds after it was sent, when the match's results show, and with the room. Every game,
 * online only (nobody to talk to against Ops or in pass & play).
 */

const MAX_MS = 10_000
/** shorter than this is a tap, not a note */
const MIN_MS = 600
/** a clip is deleted this long after it was sent (it's been heard by then) */
const KEEP_MS = 30_000
/** one note per this long */
const COOLDOWN_MS = 5000
const CRACKLE_S = 0.16
/** how long a press is before it means talking, when a tap would mean something else */
const HOLD_MS = 280
/** what the database takes for one clip (base64); a 10-second clip is well under */
const MAX_CHARS = 160_000

interface Clip {
  /** base64 audio */
  a: string
  /** its type, e.g. audio/mp4 */
  t: string
  /** when it was sent */
  n: number
  /** how long, ms */
  d: number
}

/** AAC first: every phone can play it. WebM/Opus where a browser can't record AAC. */
function recordType() {
  if (typeof MediaRecorder === 'undefined') return null
  return ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find((t) => MediaRecorder.isTypeSupported(t)) ?? ''
}

/*
 * ── Playback: through Web Audio like the game's sounds, unlocked by the first tap so later clips can
 * play by themselves. Not an <audio> element: a phone treats that as media and puts it on the lock screen.
 * While one plays, the phone is told it's 'playback' (lib/sound.tsx), so it's heard on silent too.
 */

let ctx: AudioContext | null = null
let playing: { nodes: AudioBufferSourceNode[]; over: () => void; late: ReturnType<typeof setTimeout> } | null = null
function wake() {
  if (!ctx || ctx.state === 'closed') ctx = new AudioContext()
  if (ctx.state !== 'running') ctx.resume().catch(() => {})
  return ctx
}
/** the audio was taken away (the mic, another app) and may be stuck, silent: the next tap starts it afresh */
let stale = false
function unlock() {
  if (micIsOpen()) return
  if (stale && !playing) {
    stale = false
    ctx?.close().catch(() => {})
    ctx = null
  } else if (ctx?.state === 'running') return
  const c = wake()
  const blip = c.createBufferSource()
  blip.buffer = c.createBuffer(1, 1, 22050)
  blip.connect(c.destination)
  blip.start(0)
}
/** `next`: another is about to start, so nobody's told this one's over */
function stopClip(next = false) {
  const p = playing
  playing = null
  if (!p) return
  clearTimeout(p.late)
  for (const n of p.nodes) {
    n.onended = null
    try {
      n.stop()
    } catch {
      /* already over */
    }
  }
  if (next) return
  noteEnds()
  // the phone's audio has just changed kind under it: a fresh one on the next tap
  stale = true
  p.over()
}
/** the crackle of a walkie-talkie coming on, or going off */
function crackle(c: AudioContext, at: number) {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * CRACKLE_S), c.sampleRate)
  const h = buf.getChannelData(0)
  for (let i = 0; i < h.length; i++) h[i] = (Math.random() * 2 - 1) * 0.07 * (Math.random() < 0.3 ? 1 : 0.35) * (1 - i / h.length)
  const n = c.createBufferSource()
  n.buffer = buf
  n.connect(c.destination)
  n.start(at)
  return n
}
/** Plays a clip; resolves once it has started (rejects if the phone won't let it), `onEnd` when it's over. */
async function play(clip: Clip, onEnd: () => void) {
  // waking it first, while still inside the tap that asked for it
  const c = wake()
  const bytes = Uint8Array.from(atob(clip.a), (ch) => ch.charCodeAt(0))
  const buf = await c.decodeAudioData(bytes.buffer)
  if (c.state !== 'running') await c.resume()
  if (c.state !== 'running' || micIsOpen() || document.visibilityState === 'hidden') throw new Error('blocked')
  stopClip(true)
  noteStarts()
  const src = c.createBufferSource()
  src.buffer = buf
  src.connect(c.destination)
  // the crackle, them, the crackle
  const on = crackle(c, c.currentTime)
  src.start(c.currentTime + CRACKLE_S)
  const off = crackle(c, c.currentTime + CRACKLE_S + buf.duration)
  const over = () => playing?.nodes[1] === src && stopClip()
  off.onended = over
  // (a call or another app can cut it off without a word: it's over all the same)
  playing = { nodes: [on, src, off], over: onEnd, late: setTimeout(over, buf.duration * 1000 + 1500) }
}

/** Who to wipe after a match: my own clip, and (from the host) the whole room's. */
export function clearVoice(room: Room, me: string) {
  const path = `${roomPath(room.game, room.code)}/voice`
  remove(ref(db, room.hostId === me ? path : `${path}/${me}`)).catch(() => {})
}

/** the plates' colours by seat, for a game whose score card doesn't say (styles/play.css) */
const SEATS = ['#ff9466', '#93aaff', '#74d09c', '#cba3f2']
/** their own colour in this game, off their score card */
function colourOf(uid: string, seat: number) {
  const card = document.querySelector(`[data-ops-face="${CSS.escape(uid)}"]`)
  const css = card && getComputedStyle(card)
  // (Ludo's plates go by their yard)
  return css?.getPropertyValue('--yard').trim() || css?.getPropertyValue('--c').trim() || SEATS[seat % 4]
}

type Heard = { id: number; uid: string; who: string; colour: string; clip: Clip; playing: boolean; blocked: boolean }

/** `listen`: a watcher hears the players' notes but has no mic */
export function VoiceNotes({ game, code, pid, names, listen }: { game: string; code: string; pid: string; names?: Record<string, string>; listen?: boolean }) {
  const base = `${roomPath(game, code)}/voice`
  const [rec, setRec] = useState<{ start: number } | null>(null)
  const [now, setNow] = useState(0)
  /** a word on its screen, and the same in full for a screen reader */
  const [note, setNote] = useState<{ word: string; full: string } | null>(null)
  const [heard, setHeard] = useState<Heard | null>(null)
  const [auto, setAuto] = useState(() => load(KEYS.voice) !== 'off')
  const autoRef = useRef(auto)
  autoRef.current = auto
  const namesRef = useRef(names)
  namesRef.current = names
  const live = useRef<{ rec: MediaRecorder; stream: MediaStream; start: number; stop: ReturnType<typeof setTimeout> } | null>(null)
  const want = useRef(false)
  const asking = useRef(false)
  const sentAt = useRef(0)
  const wipe = useRef<ReturnType<typeof setTimeout>>(undefined)
  const seen = useRef<Record<string, number> | null>(null)
  const nextId = useRef(0)
  const faces = useRoomFaces(game, code)
  const facesRef = useRef(faces)
  facesRef.current = faces
  // notes wait their turn: behind the one that's playing, and behind you while you talk
  const queue = useRef<Heard[]>([])
  const busy = useRef(false)
  const press = useRef<{ tap: () => void; hold?: ReturnType<typeof setTimeout> } | null>(null)

  // any tap unlocks playback, so a note can play without its own tap (an iPhone wants the end of the touch)
  useEffect(() => {
    const away = () => {
      if (document.visibilityState !== 'hidden') return
      stale = true
      stopClip() // it mustn't carry on from the lock screen
    }
    const taps = ['pointerdown', 'touchend', 'click'] as const
    for (const t of taps) window.addEventListener(t, unlock, true)
    document.addEventListener('visibilitychange', away)
    const off = onMicEnd(() => {
      stopClip()
      // a new one now, for a note that comes before the next tap, and again on that tap
      stale = true
      if (!ctx) return
      ctx.close().catch(() => {})
      ctx = null
      wake()
      next()
    })
    return () => {
      for (const t of taps) window.removeEventListener(t, unlock, true)
      document.removeEventListener('visibilitychange', away)
      off()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // a word shows for a moment
  const say = (word: string, full = word) => {
    const n = { word, full }
    setNote(n)
    setTimeout(() => setNote((x) => (x === n ? null : x)), 1800)
  }

  // someone else's new clip: it plays through the walkie-talkie, unless notes are muted
  useEffect(
    () =>
      onValue(ref(db, base), (snap) => {
        const all = (snap.val() ?? {}) as Record<string, Clip>
        const before = seen.current
        seen.current = Object.fromEntries(Object.entries(all).map(([u, c]) => [u, c.n]))
        if (!before) return // what was already there when we arrived isn't news
        for (const [u, c] of Object.entries(all)) {
          if (u === pid || c.n === before[u] || !c.a || Date.now() - c.n > KEEP_MS) continue
          if (!autoRef.current) continue
          queue.current.push({ id: nextId.current++, uid: u, who: namesRef.current?.[u] ?? 'Opponent', colour: colourOf(u, facesRef.current[u]?.seat ?? 1), clip: c, playing: false, blocked: false })
          next()
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [base, pid],
  )

  function next() {
    if (busy.current || micIsOpen()) return
    const h = queue.current.shift()
    if (!h) return
    navigator.vibrate?.(40)
    start(h)
  }

  function start(h: Heard) {
    busy.current = true
    setHeard({ ...h, playing: true, blocked: false })
    play(h.clip, () => setHeard((x) => (x?.id === h.id ? { ...x, playing: false } : x))).catch(() => setHeard((x) => (x?.id === h.id ? { ...x, playing: false, blocked: true } : x)))
  }

  // a moment after it ends: the next one, or the walkie-talkie tucks itself away
  useEffect(() => {
    if (!heard || heard.playing) return
    const t = setTimeout(
      () => {
        setHeard(null)
        busy.current = false
        next()
      },
      heard.blocked ? 12_000 : 350,
    )
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [heard])

  // the recording timer
  useEffect(() => {
    if (!rec) return
    const t = setInterval(() => setNow(Date.now()), 200)
    return () => clearInterval(t)
  }, [rec])

  // leaving the match: stop recording, take my clip with me
  useEffect(
    () => () => {
      want.current = false
      clearTimeout(press.current?.hold)
      queue.current = []
      const l = live.current
      if (l) {
        clearTimeout(l.stop)
        l.rec.onstop = null
        if (l.rec.state !== 'inactive') l.rec.stop()
        stopMic(l.stream)
      }
      clearTimeout(wipe.current)
      remove(ref(db, `${base}/${pid}`)).catch(() => {})
    },
    [base, pid],
  )

  const send = (blob: Blob, type: string, ms: number) => {
    const reader = new FileReader()
    reader.onload = () => {
      const a = String(reader.result).split(',')[1] ?? ''
      if (!a) return
      if (a.length > MAX_CHARS) return say('TOO LONG', 'Too long, try a shorter one')
      sentAt.current = Date.now()
      set(ref(db, `${base}/${pid}`), { a, t: type || blob.type || 'audio/mp4', n: Date.now(), d: Math.round(ms) } satisfies Clip)
        .then(() => {
          say('SENT', 'Sent')
          mission({ k: 'voice' })
          clearTimeout(wipe.current)
          wipe.current = setTimeout(() => remove(ref(db, `${base}/${pid}`)).catch(() => {}), KEEP_MS)
        })
        .catch(() => say('NOT SENT', 'Couldn’t send it'))
    }
    reader.readAsDataURL(blob)
  }

  /** the mic off, and the game's sounds back to plain sound effects */
  const stopMic = (stream: MediaStream) => {
    stream.getTracks().forEach((t) => t.stop())
    micEnds()
  }

  const begin = async () => {
    if (live.current) return
    // still waiting for the mic from the last press: this one takes it, rather than opening a second mic nobody closes
    if (asking.current) return void (want.current = true)
    const type = recordType()
    if (type === null) return say('NO MIC', 'This browser can’t record')
    if (Date.now() - sentAt.current < COOLDOWN_MS) return say('WAIT', 'Hang on a sec')
    want.current = true
    let stream: MediaStream
    asking.current = true
    micStarts()
    stopClip() // one at a time, like a real one
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
    } catch {
      want.current = false
      asking.current = false
      micEnds()
      return say('ALLOW MIC', 'Allow the mic to send voice notes')
    }
    asking.current = false
    // let go while the phone was asking for the mic: nothing to record yet
    if (!want.current) {
      stopMic(stream)
      return say('HOLD', 'Mic ready: hold to talk')
    }
    let r: MediaRecorder
    try {
      r = new MediaRecorder(stream, { ...(type ? { mimeType: type } : {}), audioBitsPerSecond: 32_000 })
    } catch {
      want.current = false
      stopMic(stream)
      return say('NO MIC', 'Couldn’t start the mic')
    }
    const chunks: Blob[] = []
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    const t0 = Date.now()
    r.onstop = () => {
      stopMic(stream)
      const ms = Date.now() - t0
      if (ms < MIN_MS) return say('HOLD', 'Hold to talk')
      send(new Blob(chunks, { type: r.mimeType || type }), r.mimeType || type, ms)
    }
    try {
      r.start()
    } catch {
      want.current = false
      stopMic(stream)
      return say('NO MIC', 'Couldn’t start the mic')
    }
    live.current = { rec: r, stream, start: t0, stop: setTimeout(finish, MAX_MS) }
    setRec({ start: t0 })
    setNow(t0)
    navigator.vibrate?.(20)
  }

  function finish() {
    want.current = false
    const l = live.current
    live.current = null
    setRec(null)
    if (!l) return
    clearTimeout(l.stop)
    if (l.rec.state !== 'inactive') l.rec.stop()
  }

  const mute = (on: boolean) => {
    setAuto(!on)
    autoRef.current = !on
    save(KEYS.voice, on ? 'off' : 'on')
    if (!on) return say('ON', 'Voice notes are on')
    queue.current = []
    stopClip()
    setHeard(null)
    busy.current = false
    say('MUTED', 'Voice notes are muted')
  }

  // Holding always means talking. A tap plays the note the phone wouldn't, mutes the one that's playing, or
  // turns them back on; when it would mean one of those, talking waits to see that it isn't a tap.
  const down = () => {
    const h = heard
    const tap = !auto ? () => mute(false) : h?.blocked ? () => start(h) : h ? () => mute(true) : null
    if (tap) {
      press.current = {
        tap,
        hold: listen
          ? undefined
          : setTimeout(() => {
              press.current = null
              begin()
            }, HOLD_MS),
      }
    } else if (!listen) begin()
  }
  const up = (tapped = true) => {
    const p = press.current
    press.current = null
    if (!p) return finish()
    clearTimeout(p.hold)
    if (tapped) p.tap()
  }
  const isKey = (e: KeyboardEvent) => e.key === ' ' || e.key === 'Enter'

  const left = rec ? Math.ceil((MAX_MS - Math.min(MAX_MS, now - rec.start)) / 1000) : 0
  const shows: WalkieShows = rec
    ? { is: 'talking', left }
    : heard
      ? { is: 'hearing', name: heard.who, face: faces[heard.uid], colour: heard.colour, stuck: heard.blocked }
      : note && { is: 'word', word: note.word }
  const talk = listen ? '' : ', hold to talk'

  return (
    <Portal>
      <Walkie
        game={game}
        shows={shows}
        muted={!auto}
        away={!!listen && !shows && auto}
        aria-pressed={!!rec}
        aria-label={!auto ? `Voice notes are muted: tap to turn them on${talk}` : heard ? `${heard.who}’s voice note: tap to ${heard.blocked ? 'play it' : 'mute notes'}${talk}` : 'Hold to send a voice note'}
        onPointerDown={(e) => {
          if (e.button !== 0) return
          e.preventDefault()
          // letting go counts wherever the pointer has slid to
          e.currentTarget.setPointerCapture?.(e.pointerId)
          down()
        }}
        onPointerUp={() => up()}
        onPointerCancel={() => up(false)}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => isKey(e) && (e.preventDefault(), !e.repeat && down())}
        onKeyUp={(e) => isKey(e) && up()}
      />
      <span className="walkie__says" aria-live="polite">{rec ? 'Talking, let go to send' : heard ? (heard.blocked ? `${heard.who} sent a voice note, tap to play` : `${heard.who} is talking`) : note?.full}</span>
    </Portal>
  )
}
