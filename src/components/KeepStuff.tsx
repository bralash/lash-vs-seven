import { useEffect, useState, type ReactNode } from 'react'
import { PAPER } from './crew/paper'
import { PaperFigure } from './crew/paper/kit'
import { asWear } from './faces/wardrobe'
import { asCrew } from './OpsFace'
import { Portal } from './Portal'
import { keepMyStuff, signOutHere, useAccount, type Choice, type Result } from '../lib/account'
import { useSound } from '../lib/sound'
import { KEYS, load, save } from '../lib/storage'
import '../styles/keep.css'

/*
 * "Keep my stuff" (lib/account.ts): a card at the foot of the Locker and the Shop, and once, a sheet after the first
 * thing someone buys. Nobody is ever asked for it to play.
 */

/** Open to everybody? Until it's been tried on real phones, only where the page title has been tapped five times. */
const OPEN = false
const TRY = 'lvs_keep_try'
const openHere = () => OPEN || load(TRY) === '1'
let taps: number[] = []
/** a tap on the Locker's or Shop's title; true when it's just been let in */
export function tapTitle() {
  taps = [...taps.filter((t) => Date.now() - t < 3000), Date.now()]
  if (openHere() || taps.length < 5) return false
  save(TRY, '1')
  return true
}

const JOINED = 'lvs_just_joined'
const NUDGED = 'lvs_keep_nudged'

/** Google's own mark, as its button rules ask */
const G = () => (
  <svg className="keep-g" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
)

function Sheet({ title, children, onClose }: { title: string; children: ReactNode; onClose?: () => void }) {
  useEffect(() => {
    if (!onClose) return
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', key)
    return () => window.removeEventListener('keydown', key)
  }, [onClose])
  return (
    <Portal>
      <div className="home keep-back" role="presentation" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
        <div className="keep-sheet" role="dialog" aria-modal="true" aria-label={title}>
          <h2>{title}</h2>
          {children}
        </div>
      </div>
    </Portal>
  )
}

/** The button, and everything that can follow from it. */
function useKeep(after?: () => void) {
  const { play } = useSound()
  const [busy, setBusy] = useState(false)
  const [choice, setChoice] = useState<Choice | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [kept, setKept] = useState(false)

  const settle = (r: Result) => {
    if (r.kind === 'joined') {
      try {
        sessionStorage.setItem(JOINED, '1')
      } catch {
        /* it just won't say so */
      }
      // a different player from here on: every page starts again as them
      return location.reload()
    }
    setBusy(false)
    setChoice(r.kind === 'choose' ? r.choice : null)
    if (r.kind === 'error') (play('error'), setError(r.say))
    if (r.kind === 'kept') (play('findBig'), setKept(true), after?.())
  }
  const go = () => {
    play('tap')
    setBusy(true)
    setError(null)
    keepMyStuff().then(settle)
  }
  const pick = (keep: 'theirs' | 'mine') => {
    play('tap')
    setBusy(true)
    choice?.join(keep).then(settle)
  }

  const button = (
    <>
      <button type="button" className="keep-go" onClick={go} disabled={busy}>
        <G /> {busy ? 'One moment…' : 'Continue with Google'}
      </button>
      {error && <p className="error-text" role="alert">{error}</p>}
    </>
  )
  const sheets = (
    <>
      {choice && (
        <Sheet title="Which one is you?" onClose={busy ? undefined : () => setChoice(null)}>
          <p>Everything you’ve won and bought goes together either way. Pick the name and look to carry on with.</p>
          <div className="keep-two">
            {(['theirs', 'mine'] as const).map((who) => {
              const m = choice[who]
              const look = asCrew(m[KEYS.opsLook])
              return (
                <button key={who} type="button" onClick={() => pick(who)} disabled={busy}>
                  <PaperFigure who={PAPER[look ?? 'bot']} wear={asWear(m.lvs_wear)} still />
                  <b>{m[KEYS.name] || 'No name yet'}</b>
                  <small>{who === 'mine' ? 'On this device' : 'Already kept'}</small>
                </button>
              )
            })}
          </div>
          <p className="keep-small">{busy ? 'Putting it all together…' : 'In a match or a cup on this device? Finish that first.'}</p>
          <button type="button" className="keep-no" onClick={() => setChoice(null)} disabled={busy}>Not now</button>
        </Sheet>
      )}
      {kept && (
        <Sheet title="Kept!" onClose={() => setKept(false)}>
          <p>Now do the same on your other phone or tablet: open the Locker there and continue with the same Google account.</p>
          <button type="button" className="soft-go" onClick={() => (play('tap'), setKept(false))}>Got it</button>
        </Sheet>
      )}
    </>
  )
  return { button, sheets, kept }
}

/** The card at the foot of the Locker and the Shop. */
export function KeepCard() {
  const account = useAccount()
  const keep = useKeep()
  const { play } = useSound()
  const [leaving, setLeaving] = useState<'ask' | 'busy' | 'failed' | null>(null)
  const [joined, setJoined] = useState(() => {
    try {
      const v = sessionStorage.getItem(JOINED)
      sessionStorage.removeItem(JOINED)
      return !!v
    } catch {
      return false
    }
  })
  const out = () => {
    play('tap')
    setLeaving('busy')
    signOutHere().then((ok) => (ok ? location.assign('/') : setLeaving('failed')))
  }
  return (
    <>
      {account.kind === 'device' && openHere() && (
        <section className="keep-card">
          <h3>Play on another device too?</h3>
          <p>Have your chips, characters, stickers and cards on every phone and tablet, and get them back if you lose one.</p>
          {keep.button}
          <small>Only you see your Google account. Other players don’t.</small>
        </section>
      )}
      {account.kind === 'google' && (
        <section className="keep-card keep-card--on">
          <h3>Your stuff is kept</h3>
          <p>Continue with <b>{account.email || 'the same Google account'}</b> on any other phone or tablet to have it all there.</p>
          <button type="button" className="keep-no" onClick={() => (play('tap'), setLeaving('ask'))}>Sign out on this device</button>
        </section>
      )}
      {keep.sheets}
      {leaving && (
        <Sheet title="Sign out here?" onClose={leaving === 'busy' ? undefined : () => setLeaving(null)}>
          <p>{leaving === 'failed' ? 'Couldn’t save your latest matches, so you’re still signed in. Check your connection and try again.' : 'This device starts again as a new player. Your stuff stays with your Google account for next time.'}</p>
          <button type="button" className="soft-go" onClick={() => (play('tap'), setLeaving(null))} disabled={leaving === 'busy'}>Stay signed in</button>
          <button type="button" className="keep-no" onClick={out} disabled={leaving === 'busy'}>{leaving === 'busy' ? 'Signing out…' : 'Sign out'}</button>
        </Sheet>
      )}
      {joined && (
        <Sheet title="All together now" onClose={() => setJoined(false)}>
          <p>Your chips, purchases, cards and records from both devices are one now, and they’ll stay in step.</p>
          <button type="button" className="soft-go" onClick={() => (play('tap'), setJoined(false))}>Lovely</button>
        </Sheet>
      )}
    </>
  )
}

/** Said once, after the first thing someone buys: `bought` counts what's been bought on this visit. */
export function KeepNudge({ bought }: { bought: number }) {
  const account = useAccount()
  const [open, setOpen] = useState(false)
  const keep = useKeep(() => setOpen(false))
  const { play } = useSound()
  const due = bought > 0 && account.kind === 'device' && openHere()
  useEffect(() => {
    if (!due || load(NUDGED)) return
    // once it's landed and been admired
    const t = setTimeout(() => {
      save(NUDGED, '1')
      setOpen(true)
    }, 2600)
    return () => clearTimeout(t)
  }, [due])
  const close = () => (play('tap'), setOpen(false))
  return (
    <>
      {open && (
        <Sheet title="Yours. Want to keep it safe?" onClose={close}>
          <p>Right now it lives on this device only. Continue with Google and it’s there on your other phone or tablet too, and if you ever lose this one.</p>
          {keep.button}
          <button type="button" className="keep-no" onClick={close}>Not now</button>
        </Sheet>
      )}
      {keep.sheets}
    </>
  )
}
