import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { PAPER } from '../components/crew/paper'
import { PaperFigure, PaperHead } from '../components/crew/paper/kit'
import { useWear, type Wear } from '../components/faces/wardrobe'
import { ArrowLeft } from '../components/Icons'
import { useCrewLook, type OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { gameBySlug } from '../games/registry'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { listGroups, listRivals } from '../match/rivalry'
import { markPaid, useDebts, type Debt } from '../match/stakes'
import '../styles/homepage.css'
import '../styles/stakes.css'
import { GameIcon } from './home/icons'
import { ago, stand } from './Rivals'

const gameName = (slug: string) => gameBySlug(slug)?.name ?? slug
/** how long a settled slip stays up with its stamp before it goes */
const SETTLED_MS = 2200
/** no answer from the database by now: say so */
const SLOW_MS = 6000

const counts = (me: string, debts: Debt[]) => {
  const owe = debts.filter((d) => d.from === me).length
  return { owe, owed: debts.length - owe }
}
/** the other side has ticked theirs and it's down to you */
const waitsOnMe = (me: string, d: Debt) => !d.paid?.[me] && !!d.paid?.[d.from === me ? d.to : d.from]

/** For the homepage tile: what's open ("You owe 1 · 2 owed to you"), and how many wait on you to tick. */
export function stakesSummary(me: string, debts: Debt[]) {
  const { owe, owed } = counts(me, debts)
  return {
    line: [owe && `You owe ${owe}`, owed && `${owed} owed to you`].filter(Boolean).join(' · '),
    waiting: debts.filter((d) => waitsOnMe(me, d)).length,
  }
}

/** The debts to show: the open ones, plus any just settled, which stay a moment under their stamp. */
function useSlips(debts: Debt[], onSettled: () => void) {
  const [settled, setSettled] = useState<Debt[]>([])
  const before = useRef<Debt[]>([])
  const said = useRef(onSettled)
  said.current = onSettled
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    // a debt only ever leaves the list once both sides have ticked it
    const gone = before.current.filter((b) => !debts.some((d) => d.id === b.id))
    before.current = debts
    if (!gone.length) return
    setSettled((all) => [...all, ...gone])
    said.current()
    timers.current.push(window.setTimeout(() => setSettled((all) => all.filter((x) => !gone.includes(x))), SETTLED_MS))
  }, [debts])
  const done = settled.filter((s) => !debts.some((d) => d.id === s.id))
  return { slips: [...debts, ...done].sort((a, b) => b.at - a.at), done: new Set(done.map((d) => d.id)) }
}

/** The character somebody wore last time you played; a robot of their own if that was never seen. */
function useFaces() {
  const [known] = useState(() => {
    const seen: Record<string, { look: OpsStyle; wear?: Wear }> = {}
    for (const g of listGroups()) for (const [id, look] of Object.entries(g.looks ?? {})) seen[id] = { look }
    for (const r of listRivals()) if (r.look) seen[r.key] = { look: r.look, wear: r.wear }
    return seen
  })
  return (id: string) => known[id] ?? { look: stand(id, []) }
}

/**
 * Stakes (/stakes): what you owe and what you're owed from matches played for stakes, a paper slip
 * each. A debt is settled (stamped, and gone) once both of you tick it: the payer says they paid, the
 * other that they got it. Nothing changes hands through the app.
 */
export function StakesPage() {
  const { me, debts, ready } = useDebts()
  const { play } = useSound()
  const { slips, done } = useSlips(debts, () => play('findBig'))
  const [slow, setSlow] = useState(false)
  const face = useFaces()
  const picked = useCrewLook()
  const wear = useWear()
  usePageColour('#fffaec')
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), SLOW_MS)
    return () => clearTimeout(t)
  }, [])

  // what's waiting on you comes first
  const list = (owe: boolean) => (me ? slips.filter((d) => (d.from === me) === owe).sort((a, b) => Number(waitsOnMe(me, b)) - Number(waitsOnMe(me, a))) : [])
  const owe = list(true)
  const owed = list(false)
  const n = me ? counts(me, debts) : { owe: 0, owed: 0 }
  const waiting = me ? stakesSummary(me, debts).waiting : 0
  const you = <span className="sk-top__you" aria-hidden="true"><PaperFigure who={PAPER[picked ?? 'bot']} wear={picked ? wear : undefined} mood={!slips.length ? 'wait' : n.owe > n.owed ? 'salty' : n.owed > n.owe || !debts.length ? 'win' : 'idle'} plain /></span>

  return (
    <div className="page home">
      <TopBar left={<><Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link><h1 className="soft-title">Stakes</h1></>} />
      <main className="sk">
        {!ready && !slips.length && slow && <p className="sk-note" role="status">Can’t load your stakes right now. Check your connection.</p>}
        {ready && !slips.length && (
          <section className="sk-top">
            <div>
              <h2>Nobody owes anybody</h2>
              <p>Before an online match, agree on a stake in the waiting room: ₵5, waakye, anything. Whoever owes it shows up here.</p>
              <Link to="/" className="soft-go" onClick={() => play('tap')}>Pick a game</Link>
            </div>
            {you}
          </section>
        )}
        {slips.length > 0 && me && (
          <>
            <section className="sk-top">
              <div>
                <h2>{!debts.length ? 'All settled' : <>{n.owed > 0 && <span>You’re owed {n.owed}</span>}{n.owe > 0 && <span>You owe {n.owe}</span>}</>}</h2>
                <p>{waiting ? `${waiting} ${waiting === 1 ? 'slip needs' : 'slips need'} your tick.` : debts.length ? 'A slip is settled once you’ve both ticked it.' : 'Nothing left on either side.'}</p>
              </div>
              {you}
            </section>
            {[{ title: 'You owe', all: owe }, { title: 'Owed to you', all: owed }].map(({ title, all }) => all.length > 0 && (
              <section key={title} aria-label={title}>
                <h2 className="sk-title">{title}</h2>
                <ul className="sk-list">
                  {all.map((d) => <DebtSlip key={d.id} d={d} me={me} settled={done.has(d.id)} who={face(d.from === me ? d.to : d.from)} />)}
                </ul>
              </section>
            ))}
          </>
        )}
        {(ready || slips.length > 0) && <p className="sk-note">No money moves through the app. It only remembers who owes whom.</p>}
      </main>
    </div>
  )
}

function DebtSlip({ d, me, settled, who }: { d: Debt; me: string; settled: boolean; who: { look: OpsStyle; wear?: Wear } }) {
  const { play } = useSound()
  const iOwe = d.from === me
  const other = iOwe ? d.toName : d.fromName
  const ticked = settled || !!d.paid?.[me]
  const theyTicked = settled || !!d.paid?.[iOwe ? d.to : d.from]
  const mine = waitsOnMe(me, d) && !settled
  const status = settled
    ? 'You’ve both ticked it'
    : mine
      ? iOwe ? `${other} says they got it` : `${other} says they paid`
      : ticked
        ? 'Waiting for their tick'
        : null
  // the payer first, then the one who gets it
  const ticks = [{ name: 'You', on: ticked }, { name: other, on: theyTicked }]
  if (!iOwe) ticks.reverse()
  return (
    <li className={`sk-slip sk-slip--${iOwe ? 'owe' : 'owed'}${mine ? ' sk-slip--call' : ''}${settled ? ' sk-slip--done' : ''}`}>
      <div className="sk-slip__top">
        <span className="sk-slip__face" style={{ background: PAPER[who.look].bg }} aria-hidden="true">
          <PaperHead who={PAPER[who.look]} wear={who.wear} mood={settled ? 'win' : iOwe ? 'smug' : 'salty'} size={50} />
        </span>
        <div className="sk-slip__text">
          <span>{other}</span>
          <strong>{d.stake}</strong>
          <small>
            <GameIcon slug={d.game} />
            {gameName(d.game)}, {ago(d.at)}{d.part ? ` · split ${d.part} ways` : ''}
          </small>
        </div>
      </div>
      <div className="sk-slip__stub">
        <div className="sk-ticks">
          <span className="sk-ticks__row">
            {ticks.map((t, i) => (
              <span key={i} className="sk-tick" data-on={t.on || undefined}>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.5l4 4 8-9" pathLength={1} /></svg>
                {t.name}
                <span className="sr-only">{t.on ? ' ticked' : ' not ticked yet'}</span>
              </span>
            ))}
          </span>
          {status && <small role="status">{status}</small>}
        </div>
        {!settled && (
          <button
            type="button"
            className={ticked ? 'sk-undo' : 'soft-go'}
            aria-label={`${ticked ? 'Undo' : iOwe ? 'I paid' : 'Got it'}: ${d.stake}, ${other}`}
            onClick={() => {
              play('tap')
              markPaid(d.id, !ticked)
            }}
          >
            {ticked ? 'Undo' : iOwe ? 'I paid' : 'Got it'}
          </button>
        )}
      </div>
      {settled && <span className="sk-stamp" aria-hidden="true">Settled</span>}
    </li>
  )
}
