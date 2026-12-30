import { useEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { seatedPlayers, stillIn, type Room } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { shareLink, shareMessage } from '../../match/share'
import { ResultActions } from '../../match/ResultActions'
import { useRivalryMulti } from '../../match/useRivalry'
import type { CardInput, SeatN } from '../../match/shareCard'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession, useVsOps } from '../../match/session'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useAwayPlayers } from '../../match/useOpponentAway'
import type { Table } from './board3d/scene'
import { Backs, Card, Hand, TrickPips } from './Cards'
import { SparTable } from './SparTable'
import { DECK_SIZE, HAND, lockDeck, newKey, readHand, relockDeck, stripAll, stripLocks, verifyDeal } from './deal'
import { sparFeats } from './feats'
import {
  SWAP_MS,
  TRICKS,
  SUIT_NAMES,
  byCard,
  canDrop,
  canSwap,
  cardLabel,
  catcher,
  chainOf,
  checkDrops,
  checkPlays,
  checkSwaps,
  dealLocal,
  dealNo,
  dealt,
  drawFive,
  drop,
  dropAll,
  dropOrder,
  finishLabel,
  forfeit,
  goneOf,
  oneRoundPack,
  roundsLeft,
  usedIn,
  freshLive,
  leaderOf,
  matchOver,
  nextRound,
  noTen,
  outOf,
  postCheck,
  handTo,
  play,
  toPlay,
  playable,
  playsOf,
  postLock,
  postStrip,
  postSwap,
  remaining,
  revealKey,
  roundSeats,
  seatsOf,
  shuffledHands,
  sk,
  suitOf,
  swap,
  swapTurn,
  swapping,
  swapsOf,
  trickAt,
  trickWinner,
  type Live,
  type Past,
  type Play,
} from './engine'
import '../../styles/spar.css'

const GAME = 'spar'
/** The deciding trick stays up this long before the results: it has to be slapped down, and the lights come back. */
const RESULT_MS = 4200
/** a card that never reports landing (the page was asleep) stops being waited for */
const LAND_MS = 2600
/** how long the card that caught a drop lies on it before going back to its owner, when the round goes on */
const CAUGHT_MS = 2600

export interface SparState {
  target: number
  match: number
  live: Live
  ready?: Record<string, boolean>
}

/** `seats`: who's playing, in seat order. The first lead moves one seat round the table each match. */
export function initialSparState(target = 10, match = 1, seats: number[] = [0, 1]): SparState {
  return { target, match, live: freshLive(target, seats, seats[(match - 1) % seats.length]) }
}

/* ── This deal's key: only ever on this device ──────────────────────── */
// sessionStorage: survives a refresh mid-round, never leaves this tab
const keySlot = (id: string) => `lvs_spar:${id}`
function loadKey(id: string): string | null {
  try {
    return sessionStorage.getItem(keySlot(id))
  } catch {
    return null
  }
}
function saveKey(id: string, k: string) {
  try {
    sessionStorage.setItem(keySlot(id), k)
  } catch {
    /* storage blocked: the key lives in memory for this page only */
  }
}

export function SparMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as SparState
  const live = st.live
  const r = live.cur
  const plays = playsOf(r)
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const local = session.local
  // watching someone else's match: no side, no hand, and this phone never takes part in the deal
  const watching = !!session.watching
  const noYou = local || watching
  // against Ops there's no other phone to keep secrets from: deal on this device, like pass & play
  // (Ops' brain only ever reads her own hand)
  const vsOps = useVsOps()
  const open = local || vsOps
  const players = seatedPlayers(room)
  // by who sat down, not seats: a room opened for four can start with two
  const many = players.filter(Boolean).length > 2
  const name = (s: number) => players[s]?.name ?? `Player ${s + 1}`
  const mine = (s: number) => !noYou && s === me.seatN
  const who = (s: number) => (mine(s) ? 'You' : name(s))
  /** "You take it", "Ama takes it" */
  const says = (s: number, you: string, they: string) => `${who(s)} ${mine(s) ? you : they}`
  // whose cards are on screen: online that's you; on one device it's whoever holds the phone (a watcher sees seat 0's side, face down)
  const view = me.seatN
  const seats = seatsOf(live)
  const dealtIn = roundSeats(live)
  const n = dealtIn.length
  const chain = chainOf(live)

  const over = matchOver(live)
  const showResults = useHold(over, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(over ? !showResults : !abandoned)
  const others = open ? [] : stillIn(room).filter((p) => p.id !== me.id)
  const away = useAwayPlayers(GAME, room.code, others, inMatch)
  // with three or more still in, someone dropping is dealt out rather than ending the match
  const carryOn = others.length >= 2

  // someone left the room (or dropped): deal them out of the match. Any phone can; it only lands once.
  const outKey = Object.keys(room.out ?? {}).join(',')
  useEffect(() => {
    for (const s of seats) {
      const p = players[s]
      if (p && room.out?.[p.id] && !watching) session.move<Live>((cur) => drop(cur, s)).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outKey, seats.join(','), session])

  /* ── the key and the hand ── */
  const roundId = `${room.code}:${room.createdAt}:${st.match}:${dealNo(live)}`
  const memKeys = useRef<Record<string, string>>({})
  const getKey = (create: boolean) => {
    let k = memKeys.current[roundId] ?? loadKey(roundId)
    if (!k && create) {
      k = newKey()
      saveKey(roundId, k)
    }
    if (k) memKeys.current[roundId] = k
    return k
  }
  const myKey = open || watching ? null : getKey(false)
  // my lock is already on the deck, but the key that takes it off isn't on this device
  const lost = !open && !watching && live.phase !== 'done' && !myKey && chain.includes(view) && chain.indexOf(view) < (r.locked ?? 0)

  const myPos = dealtIn.indexOf(view)
  // after a No 10 swap my hand is the new five, once every other phone has taken its lock off them
  const mySwap = r.swaps?.[sk(view)]
  const mySlots = !open && !watching && dealt(live) && myPos >= 0 ? (mySwap ? (swapping(live, view) ? null : (mySwap.cards ?? null)) : r.dealt!.slice(myPos * HAND, myPos * HAND + HAND)) : null
  const slotSig = mySlots?.join(',')
  const myCards = useMemo<number[] | null>(() => {
    if (open) return r.hands?.[view] ?? null
    return mySlots && myKey ? readHand(mySlots, myKey) : null
    // the dealt cards only change once a deal; key them by value, not by snapshot object
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, r.hands, view, slotSig, myKey])
  const hand = myCards ? remaining(myCards, plays, view).sort(byCard) : []
  const legal = playable(hand, plays, n)

  /* ── No 10: the low cards lie on the table for everyone to see before the new ones come ── */
  const swaps = swapsOf(r)
  // how many of this round's swaps have been shown (a page opened mid-round doesn't go back over them)
  const [showed, setShowed] = useState({ round: roundId, n: swaps.length })
  const showedN = showed.round === roundId ? showed.n : 0
  const nextLow = swaps[showedN]
  const skipLow = !!nextLow && (live.phase !== 'play' || plays.some((p) => p.s === nextLow.s))
  const low = nextLow && !skipLow ? nextLow : null
  const lowKey = nextLow ? `${roundId}:${showedN}` : ''
  const lowPending = !!low && !!swapping(live, low.s)
  const [seenLow, setSeenLow] = useState('')
  useEffect(() => {
    if (!lowKey) return
    const t = setTimeout(() => setSeenLow(lowKey), SWAP_MS)
    return () => clearTimeout(t)
  }, [lowKey])
  useEffect(() => {
    if (lowKey && (skipLow || (seenLow === lowKey && !lowPending))) setShowed({ round: roundId, n: showedN + 1 })
  }, [lowKey, skipLow, seenLow, lowPending, roundId, showedN])
  /** my own new cards are still to come */
  const drawing = !watching && swaps.slice(showedN).some((w) => w.s === view)

  /* ── the deal: each phone does its part as soon as it's its turn round the chain ── */
  const unlockNew = swapTurn(live)
  const step = open || watching || myPos < 0
    ? null
    : live.phase === 'play'
      ? unlockNew?.next === view && 'swap'
      : live.phase === 'deal'
      ? !r.dealt
        ? chain[r.locked ?? 0] === view && 'lock'
        : chain[r.stripped ?? 0] === view && 'strip'
      : live.phase === 'done' && r.forfeitBy === undefined && !r.keys?.[sk(view)] && 'reveal'
  useEffect(() => {
    if (!step) return
    // a beat first, so the screen paints before the number crunching
    const t = setTimeout(() => {
      const seat = view
      if (step === 'lock') {
        const k = getKey(true)!
        const deck = r.deck ? relockDeck(r.deck, k) : lockDeck(k, goneOf(r))
        session.move<Live>((cur) => postLock(cur, seat, deck)).catch(() => {})
      } else if (step === 'strip' && r.dealt) {
        const k = getKey(false)
        if (!k) return
        const cards = stripLocks(r.dealt, dealtIn.indexOf(seat), k)
        session.move<Live>((cur) => postStrip(cur, seat, cards)).catch(() => {})
      } else if (step === 'swap' && unlockNew) {
        const k = getKey(false)
        if (!k) return
        const cards = stripAll(unlockNew.cards, k)
        session.move<Live>((cur) => postSwap(cur, seat, unlockNew.owner, cards)).catch(() => {})
      } else if (step === 'reveal') {
        const k = getKey(false)
        if (k) session.move<Live>((cur) => revealKey(cur, seat, k)).catch(() => {})
      }
    }, 60)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, roundId, r.locked, r.stripped, unlockNew?.owner, unlockNew?.stripped])

  // one device: deal in the open
  const deals = dealNo(live)
  useEffect(() => {
    if (!open || live.phase !== 'deal') return
    const hands = shuffledHands(dealtIn, goneOf(r))
    session.move<Live>((cur) => dealLocal(cur, hands))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, live.phase, live.round, deals, session])

  // waiting on another phone during the deal: say so if it's slow
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (open || live.phase !== 'deal') return
    const t = setTimeout(() => setSlow(true), 3000)
    return () => clearTimeout(t)
  }, [open, live.phase, r.locked, r.stripped, deals])

  /* ── the end-of-round check, once every key is out ── */
  const [check, setCheck] = useState<{ ok: true; cards: number[] } | { ok: false; msg: string; cards?: number[] } | null>(null)
  /** what the next round's pack should be without, by this phone's own check */
  const expect = useRef<{ round: string; gone: number[] } | null>(null)
  const allKeys = dealtIn.every((s) => r.keys?.[sk(s)])
  // someone left before showing their key: the deal can't be checked
  const keyGone = live.phase === 'done' && !allKeys ? dealtIn.find((s) => !r.keys?.[sk(s)] && !seats.includes(s)) : undefined
  useEffect(() => {
    setCheck(null)
    if (open || live.phase !== 'done' || !allKeys || r.forfeitBy !== undefined) return
    let alive = true
    const t = setTimeout(() => {
      const v = verifyDeal({ deck: r.deck ?? [], dealt: r.dealt ?? [], keys: dealtIn.map((s) => r.keys![sk(s)]), gone: goneOf(r), swaps: swaps.map((w) => ({ pos: dealtIn.indexOf(w.s), cards: w.cards ?? [] })) })
      let bad: { s: number; why: string } | null = null
      if (!('error' in v)) {
        const bySeat: number[][] = []
        const first: number[][] = []
        dealtIn.forEach((s, i) => ((bySeat[s] = v.hands[i]), (first[s] = v.first[i])))
        bad = checkSwaps(r, first) ?? checkPlays(plays, bySeat, n) ?? checkDrops(r, bySeat)
      }
      if (!alive) return
      const gone = goneOf(r)
      const known = expect.current?.round === `${st.match}:${live.round}` ? expect.current.gone : null
      if (gone.length && known && (gone.length !== known.length || !gone.every((c) => known.includes(c)))) return setCheck({ ok: false, msg: 'The deal doesn’t check out: the wrong cards were left out of the pack.' })
      const cards = 'error' in v ? undefined : [...v.hands.flat(), ...swaps.flatMap((w) => w.old)]
      if (cards) expect.current = { round: `${st.match}:${live.round + 1}`, gone: [...gone, ...cards] }
      if ('error' in v) setCheck({ ok: false, msg: 'The deal doesn’t check out — the shuffle wasn’t fair.' })
      else if (bad) setCheck({ ok: false, msg: `${name(bad.s)} ${bad.why}.`, cards })
      else setCheck({ ok: true, cards: cards! })
    }, 120)
    return () => {
      alive = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, live.phase, allKeys, roundId])

  /* ── playing a card: tap to lift, tap again to play ── */
  const [picked, setPicked] = useState<number | null>(null)
  // a card that doesn't follow suit was tapped: say why for a moment
  const [no, setNo] = useState<number | null>(null)
  useEffect(() => {
    if (no === null) return
    const t = setTimeout(() => setNo(null), 2800)
    return () => clearTimeout(t)
  }, [no])
  useEffect(() => {
    setPicked(null)
    setNo(null)
  }, [plays.length, deals])
  const canPlay = toPlay(live)
  const myTurn = canPlay.includes(view) && !!myCards && !drawing
  // where on the page the card was, so it flies to the table from there
  const handRef = useRef<HTMLDivElement>(null)
  const from = useRef<{ x: number; y: number; w: number } | null>(null)
  const leaveFrom = (el?: Element | null) => {
    const b = el?.getBoundingClientRect()
    const w = el?.querySelector<HTMLElement>('.sp-card')?.offsetWidth
    if (b && w) from.current = { x: b.left + b.width / 2, y: b.top + b.height / 2, w }
  }
  const pick = (k: number, el: Element) => {
    setArm(null)
    setNo(null)
    if (picked !== k) {
      setPicked(k)
      sound('tap')
      return
    }
    setPicked(null)
    leaveFrom(el)
    const h = myCards ?? undefined
    session.move<Live>((cur) => play(cur, view, k, h)).catch(() => {})
  }

  const refuse = (k: number) => {
    setArm(null)
    setPicked(null)
    setNo(k)
    sound('tick')
  }

  /* ── drop all: lay every card down on your lead; Gba (−3) if anyone could take a trick ── */
  const outs = outOf(r)
  const iAmOut = !watching && outs.includes(view)
  // always on offer, safe or not: a button that only showed when it was would give the others' hands away
  const dropOk = myTurn && canDrop(live, view, hand.length)
  // no 10 in your hand: swap all five, any time before your first card (on one device, when it's your go)
  const lowHand = !watching && !drawing && !!myCards && plays.every((p) => p.s !== view) && noTen(hand)
  const swapOk = lowHand && (!local || canPlay.includes(view)) ? canSwap(live, view) : false
  /** which of the two is asking "sure?" (Cancel, a card or the table calls it off) */
  const [armed, setArm] = useState<'drop' | 'swap' | null>(null)
  useEffect(() => setArm((a) => (a === 'drop' ? null : a)), [plays.length, live.turn])
  useEffect(() => setArm(null), [deals, view])
  const dropArm = armed === 'drop' && dropOk
  const swapArm = armed === 'swap' && swapOk === true
  const ask = (what: 'drop' | 'swap') => {
    setArm(what)
    setPicked(null)
    sound('tap')
  }
  const swapNow = () => {
    if (!swapArm) return ask('swap')
    setArm(null)
    sound('tap')
    leaveFrom(handRef.current?.querySelector('.sp-hand'))
    const old = [...hand]
    session.move<Live>((cur) => swap(cur, view, old, open ? drawFive(cur.cur) : undefined)).catch(() => {})
  }
  const dropAllNow = () => {
    if (!dropArm) return ask('drop')
    setArm(null)
    sound('tap')
    leaveFrom(handRef.current?.querySelector('.sp-hand'))
    const cards = [...hand]
    const h = myCards ?? undefined
    const all = open ? r.hands : undefined
    session.move<Live>((cur) => dropAll(cur, view, cards, h, all)).catch(() => {})
  }
  // online: someone dropped — this phone checks its own hand and answers (the card that takes a trick, or none)
  const d = r.drop
  const mustCheck = !open && !watching && live.phase === 'play' && !!d && d.s !== view && dealtIn.includes(view) && !outs.includes(view) && r.checks?.[sk(view)] === undefined && !!myCards
  useEffect(() => {
    if (!mustCheck || !d) return
    const c = catcher(d.cards, hand)
    const seat = view
    session.move<Live>((cur) => postCheck(cur, seat, c ?? -1)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mustCheck, roundId])
  const [slowCheck, setSlowCheck] = useState(false)
  useEffect(() => {
    setSlowCheck(false)
    if (!d || live.phase !== 'play') return
    const t = setTimeout(() => setSlowCheck(true), 3000)
    return () => clearTimeout(t)
  }, [d, live.phase])
  // the stack opened up to read (by seat); tapping it again or anywhere else closes it
  const [openPile, setOpenPile] = useState<number | null>(null)
  useEffect(() => setOpenPile(null), [deals])
  const pileAt = useRef<((x: number, y: number) => number | null) | null>(null)
  // whose pile the pointer is on (the flat table's piles are buttons of their own)
  const pileUnder = (e: MouseEvent) => ((e.target as Element).closest('button, a, .sp-mine') ? null : (pileAt.current?.(e.clientX, e.clientY) ?? null))
  const tapTable = (e: MouseEvent) => {
    if (!(e.target as Element).closest('.sp-mine')) setArm(null)
    if ((e.target as Element).closest('.sp-pile')) return
    const s = pileUnder(e)
    if (s !== null) sound('tap')
    setOpenPile(s === openPile ? null : s)
  }
  const gbaCount = r.gba?.length ?? 0
  // a card is still in the air when what it does is already known: nobody's told until it lands
  const newest = `${roundId}:${live.phase === 'done' ? 'done' : ''}:${plays.length}:${d ? 1 : 0}:${gbaCount}`
  const [landed, setLanded] = useState(newest)
  const settled = landed === newest
  useEffect(() => {
    if (settled) return
    const t = setTimeout(() => setLanded(newest), LAND_MS)
    return () => clearTimeout(t)
  }, [settled, newest])
  const done = live.phase === 'done' && settled
  // the round goes on after a Gba: how many of the cards that caught someone have gone back to their owners
  const [lifted, setLifted] = useState(0)
  useEffect(() => {
    if (!gbaCount || !settled || lifted === gbaCount) return
    const t = setTimeout(() => setLifted(gbaCount), CAUGHT_MS)
    return () => clearTimeout(t)
  }, [settled, lifted, gbaCount])
  const told = useRef(live.scores)
  if (settled || !(live.phase === 'done' || gbaCount)) told.current = live.scores
  const scores = told.current

  const seenGba = useRef(gbaCount)
  useEffect(() => {
    if (landed !== newest) return
    if (gbaCount > seenGba.current) sound('error')
    seenGba.current = gbaCount
  }, [gbaCount, sound, landed, newest])

  // sounds: tricks won and lost, and the end of a round
  const seenRef = useRef({ n: plays.length, phase: live.phase })
  useEffect(() => {
    if (!settled) return
    const seen = seenRef.current
    if (plays.length > seen.n && plays.length % n === 0) {
      const w = trickWinner(plays.slice(-n))
      if (live.phase !== 'done') sound(noYou || w === me.seatN ? 'find' : 'tick')
    }
    if (live.phase === 'done' && seen.phase !== 'done') {
      sound((noYou ? r.winner !== undefined : r.winner === me.seatN) ? 'findBig' : 'end')
    }
    seenRef.current = { n: plays.length, phase: live.phase }
  }, [settled, plays, n, live.phase, r.winner, me.seatN, noYou, sound])

  // pass & play: cover your hand whenever the phone changes hands
  const [holder, setHolder] = useState<string | null>(null)
  const holdKey = `${deals}:${live.turn}`
  const cover = local && inMatch && live.phase === 'play' && holder !== holdKey

  const card = (s: number, meta: string) => {
    const p = players[s]
    if (!p) return null
    const gone = !seats.includes(s)
    return (
      <ScoreCard
        key={s}
        p={p}
        you={mine(s)}
        active={local && inMatch && canPlay.includes(s)} turn={inMatch && canPlay.includes(s)}
        value={scores[s] ?? 0}
        meta={gone ? 'left' : meta}
      />
    )
  }
  const scoreboard = many ? (
    <div className="sp-hud-many">{players.map((_, s) => card(s, 'points'))}</div>
  ) : (
    <>
      {card(0, 'points')}
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      {card(1, 'points')}
    </>
  )

  if (abandoned && !over) return <MatchEnded room={room} me={me} seats={players} exit={exit} scoreboard={scoreboard} />
  if (showResults) return <Results room={room} me={me} st={st} players={players} exit={exit} />

  const strip = (s: number) => (
    <div className={`ch-strip${inMatch && canPlay.includes(s) ? ' ch-strip--turn' : ''}`}>{card(s, `of ${live.target}`)}</div>
  )
  const hud = many ? (
    <div className="sp-hud-many">{players.map((_, s) => card(s, `of ${live.target}`))}</div>
  ) : (
    <div className="duo-cards">
      {strip(0)}
      <span className="duo-game">Round {live.round + 1}</span>
      {strip(1)}
    </div>
  )

  /* ── what's on the table ── */
  const trickNo = Math.floor(plays.length / n)
  const partial = plays.length % n
  const shown: Play[] = partial ? plays.slice(plays.length - partial) : plays.slice(-n)
  const shownWinner = shown.length === n ? trickWinner(shown) : null
  const winners = Array.from({ length: trickNo }, (_, t) => trickWinner(trickAt(plays, t, n)))
  const leading = partial === 0
  const ledSuit = leading ? null : suitOf(plays[plays.length - partial].c)
  const last = trickNo === TRICKS - 1

  // a Gba that's just happened: nothing has been played since
  const caught = live.phase === 'play' && r.gba?.length && r.gba[r.gba.length - 1].at === plays.length ? r.gba[r.gba.length - 1] : null
  const lastGba = r.gba?.[r.gba.length - 1]
  // one-on-one Gba ended the round
  const gbaEnded = live.phase === 'done' && (live.past ?? []).at(-1)?.gba !== undefined
  /**
   * Each player's stack this round, as on a real table: every card they've played, the latest on top.
   * A drop adds its cards in the order they'd be played (a winning one is laid out that way already),
   * so the card for the last trick ends up on top.
   */
  const pileOf = (s: number) => {
    if (low?.s === s) return low.old
    const own = plays.filter((p) => p.s === s && !p.x).map((p) => p.c)
    const dr = d?.s === s ? d : r.gba?.find((g) => g.s === s)
    if (!dr) return own
    return [...own, ...(dr === d && live.phase === 'done' ? dr.cards : dropOrder(dr.cards).order)]
  }
  /* ── the 3D table: the same cards, in the order they came down ── */
  const best = shown.length && !d ? shown.filter((p) => !p.x).find((p) => p.s === trickWinner(shown))?.c : undefined
  const dropped = [...(r.gba ?? []), ...(d ? [d] : [])].flatMap((g) => (g === d && live.phase === 'done' ? g.cards : dropOrder(g.cards).order).map((c) => ({ s: g.s, c })))
  // pass & play: the table stays put while the phone goes round it
  const near = local ? dealtIn[0] : dealtIn.includes(view) ? view : dealtIn[0]
  const round3 = [...dealtIn.slice(dealtIn.indexOf(near)), ...dealtIn.slice(0, dealtIn.indexOf(near))]
  const holding = local ? (cover ? -1 : live.turn) : near
  const table: Table = {
    key: roundId,
    phase: live.phase,
    seats: round3,
    names: round3.map((s) => who(s) + (outs.includes(s) ? ' · out' : '')),
    low: low && { s: low.s, cards: low.old },
    plays: [...plays.filter((p) => !p.x).map(({ s, c }) => ({ s, c })), ...dropped],
    left: players.map((_, s) => (s === holding || !dealtIn.includes(s) || outs.includes(s) || d?.s === s || low?.s === s ? 0 : TRICKS - plays.filter((p) => p.s === s).length)),
    best: best ?? (d && live.phase === 'done' ? d.cards[d.cards.length - 1] : null),
    tense: live.phase === 'play' && trickNo === TRICKS - 1,
    caught: lastGba && (gbaEnded || (caught && lifted !== gbaCount)) ? { by: lastGba.by, s: lastGba.s, c: lastGba.c } : null,
    power: over && settled,
    pack: DECK_SIZE - goneOf(r).length,
  }

  /* ── the pack: how long till it's shuffled again (never which cards have gone: remembering them is the game) ── */
  const more = roundsLeft(live)
  const packNote = oneRoundPack(live) || over ? '' : more ? `${more} more round${more > 1 ? 's' : ''} in this pack` : live.phase === 'done' ? 'Next round: a full shuffle' : 'Last round in this pack'
  // cards nobody laid down only come out with the keys, and the pack can't go on till they have
  const waitForKeys = !open && more > 0 && !usedIn(live) && check === null && keyGone === undefined && r.forfeitBy === undefined

  // who led the trick on now
  const leadNow = partial ? plays[plays.length - partial].s : live.turn
  // the trick's "takes it" stamp, unless a drop or a Gba is what the table's showing
  const trickStamp = !d && !caught && !gbaEnded

  const status = (() => {
    if (live.phase === 'deal') {
      const again = live.redeal ? `Dealing again · ${name(live.redeal.who)} ${live.redeal.why === 'left' ? 'left' : 'lost their cards'}` : null
      return again ?? (goneOf(r).length ? 'Dealing from the pack…' : open || watching ? 'Dealing…' : 'Shuffling…')
    }
    if (live.phase === 'done') return settled ? roundLine(live, who, says) : ''
    if (d) {
      const waiting = dealtIn.filter((s) => s !== d.s && !outs.includes(s) && r.checks?.[sk(s)] === undefined)
      return slowCheck && waiting.length ? `${says(d.s, 'drop', 'drops')} all · waiting for ${andList(waiting.map(name))}’s phone…` : `${says(d.s, 'drop', 'drops')} all · checking…`
    }
    if (caught && !settled) return `${says(caught.s, 'drop', 'drops')} all…`
    if (caught && lifted !== gbaCount) return `Gba! ${mine(caught.by) ? 'Your' : `${name(caught.by)}’s`} ${cardLabel(caught.c)} catches ${noYou || caught.s !== me.seatN ? name(caught.s) : 'you'} · −3`
    if (low) return lowPending && seenLow === lowKey ? `Waiting for ${unlockNew ? `${mine(unlockNew.next) ? 'your' : `${name(unlockNew.next)}’s`} phone` : 'the pack'}…` : `${says(low.s, 'have', 'has')} no 10 · new cards`
    const lastNote = last && canPlay.length < 3 ? ' · last trick' : ''
    if (leading && (noYou || live.turn !== me.seatN)) return `${name(live.turn)} leads${lastNote}`
    if (!leading && (noYou || !canPlay.includes(me.seatN))) return `${local ? '' : 'Waiting for '}${andList(canPlay.map(name))}${local ? ' to play' : ''}${lastNote}`
    if (last && hand.length === 1) return 'Last card. Slap it.'
    if (leading) return 'Your lead'
    const canFollow = hand.some((c) => suitOf(c) === ledSuit)
    return canFollow ? `Follow ${SUIT_NAMES[ledSuit!]}` : `No ${SUIT_NAMES[ledSuit!]}: play any card`
  })()

  const youAct = !watching && live.phase === 'play' && (local ? !cover : canPlay.includes(me.seatN))
  const opponents = dealtIn.filter((s) => s !== view)

  return (
    <main className={`chm chm--room chm--day duo sp-night${many ? ' sp-night--many' : ''}`} onClick={tapTable} onPointerMove={(e) => e.pointerType === 'mouse' && (e.currentTarget.style.cursor = pileUnder(e) === null ? '' : 'pointer')}>
      {hud}
      <p className={`ch-status duo-say${youAct ? ' ch-status--you' : ''}${done ? ' sp-say--done' : ''}`} role="status">
        {status.trim() && <span key={status}>{status}</span>}
      </p>

      <div className="ch-stage">
      <SparTable table={table} from={from} pileAt={pileAt} onSettled={() => setLanded(newest)}>

      <section className="sp-table" aria-label="Table">
        <div className={`sp-table__top${opponents.length > 1 ? ' sp-table__top--many' : ''}`}>
          {live.phase === 'deal' ? (
            <span className="label sp-table__note">Round {live.round + 1}</span>
          ) : (
            <div className="sp-opps">
              {opponents.map((s) => (
                <Backs key={s} n={TRICKS - plays.filter((p) => p.s === s).length} seat={s} name={outs.includes(s) ? `${name(s)} · out` : name(s)} label={opponents.length > 1 || outs.includes(s)} />
              ))}
            </div>
          )}
          <div className="sp-table__right">
            <TrickPips winners={winners} current={live.phase === 'play' ? trickNo : -1} />
          </div>
        </div>

        <>
            <div className={`sp-trick sp-trick--${n}`}>
              {dealtIn.map((at) => {
                const p = shown.find((x) => x.s === at)
                const won = trickStamp && p && shownWinner === p.s
                const dropped = d?.s === at ? (live.phase === 'done' ? 'wins' : 'drops all') : r.gba?.some((g) => g.s === at) ? 'Gba' : low?.s === at ? 'No 10' : null
                // still to play to the trick on now: their stack shows what they played before
                const waiting = live.phase === 'play' && partial > 0 && !p && !outs.includes(at)
                return (
                  <div key={at} className={`sp-slot sp-slot--${at}${won || dropped === 'wins' ? ' sp-slot--won' : ''}${waiting ? ' sp-slot--waiting' : ''}`}>
                    <span className="sp-slot__who">
                      {who(at)}
                      <em>{outs.includes(at) ? ' · out' : live.phase === 'play' && !d && at === leadNow ? ' · lead' : ''}</em>
                    </span>
                    <Pile cards={pileOf(at)} open={openPile === at} onToggle={() => (sound('tap'), setOpenPile((o) => (o === at ? null : at)))} />
                    {dropped ? (
                      <span className={`sp-slot__stamp${dropped === 'Gba' ? ' sp-slot__stamp--gba' : ''}`}>{dropped}</span>
                    ) : (
                      won && <span className="sp-slot__stamp">{live.phase === 'done' ? 'wins' : 'takes it'}</span>
                    )}
                  </div>
                )
              })}
            </div>
            {(caught || gbaEnded) && lastGba && (
              <p className="sp-gbaline">
                {name(lastGba.by)} holds <Card k={lastGba.c} size="sm" />, so {name(lastGba.s)}’s drop fails
              </p>
            )}
        </>
      </section>
      </SparTable>
      {low && <span className={`sp-no10${low.s === near ? '' : ' sp-no10--across'}`} key={lowKey} aria-hidden="true">No 10</span>}
      {/* a pile on the 3D table, spread out to read (the flat table's piles fan out where they are) */}
      {openPile !== null && pileOf(openPile).length > 0 && (
        <div className="sp-spread" key={openPile} role="status">
          <p>{who(openPile)} played</p>
          <div>
            {pileOf(openPile).map((c, i) => (
              <span key={c} style={{ '--i': i } as CSSProperties}>
                <Card k={c} size="lg" />
              </span>
            ))}
          </div>
        </div>
      )}
      </div>

      <div className={`sp-mine${!plays.length && !local ? ' sp-mine--dealt' : ''}`} ref={handRef}>
        {live.phase === 'done' && !settled ? (
          <div className="sp-hand sp-hand--waiting" aria-hidden="true" />
        ) : live.phase === 'done' ? (
          <div className="sp-done">
            {open && packNote && <p className="sp-check">{packNote}</p>}
            {!open && r.forfeitBy === undefined && (
              <p className={`sp-check${check && !check.ok ? ' sp-check--bad' : ''}`}>
                {keyGone !== undefined
                  ? `${name(keyGone)} left before showing their key, so this deal can’t be checked.`
                  : check === null
                    ? 'Checking the deal…'
                    : check.ok
                      ? `✓ Fair deal · ${packNote || `${n === 2 ? 'both' : 'every'} shuffle and every card checked`}`
                      : check.msg}
              </p>
            )}
            {!over && !watching && (
              <button type="button" className="btn btn--primary btn--lg" disabled={waitForKeys} onClick={() => (sound('tap'), session.move<Live>((cur) => nextRound(cur, check?.cards)).catch(() => {}))}>
                {waitForKeys ? 'One moment…' : <>Next round <span className="keycap">↵</span></>}
              </button>
            )}
          </div>
        ) : lost ? (
          <div className="sp-done">
            <p className="sp-check sp-check--bad">Your cards aren’t on this device any more (the page was opened somewhere else), so you can’t play this round.</p>
            <button type="button" className="btn" onClick={() => session.move<Live>((cur) => forfeit(cur, me.seatN)).catch(() => {})}>
              {n === 2 ? `Give ${name(dealtIn.find((s) => s !== me.seatN)!)} the round` : 'Deal again (costs you a point)'}
            </button>
          </div>
        ) : cover ? (
          <div className="sp-pass">
            <p className="label">Pass the phone</p>
            {/* after the lead, whoever's still to play can take it, in any order */}
            {(canPlay.length > 1 ? canPlay : [live.turn]).map((s, i) => (
              <button
                key={s}
                type="button"
                className={`btn btn--lg${i === 0 ? ' btn--primary' : ''}`}
                onClick={() => {
                  setHolder(`${deals}:${s}`)
                  if (s !== live.turn) session.move<Live>((cur) => handTo(cur, s)).catch(() => {})
                }}
              >
                I’m {name(s)} {i === 0 && <span className="keycap">↵</span>}
              </button>
            ))}
          </div>
        ) : live.phase === 'deal' ? (
          open ? <div className="sp-hand sp-hand--waiting" aria-hidden="true" /> : <DealSteps live={live} whose={(s) => (mine(s) ? 'Your' : `${name(s)}’s`)} slow={slow} />
        ) : watching ? (
          // seat 0's cards stay face down: only their own phone can read them
          dealtIn.includes(view) ? <Backs n={TRICKS - plays.filter((p) => p.s === view).length} seat={view} name={name(view)} label /> : <div className="sp-hand sp-hand--waiting" aria-hidden="true" />
        ) : (
          <>
            <div className={`sp-hintrow${dropArm || swapOk === true ? ' sp-hintrow--ask' : ''}`}>
              <p className="sp-hint">
                {iAmOut
                  ? 'Gba — you sit out the rest of this round'
                  : dropArm
                    ? 'If anyone can beat one, it’s Gba: −3'
                    : swapArm
                      ? 'Everyone will see these five'
                      : no !== null && myTurn && ledSuit !== null
                      ? `You have ${SUIT_NAMES[ledSuit]}, so play one`
                      : myTurn && picked !== null
                        ? `Tap ${cardLabel(picked)} again to play it`
                        : swapOk === true
                          ? 'Nothing above a 9. Swap all five?'
                          : swapOk === 'short'
                            ? 'No 10, but the pack is short'
                            : packNote || ' '}
              </p>
              {swapOk === true && !dropArm && (
                <button type="button" className={`btn sp-dropbtn${swapArm ? ' btn--primary' : ''}`} onClick={swapNow}>
                  {swapArm ? 'Swap all 5, sure?' : 'No 10'}
                </button>
              )}
              {dropOk && !swapArm && (
                <button type="button" className={`btn sp-dropbtn${dropArm ? ' btn--primary' : ''}`} onClick={dropAllNow}>
                  {dropArm ? `Drop all ${hand.length}, sure?` : 'Drop all'}
                </button>
              )}
              {(dropArm || swapArm) && (
                <button type="button" className="btn sp-dropbtn" onClick={() => (sound('tap'), setArm(null))}>
                  Cancel
                </button>
              )}
            </div>
            <Hand key={`${deals}:${mySwap ? 1 : 0}`} cards={iAmOut || d?.s === view || drawing ? [] : hand} legal={legal} enabled={myTurn} selected={picked} onPick={pick} onNo={refuse} no={no} />
          </>
        )}
      </div>

      {away.map((a) => (
        <AwayNote key={a.id} game={GAME} code={room.code} who={a} secs={a.secs} carryOn={carryOn && 'dealt out'} />
      ))}
    </main>
  )
}

/**
 * A player's stack: slanted, the latest card on top and straight. Opened, it fans down so every card
 * can be read, first played at the top.
 */
function Pile({ cards, open, onToggle }: { cards: number[]; open: boolean; onToggle: () => void }) {
  if (!cards.length) return <span className="sp-slot__empty" />
  return (
    <button
      type="button"
      className={`sp-pile${open ? ' is-open' : ''}`}
      style={{ '--n': open ? 1 : cards.length } as CSSProperties}
      onClick={onToggle}
      aria-expanded={open}
      aria-label={`Played: ${cards.map(cardLabel).join(', ')}, last on top. Tap to ${open ? 'close' : 'open'} the stack.`}
    >
      {cards.map((c, i) => (
        <span key={c} className="sp-pile__card" style={{ '--i': i, '--k': cards.length - 1 - i } as CSSProperties}>
          <Card k={c} size="lg" />
        </span>
      ))}
    </button>
  )
}

function DealSteps({ live, whose, slow }: { live: Live; whose: (s: number) => string; slow: boolean }) {
  const r = live.cur
  const chain = chainOf(live)
  const n = chain.length
  const locked = r.locked ?? 0
  const stripped = r.dealt ? (r.stripped ?? 0) : 0
  const two = n === 2
  const gone = goneOf(r).length
  const what = gone ? `the ${DECK_SIZE - gone} cards left` : 'the deck'
  const steps: [boolean, string][] = two
    ? [
        [locked >= 1, `${whose(chain[0])} phone locks and shuffles ${what}`],
        [locked >= 2, `${whose(chain[1])} phone locks ${gone ? 'them' : 'it'} again and reshuffles`],
        [stripped >= 2, 'Each phone unlocks the other’s five cards'],
      ]
    : [
        [locked >= n, `Each phone locks and reshuffles ${what} · ${locked} of ${n}`],
        [stripped >= n, `Each phone unlocks everyone else’s cards · ${stripped} of ${n}`],
      ]
  const now = steps.findIndex(([done]) => !done)
  const waitingOn = !r.dealt ? chain[locked] : stripped < n ? chain[stripped] : null
  return (
    <div className="sp-deal">
      <ol className="sp-deal__steps">
        {steps.map(([done, text], i) => (
          <li key={i} className={done ? 'is-done' : i === now ? 'is-now' : ''}>
            <span className="sp-deal__mark" aria-hidden="true">{done ? '✓' : i + 1}</span>
            {text}
          </li>
        ))}
      </ol>
      <p className="sp-deal__note">
        {slow && waitingOn != null ? `Waiting for ${whose(waitingOn).replace('Your', 'your')} phone…` : two ? 'Neither phone can see the other’s hand.' : 'No phone can see anyone else’s hand.'}
      </p>
    </div>
  )
}

function roundLine(live: Live, who: (s: number) => string, says: (s: number, you: string, they: string) => string) {
  const r = live.cur
  if (r.winner === undefined) return ''
  if (r.forfeitBy !== undefined) return `${says(r.winner, 'take', 'takes')} the round · +1`
  const p0 = (live.past ?? []).at(-1)
  if (p0?.gba !== undefined) return `Gba! ${who(p0.gba)} −3 · ${who(r.winner)} +1`
  if (r.drop && r.winner === r.drop.s) return `${says(r.winner, 'drop', 'drops')} all · +${r.points}${p0 && r.points! > 1 ? ` · ${finishLabel({ ...p0, drop: false })}` : ''}`
  const p = (live.past ?? []).at(-1)
  return `${says(r.winner, 'take', 'takes')} it · +${r.points}${p && p.cards?.length && r.points! > 1 ? ` · ${finishLabel(p)}` : ''}`
}

const pastCards = (p: Past) => (p.forfeit || p.gba !== undefined ? '—' : (p.cards ?? []).map(cardLabel).join(' '))

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, players, exit }: { room: Room; me: Me; st: SparState; players: (Seated | null)[]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const live = st.live
  const s = live.scores
  const seats = seatsOf(live)
  // by who sat down, not seats: a room opened for four can start with two
  const many = players.filter(Boolean).length > 2
  const winner = leaderOf(s, seats)
  // on one device (or watching) the winner is whoever won — there's no "you" to compare against
  const noYou = session.local || !!session.watching
  const iWon = noYou ? winner !== -1 : winner === me.seatN
  const past = live.past ?? []
  const name = (k: number) => players[k]?.name ?? `Player ${k + 1}`

  const cheered = useRef(false)
  useEffect(() => {
    if (iWon && !cheered.current) {
      cheered.current = true
      sound('findBig')
    }
  }, [iWon, sound])

  // a rematch is for everyone still in the room, and starts once they're all ready
  const ready = st.ready ?? {}
  const inRoom = stillIn(room)
  const others = inRoom.filter((p) => p.id !== me.id)
  const imReady = !!ready[me.id]
  const othersReady = others.length > 0 && others.every((p) => ready[p.id])
  const oppGone = room.status === 'abandoned' || !others.length || others.every((p) => !p.online)

  const dealtNext = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealtNext.current || !imReady || !othersReady) return
    dealtNext.current = true
    session.start({ ...initialSparState(st.target, st.match + 1, inRoom.map((p) => p.seat)) })
  }, [session, me.isHost, imReady, othersReady, st.target, st.match, inRoom])

  const rivalry = useRivalryMulti(GAME, room, me, players, s, seats, st.match, undefined, sparFeats(live))
  // standings: those still in by points, then anyone who left
  const standing = [...seats].sort((a, b) => s[b] - s[a])
  const gone = players.flatMap((p, k) => (p && !seats.includes(k) ? [k] : []))
  const scoreLine = many ? standing.map((k) => s[k]).join(' — ') : `${s[0]} — ${s[1]}`
  const cardPlayers = players.flatMap((p, k) => (p ? [{ name: p.name, seat: k as SeatN, score: String(s[k] ?? 0), meta: seats.includes(k) ? 'points' : 'left' }] : []))
  const card: CardInput = {
    game: 'Spar',
    winner: cardPlayers.findIndex((p) => p.seat === winner),
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: cardPlayers,
    detail: { kind: 'rounds', rows: past.slice(-8).map((p) => ({ word: pastCards(p), seat: p.winner as SeatN, note: `+${p.points} ${finishLabel(p)}` })) },
  }
  const message = many ? multiMessage(standing.map(name), winner === -1 ? null : name(winner), scoreLine) : shareMessage('Spar', GAME, [name(0), name(1)], winner, scoreLine)

  return (
    <EndScene
      game={GAME}
      winner={winner}
      places={standing}
      party={iWon}
      note={<>Match {st.match} · Spar · first to {st.target}
        {many ? ` · ${players.filter(Boolean).length} players` : ''}</>}
      title={winner === -1 ? 'Draw' : iWon && !noYou ? 'You win' : `${name(winner)} wins`}
      cast={many ? (
            [...standing, ...gone].map((k) => <ScoreCard key={k} p={players[k]} you={!noYou && k === me.seatN} value={seats.includes(k) ? s[k] ?? 0 : '–'} meta={seats.includes(k) ? 'points' : 'left'} />)
          ) : (
            <>
              <ScoreCard p={players[0]} you={!noYou && me.seatN === 0} value={s[0]} meta="points" />
              <ScoreCard p={players[1]} you={!noYou && me.seatN === 1} value={s[1]} meta="points" />
            </>
          )}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={message}
          oppName={others.map((p) => p.name).join(' & ') || undefined}
          imReady={imReady}
          oppReady={othersReady}
          oppGone={oppGone}
          onReady={() => (sound('tap'), session.ready(me.id))}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    >
      <ol className="sp-rounds">
        {past.map((p, i) => (
          <li key={i} className={`sp-rounds__row sp-rounds__row--${p.winner}`}>
            <span className="sp-rounds__n">{i + 1}</span>
            <span className="sp-rounds__who">{name(p.winner)}</span>
            <strong>{pastCards(p)}</strong>
            <span className="sp-rounds__note">
              +{p.points} {finishLabel(p)}
            </span>
          </li>
        ))}
      </ol>
    </EndScene>
  )
}

/** The share text for a 3–4 player match, names in finishing order. */
function multiMessage(names: string[], winner: string | null, scoreLine: string) {
  const url = `${location.origin}/${GAME}`
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0])
  if (!winner) return `${list(names)} played Spar to a tie at the top (${scoreLine}) on Lash vs Seven. Settle it: ${url}`
  return `${winner} won Spar against ${list(names.filter((x) => x !== winner))} (${scoreLine}) on Lash vs Seven. Think you can do better? ${url}`
}

/** "Kofi", "Kofi & Esi", "Kofi, Esi & Yaw" */
const andList = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`)
