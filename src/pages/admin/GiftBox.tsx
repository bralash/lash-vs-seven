import { useState } from 'react'
import { Chip } from '../../components/Chip'
import { GiftCard } from '../../components/GiftCard'
import { thingOf, THINGS } from '../../match/things'
import { many, num, type Player } from './data'
import { say, type Present } from './db'
import { Face, Sheet } from './parts'

const AMOUNTS = [50, 100, 250, 500]
const LINES = ['Thanks for playing!', 'We miss you. Come back for a match!', 'Sorry about that bug. This one’s on us.', 'Well played on Paper Hills!']
const SHELVES = [...new Set(THINGS.map((t) => t.shelf))]

/** Chips and a message, for one player or a whole list. Always looked over once before it goes. */
export function GiftBox({ to, give, onClose, onSent }: { to: Player[]; give: (uid: string, p: Present) => Promise<void>; onClose: () => void; onSent: (said: string) => void }) {
  // whoever it's still to go to: after a try, only the ones it didn't reach
  const [left, setLeft] = useState(to)
  const [n, setN] = useState('100')
  const [msg, setMsg] = useState('')
  const [item, setItem] = useState('')
  const [look, setLook] = useState(false)
  const [sending, setSending] = useState<number | null>(null)
  const [err, setErr] = useState('')
  const one = to.length === 1 ? to[0] : null
  const amount = Number(n)
  const ok = Number.isInteger(amount) && amount >= 1 && amount <= 10000
  const who = one ? one.label : many(left.length, 'player')
  const busy = sending !== null

  const send = async () => {
    if (busy) return
    setErr('')
    setSending(0)
    const missed: Player[] = []
    let why = ''
    for (const [i, p] of left.entries()) {
      try {
        await give(p.uid, { n: amount, msg: msg.trim().slice(0, 200), item: item || undefined })
      } catch (e) {
        missed.push(p)
        why = say(e)
      }
      setSending(i + 1)
    }
    setSending(null)
    const went = left.length - missed.length
    const what = `${many(amount, 'chip')}${item ? ` and ${thingOf(item)?.name}` : ''}`
    if (!missed.length) {
      onSent(one ? `Sent ${what} to ${one.label}.` : `Sent ${what} to ${many(went, 'player')}.`)
      return onClose()
    }
    setLeft(missed)
    setErr(one ? why : `${went} sent, ${missed.length} didn’t go: ${why}`)
  }

  return (
    <Sheet title={`A gift for ${who}`} onClose={onClose} stuck={busy}>
      <header className="ad-gift__to">
        <span className="ad-gift__faces">{left.slice(0, 3).map((p) => <Face key={p.uid} look={p.look} wear={p.wear} size={52} />)}</span>
        <div><h2>A gift for {who}</h2>{one ? <p>Code {one.code}</p> : <p>{left.slice(0, 3).map((p) => p.label).join(', ')}{left.length > 3 && ` and ${num(left.length - 3)} more`}</p>}</div>
      </header>
      {look ? (
        <div className="ad-gift">
          <p className="ad-fine">This is what {one ? 'they’ll' : 'each of them will'} see on the homepage.</p>
          <div className="gift"><GiftCard n={amount} msg={msg.trim()} item={item || undefined} /></div>
          {!one && <p className="ad-gift__sum">{num(amount)} chips × {num(left.length)} = <b>{num(amount * left.length)} chips</b></p>}
          {err && <p className="ad-err" role="alert">{err}</p>}
          <button type="button" className="soft-go" disabled={busy} onClick={send}>{busy ? (one ? 'Sending…' : `Sending ${Math.min(sending + 1, left.length)} of ${left.length}…`) : err ? 'Try again' : one ? 'Send it' : `Send to all ${num(left.length)}`}</button>
          <button type="button" className="lb-soft" disabled={busy} onClick={() => { setErr(''); setLook(false) }}>Change it</button>
        </div>
      ) : (
        <form className="ad-gift" onSubmit={(e) => { e.preventDefault(); if (ok) setLook(true) }}>
          <div className="ad-gift__amts" role="group" aria-label="How many chips">
            {AMOUNTS.map((a) => <button key={a} type="button" aria-pressed={amount === a} onClick={() => setN(String(a))}><Chip v={a >= 500 ? 500 : a >= 100 ? 100 : 25} size={26} />{a}</button>)}
          </div>
          <label className="ad-field"><span>Or another amount, up to 10,000</span><input type="number" inputMode="numeric" min={1} max={10000} step={1} value={n} onChange={(e) => setN(e.target.value)} /></label>
          <label className="ad-field">
            <span>Something from the shop too</span>
            <select value={item} onChange={(e) => setItem(e.target.value)}>
              <option value="">Just chips</option>
              {SHELVES.map((s) => (
                <optgroup key={s} label={s}>
                  {THINGS.filter((t) => t.shelf === s && !t.prize && !one?.owned.includes(t.id)).map((t) => <option key={t.id} value={t.id}>{t.name} ({t.price})</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="ad-field">
            <span>Message <i>{msg.length}/200</i></span>
            <textarea rows={3} maxLength={200} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder="Write something, or pick a line below" />
          </label>
          <div className="ad-gift__lines">{LINES.map((l) => <button key={l} type="button" onClick={() => setMsg(l)}>{l}</button>)}</div>
          <button type="submit" className="soft-go" disabled={!ok}>Look it over</button>
        </form>
      )}
    </Sheet>
  )
}
