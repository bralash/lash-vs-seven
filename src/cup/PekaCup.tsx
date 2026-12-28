import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { HowToPlay } from '../components/HowToPlay'
import { ArrowLeft, Copy } from '../components/Icons'
import { Modal } from '../components/Modal'
import { TopBar } from '../components/TopBar'
import { preloadPitch } from '../games/football/Board'
import { playerId, signIn } from '../lib/firebase'
import { usePageColour } from '../lib/pageColour'
import { useServerNow } from '../lib/serverTime'
import { useSound } from '../lib/sound'
import { load, save } from '../lib/storage'
import { useAboveKeyboard } from '../lib/useAboveKeyboard'
import { OneDevice } from '../lobby/OneDevice'
import { Code, CodeField, NameField, useSavedName } from '../lobby/Lobby'
import { Note, Somebody, useMyself, Wait } from '../lobby/parts'
import { CODE_LENGTH, normalizeCode } from '../lobby/rooms'
import { CUP_PAY, payCup } from '../match/chips'
import { Confetti } from '../match/Confetti'
import { setFlairOn } from '../match/flair'
import { ShareDialog } from '../match/ShareResult'
import { PekaSign, Trophy } from './art'
import { Bracket } from './Bracket'
import { TakeOut } from '../lobby/TakeOut'
import { createCup, cupUrl, draw, enterTie, joinCup, leaveCup, openTie, settleTie, takeOutOfCup, trackCup, useCup, usePitches, type JoinCup } from './cups'
import { bracket, championOf, FEWEST, isOps, judge, loserOf, MOST, myPlace, NOBODY_MS, outIn, roundName, roundsIn, scoreOf, sizeFor, stillInCup, type Cup, type Pitch, type Place } from './logic'
import { clockOf, CUP_RULES, CupMatchView } from './Match'
import { faceOf } from './people'
import { drawWinner } from './winnerPicture'

/* The Peka Cup, /pekacup: join by one link, the draw on everybody's phone at once, the bracket, and the winner. */

const LAST = 'lvs_cup'
/** one name out of the bowl at a time */
const NAME_MS = 1100
const LEAD_MS = 1500

const WHY: Record<Exclude<JoinCup, 'ok'>, string> = {
  missing: 'That cup doesn’t exist or has closed.',
  started: 'The draw has been made, so nobody else can join.',
  full: 'That cup is full.',
  offline: 'Couldn’t reach the server. Check your connection and try again.',
}

export function PekaCup() {
  const [params, setParams] = useSearchParams()
  const code = normalizeCode(params.get('room') ?? '')
  const [auth, setAuth] = useState<'pending' | 'ready' | 'failed'>('pending')
  const [tries, setTries] = useState(0)
  useEffect(() => {
    let alive = true
    setAuth('pending')
    signIn().then(() => alive && setAuth('ready'), () => alive && setAuth('failed'))
    return () => void (alive = false)
  }, [tries])
  useEffect(preloadPitch, [])

  const go = (c: string) => setParams(c ? { room: c } : {}, { replace: !c })
  if (auth === 'failed') return <Page><Note title="Can’t connect" mood="sorry" actions={<button type="button" className="soft-go" onClick={() => setTries((n) => n + 1)}>Try again</button>}><p>{WHY.offline}</p></Note></Page>
  if (auth === 'pending') return <Page><Wait>Connecting…</Wait></Page>
  if (code.length !== CODE_LENGTH) return <Start onEnter={go} />
  return <InCup key={code} code={code} onExit={() => go('')} />
}

function Page({ children, back, kind = '' }: { children: ReactNode; back?: () => void; kind?: string }) {
  const [rules, setRules] = useState(false)
  usePageColour('#fffaec')
  useAboveKeyboard('.lb', 'form')
  return (
    <div className={`page lobby home ${kind}`}>
      <TopBar
        left={
          <>
            {back ? <button type="button" className="icon-btn" aria-label="Back" onClick={back}><ArrowLeft /></button> : <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>}
            <span className="lb-soft-title">Peka Cup</span>
          </>
        }
        right={<button type="button" className="icon-btn" onClick={() => setRules(true)} aria-label="How the cup works"><span aria-hidden="true">?</span></button>}
      />
      {children}
      {rules && <HowToPlay rules={CUP_RULES} onClose={() => setRules(false)} />}
    </div>
  )
}

/* ── Start one, or join with a code ── */

function Start({ onEnter }: { onEnter: (code: string) => void }) {
  const { name, setName, commit } = useSavedName()
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState<'create' | 'join' | null>(null)
  const [error, setError] = useState('')
  const { play } = useSound()
  const me = useMyself()
  const [last] = useState(() => {
    const [c, at] = (load(LAST) ?? '').split(':')
    return c && Date.now() - Number(at) < 12 * 3600_000 ? c : null
  })
  const fail = (s: string) => {
    setError(s)
    setBusy(null)
    play('error')
  }
  const create = async (e: FormEvent) => {
    e.preventDefault()
    const n = commit()
    if (!n) return fail('Add your name first.')
    setBusy('create')
    setError('')
    try {
      const c = await createCup(n)
      play('join')
      onEnter(c)
    } catch {
      fail('Couldn’t start a cup. Check your connection and try again.')
    }
  }
  const join = async (c: string) => {
    const n = commit()
    if (!n) return fail('Add your name first.')
    setBusy('join')
    setError('')
    const res = await joinCup(c, n)
    // a cup that has started can still be watched
    if (res !== 'ok' && res !== 'started') return fail(WHY[res])
    play('join')
    onEnter(c)
  }
  return (
    <Page>
      <main className="lb screen-in">
        <section className="lb-top lb-top--say cup-top">
          <div className="lb-top__text">
            <PekaSign />
            <h1>The Peka Cup</h1>
            <p>Football knockout. 3 to 8 friends, one winner.</p>
          </div>
          <span className="cup-top__who"><Trophy /><Somebody {...me} mood="win" /></span>
        </section>
        <div className="lb-do">
          <form className="lb-do" onSubmit={create}>
            <NameField value={name} onChange={(n) => { setName(n); setError('') }} autoFocus={!name} />
            <button type="submit" className="soft-go lb-go" disabled={busy !== null}>{busy === 'create' ? 'Setting it up…' : 'Start a cup'}</button>
          </form>
          <CodeField
            say="Join a cup"
            value={code}
            busy={busy === 'join'}
            disabled={busy !== null}
            onChange={(c) => {
              setCode(c)
              if (error) setError('')
              if (c.length === CODE_LENGTH && c !== code) join(c)
            }}
            onSubmit={() => join(code)}
          />
          <p className="lb-error" role="alert">{error}</p>
          {last && <button type="button" className="lb-soft lb-soft--big" onClick={() => onEnter(last)}>Back to cup {last}</button>}
        </div>
      </main>
    </Page>
  )
}

/* ── One cup, from the first friend to the winner ── */

function InCup({ code, onExit }: { code: string; onExit: () => void }) {
  const state = useCup(code)
  const pid = playerId()
  const cup = state.status === 'ready' ? state.cup : null
  const inIt = !!cup?.players?.[pid]
  /** I was in it on this screen, so not being in it now means the host took me out */
  const [was, setWas] = useState(false)
  if (inIt && !was) setWas(true)
  useEffect(() => {
    if (!inIt) return
    save(LAST, `${code}:${Date.now()}`)
    return trackCup(code)
  }, [inIt, code])

  if (state.status === 'loading') return <Page back={onExit}><Wait>Opening the cup…</Wait></Page>
  if (!cup) {
    return (
      <Page back={onExit}>
        <Note title={state.status === 'error' ? 'Can’t connect' : 'No cup here'} mood="sorry" actions={<button type="button" className="soft-go" onClick={onExit}>Start your own</button>}>
          <p>{state.status === 'error' ? WHY.offline : 'It has closed, or the code isn’t right.'}</p>
        </Note>
      </Page>
    )
  }
  if (!inIt && was && !cup.drawnAt)
    return (
      <Page back={onExit}>
        <Note title="You’re out of the cup" mood="pity" actions={<button type="button" className="soft-go" onClick={() => setWas(false)}>Join again</button>}>
          <p>{faceOf(cup, cup.hostId).name} freed your place. You can come back if there’s still room.</p>
        </Note>
      </Page>
    )
  if (!cup.drawnAt || !cup.slots) return inIt ? <Gathering cup={cup} onExit={onExit} /> : <Invited cup={cup} onExit={onExit} />
  return <Playing cup={cup} inIt={inIt} onExit={onExit} />
}

const entrants = (cup: Cup) => Object.entries(cup.players ?? {}).sort(([, a], [, b]) => a.seat - b.seat).map(([id]) => id)

/** everybody who's in, and a shadow for each free place */
function Crowd({ cup, me, onOut }: { cup: Cup; me: string; /** the host can take the others out */ onOut?: (id: string, seat: number) => Promise<unknown> }) {
  const ids = entrants(cup)
  return (
    <ul className="cup-crowd" aria-label="In the cup">
      {Array.from({ length: MOST }, (_, i) => {
        const id = ids[i]
        if (!id) return <li key={i} className="cup-crowd__free"><Somebody look={(['bot', 'cyclops', 'die'] as const)[i % 3]} mood="idle" /><b aria-hidden="true">·</b></li>
        const f = faceOf(cup, id)
        const away = !cup.players![id].online
        return (
          <li key={id} className={away ? 'cup-crowd__away' : undefined}>
            <Somebody look={f.look} wear={f.wear} mood={away ? 'sleep' : 'hello'} />
            <b>{id === me ? 'You' : f.name}</b>
            {onOut && id !== me && <TakeOut name={f.name} away={away} onOut={() => onOut(id, cup.players![id].seat)} />}
          </li>
        )
      })}
    </ul>
  )
}

function Invited({ cup, onExit }: { cup: Cup; onExit: () => void }) {
  const { name, setName, commit } = useSavedName()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const { play } = useSound()
  const n = entrants(cup).length
  const join = async (e: FormEvent) => {
    e.preventDefault()
    const mine = commit()
    if (!mine) return setError('Add your name first.')
    setBusy(true)
    const res = await joinCup(cup.code, mine)
    setBusy(false)
    if (res === 'ok') return play('join')
    setError(WHY[res])
    play('error')
  }
  return (
    <Page back={onExit}>
      <main className="lb screen-in">
        <section className="lb-top lb-top--room cup-top">
          <div className="cup-say"><PekaSign /><h1>{faceOf(cup, cup.hostId).name} wants you in the cup</h1></div>
          <Crowd cup={cup} me="" />
        </section>
        <form className="lb-do" onSubmit={join}>
          {n >= MOST ? <p className="lb-hint">All 8 places are taken. Stay here to watch once the draw is made.</p> : (
            <>
              <NameField value={name} onChange={(v) => { setName(v); setError('') }} autoFocus={!name} placeholder={`Player ${n + 1}`} />
              <button type="submit" className="soft-go lb-go" disabled={busy}>{busy ? 'Joining…' : 'I’m in'}</button>
            </>
          )}
          <p className="lb-error" role="alert">{error}</p>
        </form>
      </main>
    </Page>
  )
}

function Gathering({ cup, onExit }: { cup: Cup; onExit: () => void }) {
  const pid = playerId()
  const { play } = useSound()
  const [copied, setCopied] = useState(false)
  const [busy, setBusy] = useState(false)
  const [closing, setClosing] = useState(false)
  const isHost = cup.hostId === pid
  const n = entrants(cup).length
  const before = useRef(n)
  useEffect(() => {
    if (n > before.current) play('join')
    before.current = n
  }, [n, play])
  const free = sizeFor(n) - n
  const url = cupUrl(cup.code)
  const copy = async () => {
    play('tap')
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      /* the code is on screen */
    }
  }
  const leave = () => {
    leaveCup(cup).catch(() => {})
    save(LAST, null)
    onExit()
  }
  return (
    <Page back={isHost && n > 1 ? () => setClosing(true) : leave}>
      <main className="lb screen-in">
        <section className="lb-top lb-top--room cup-top">
          <Code code={cup.code} label="Cup" />
          <Crowd cup={cup} me={pid} onOut={isHost && !busy ? (id, seat) => takeOutOfCup(cup.code, id, seat) : undefined} />
          <div className="lb-share">
            <button type="button" className={`lb-soft${copied ? ' lb-soft--done' : ''}`} onClick={copy} aria-live="polite">{copied ? 'Link copied' : <><Copy /> Copy link</>}</button>
            {'share' in navigator && <button type="button" className="lb-soft" onClick={() => navigator.share({ title: 'The Peka Cup', text: 'Football knockout tonight. Tap to get in the Peka Cup:', url }).catch(() => {})}>Share</button>}
          </div>
        </section>
        <div className="lb-do" aria-live="polite">
          {isHost ? (
            <button type="button" className="soft-go lb-go lb-start" disabled={n < FEWEST || busy} onClick={() => { setBusy(true); play('start'); draw(cup).catch(() => setBusy(false)) }}>
              {n < FEWEST ? `Waiting for ${FEWEST - n} more` : busy ? 'Drawing…' : 'Make the draw'}
            </button>
          ) : <p className="lb-hint">Waiting for {faceOf(cup, cup.hostId).name} to make the draw…</p>}
          {n >= FEWEST && <p className="lb-hint">{n} in. {free ? `Ops takes the ${free === 1 ? 'empty place' : `${free} empty places`}.` : 'No empty places.'}</p>}
          <button type="button" className="link-btn" onClick={isHost && n > 1 ? () => setClosing(true) : leave}>{isHost ? 'Close the cup' : 'Leave the cup'}</button>
        </div>
      </main>
      {closing && (
        <Modal title="Close the cup?" onClose={() => setClosing(false)}>
          <p className="confirm__body">Everyone who has joined will be sent away.</p>
          <div className="confirm__actions">
            <button type="button" className="btn btn--primary" onClick={() => setClosing(false)} data-autofocus>Keep it open</button>
            <button type="button" className="btn btn--danger" onClick={leave}>Close the cup</button>
          </div>
        </Modal>
      )}
    </Page>
  )
}

/* ── After the draw ── */

function Playing({ cup, inIt, onExit }: { cup: Cup; inIt: boolean; onExit: () => void }) {
  const pid = playerId()
  const { play } = useSound()
  const now = useServerNow(500)
  const places = useMemo(() => bracket(cup).flat(), [cup])
  const rounds = bracket(cup).length
  const pitches = usePitches(places.flatMap((p) => (p.tie?.room && !p.tie.w ? [p.tie.room] : [])))
  const [name] = useState(() => cup.players?.[pid]?.name ?? (load('lvs_name_0')?.trim() || 'Watcher'))

  /* ── whoever has the cup open keeps it moving ── */
  const tried = useRef<Record<string, number>>({})
  useEffect(() => {
    if (!inIt) return
    for (const p of places) {
      const [a, b] = p.pair
      if (!a || !b || p.tie?.w) continue
      // the last try may have been refused (someone was first, or a moment too early): not every tick
      if (now - (tried.current[p.id] ?? 0) < 4000) continue
      if (!p.tie) {
        tried.current[p.id] = now
        openTie(cup.code, p.id, a, b)
        continue
      }
      const pitch = p.tie.room ? pitches[p.tie.room] : null
      if (pitch === undefined) continue // still on its way
      if (isOps(a) && isOps(b) && now - p.tie.at < 9000) continue // as if they were playing
      const v = judge(p.tie, pitch, now)
      if (!v) continue
      tried.current[p.id] = now
      settleTie(cup.code, p.id, v)
    }
  }, [inIt, places, pitches, now, cup.code])

  /* ── which match is on this screen ── */
  const [at, setAt] = useState<{ id: string; room: string; watching?: boolean } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const mine = inIt ? myPlace(cup, pid) : undefined
  const enter = async () => {
    if (!mine?.tie) return
    setBusy(true)
    setError('')
    play('start')
    try {
      setAt({ id: mine.id, room: await enterTie(cup.code, mine.id, mine.tie, name, mine.round === roundsIn(cup.slots!.length) - 1) })
    } catch {
      setError('Couldn’t get you onto the pitch. Try again.')
    }
    setBusy(false)
  }
  // after a refresh in the middle of a match: straight back onto the pitch
  const backIn = useRef(false)
  const myRoom = mine?.tie?.room
  const myPitch = myRoom ? pitches[myRoom] : undefined
  useEffect(() => {
    if (backIn.current || at) return
    if (mine && !myRoom) return void (backIn.current = true)
    if (!mine || !myPitch) return
    backIn.current = true
    if (myPitch.status === 'playing' && pid in myPitch.online) enter()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mine, myRoom, myPitch, at])

  /* ── the draw, name by name, in step on every phone ── */
  const since = now - cup.drawnAt! - LEAD_MS
  const slots = cup.slots!
  const [skip] = useState(() => since > slots.length * NAME_MS + 4000)
  const shown = skip ? slots.length : Math.max(0, Math.min(slots.length, Math.floor(since / NAME_MS) + 1))
  const drawing = !skip && since < slots.length * NAME_MS + 600
  const lastShown = useRef(shown)
  useEffect(() => {
    if (shown > lastShown.current) play(shown === slots.length ? 'roar' : 'clack')
    lastShown.current = shown
  }, [shown, slots.length, play])

  // a nudge when my next match can be played
  const readyId = mine && !drawing ? mine.id : null
  const lastReady = useRef(readyId)
  useEffect(() => {
    if (readyId && readyId !== lastReady.current) {
      play('whistle')
      navigator.vibrate?.([80, 60, 80])
    }
    lastReady.current = readyId
  }, [readyId, play])

  const back = useCallback(() => setAt(null), [])
  const onScreen = at && places.find((p) => p.id === at.id)
  if (at && onScreen?.tie) {
    const match = <CupMatchView key={at.room} cup={cup} place={onScreen} code={at.room} watching={at.watching} name={name} ready={!!mine && at.watching} onBack={back} />
    return at.watching ? match : <OneDevice key={at.room} game="football" code={at.room} cup={cup.code} back="Back to the cup" onBack={back} page>{match}</OneDevice>
  }

  const watch = (p: Place) => {
    play('tap')
    setAt({ id: p.id, room: p.tie!.room!, watching: true })
  }
  const champ = championOf(cup)
  if (champ) return <Champion cup={cup} champ={champ} me={pid} onExit={onExit} />

  const up = drawing && shown ? faceOf(cup, slots[shown - 1]) : null
  return (
    <Page back={onExit} kind="cup-page">
      <main className="cup screen-in">
        <section className="cup-sheet">
          <header><PekaSign /><h1>{drawing ? 'The draw' : roundTitle(places, rounds)}</h1></header>
          <Bracket cup={cup} me={pid} pitches={pitches} shown={shown} onWatch={drawing ? undefined : watch} />
          {up && (
            <div key={shown} className="cup-out" role="status">
              <PaperFigure who={PAPER[up.look]} wear={up.wear} mood="hello" plain still />
              <b>{up.name}</b>
            </div>
          )}
        </section>
        {!drawing && <Next cup={cup} me={pid} inIt={inIt} mine={mine} pitch={myPitch} places={places} rounds={rounds} pitches={pitches} now={now} busy={busy} error={error} onPlay={enter} onWatch={watch} />}
      </main>
    </Page>
  )
}

const roundTitle = (places: Place[], rounds: number) => {
  const now = places.find((p) => !p.tie?.w)
  const r = now ? roundName(now.round, rounds) : 'Final'
  return r === 'Final' ? 'The final' : `${r}s`
}

/** What to do now: play, wait, or watch. */
function Next({ cup, me, inIt, mine, pitch, places, rounds, pitches, now, busy, error, onPlay, onWatch }: { cup: Cup; me: string; inIt: boolean; mine?: Place; pitch?: Pitch | null; places: Place[]; rounds: number; pitches: Record<string, Pitch | null>; now: number; busy: boolean; error: string; onPlay: () => void; onWatch: (p: Place) => void }) {
  const nameOf = (id: string) => faceOf(cup, id).name
  if (mine?.tie) {
    const foe = mine.tie.a === me ? mine.tie.b : mine.tie.a
    const f = faceOf(cup, foe)
    const waiting = !!pitch?.online[foe]
    const left = mine.tie.at + NOBODY_MS - now
    return (
      <section className="cup-next cup-next--play" aria-live="polite">
        <Somebody look={f.look} wear={f.wear} mood={waiting ? 'wait' : 'smug'} />
        <div>
          <h2><span className="cup-nowrap">{roundName(mine.round, rounds)}</span> against {f.name}</h2>
          <p>{waiting ? `${f.name} is on the pitch, waiting for you` : `Start within ${clockOf(left)} or you could lose your place`}</p>
          <button type="button" className="soft-go lb-go" onClick={onPlay} disabled={busy}>{busy ? 'Onto the pitch…' : 'Play'}</button>
          <p className="lb-error" role="alert">{error}</p>
        </div>
      </section>
    )
  }
  const live = places.filter((p) => p.tie && !p.tie.w && p.tie.room && pitches[p.tie.room]?.status === 'playing')
  const lost = outIn(cup, me)
  // whoever I play next comes out of this one
  const last = inIt && stillInCup(cup, me) ? places.filter((p) => p.tie?.w === me).at(-1) : undefined
  const rival = last && places.find((p) => p.round === last.round && p.i === (last.i ^ 1))
  const rivals = rival?.pair.every(Boolean) ? (rival.pair as string[]).map(nameOf).join(' or ') : null
  const walked = last?.tie && last.tie.how !== 'played' ? loserOf(last.tie) : null
  return (
    <section className="cup-next" aria-live="polite">
      <div>
        <h2>{last ? `You’re in the ${roundName(last.round + 1, rounds).toLowerCase()}` : lost ? `Out in the ${roundName(lost.round, rounds).toLowerCase()}` : 'You’re watching'}</h2>
        <p>
          {last
            ? `${walked ? `${nameOf(walked)} ${isOps(walked) ? 'gave up' : 'didn’t play it out'}. ` : ''}You play ${rivals ?? 'whoever comes through'} next.`
            : lost
              ? `${nameOf(lost.tie!.w!)} ${lost.tie!.how === 'played' ? 'knocked you out' : 'went through without playing it out'}. Stay for the rest.`
              : inIt ? 'Waiting for the next match.' : 'The draw was made before you came.'}
        </p>
        {live.map((p) => {
          const s = scoreOf(p.tie!, pitches[p.tie!.room!])
          return <button key={p.id} type="button" className="lb-soft lb-soft--big cup-watch" onClick={() => onWatch(p)}>Watch {nameOf(p.tie!.a)} {s[0]}–{s[1]} {nameOf(p.tie!.b)}</button>
        })}
        {!live.length && <p className="lb-hint">Nobody’s on the pitch right now</p>}
      </div>
    </section>
  )
}

/* ── The winner ── */

function Champion({ cup, champ, me, onExit }: { cup: Cup; champ: string; me: string; onExit: () => void }) {
  const f = faceOf(cup, champ)
  const mine = champ === me
  const people = entrants(cup).length
  const { play } = useSound()
  const [sharing, setSharing] = useState(false)
  const stage = useRef<HTMLElement>(null)
  const rounds = bracket(cup)
  const beat = rounds.flat().flatMap((p) => (p.tie?.w === champ ? [{ round: roundName(p.round, rounds.length), name: `beat ${faceOf(cup, loserOf(p.tie)!).name}`, score: p.tie.how === 'played' || p.tie.how === 'ops' ? (p.tie.a === champ ? `${p.tie.s![0]}–${p.tie.s![1]}` : `${p.tie.s![1]}–${p.tie.s![0]}`) : 'Walkover' }] : []))
  const once = useRef(false)
  useEffect(() => {
    if (once.current) return
    once.current = true
    play(mine ? 'trumpet' : 'roar')
    if (!mine) return
    payCup(`${cup.code}:${cup.createdAt}`, people * CUP_PAY)
    setFlairOn('pekacup', true)
  }, [mine, play, cup.code, cup.createdAt, people])
  return (
    <Page back={onExit} kind="cup-page">
      <main className="cup screen-in">
        {mine && <Confetti />}
        <section className="cup-sheet cup-champ" ref={stage}>
          <header><PekaSign /><h1>{mine ? 'You win the Peka Cup' : `${f.name} wins the Peka Cup`}</h1></header>
          <div className="cup-champ__stage">
            <span className="cup-champ__who"><PaperFigure who={PAPER[f.look]} wear={f.wear} mood="win" plain /></span>
            <Trophy />
            <span className="cup-champ__block">{f.name}</span>
          </div>
        </section>
        <div className="cup-side">
          {mine && <p className="cup-prize">+{people * CUP_PAY} chips, and a small cup beside your name</p>}
          {!isOps(champ) && <button type="button" className="soft-go lb-go" onClick={() => setSharing(true)}>Share the picture</button>}
          <button type="button" className="lb-soft lb-soft--big" onClick={() => { save(LAST, null); onExit() }}>New cup</button>
          <section className="cup-sheet cup-sheet--small"><Bracket cup={cup} me={me} pitches={{}} /></section>
        </div>
      </main>
      {sharing && (
        <ShareDialog
          title="The champion"
          file="peka-cup"
          message={`${f.name} won the Peka Cup on Lash vs Seven. Start yours: ${location.origin}/pekacup`}
          draw={() => drawWinner({ name: f.name, beat, figure: stage.current!.querySelector<SVGSVGElement>('.cup-champ__who svg')!, trophy: stage.current!.querySelector<SVGSVGElement>('.cup-trophy')! })}
          onClose={() => setSharing(false)}
        />
      )}
    </Page>
  )
}
