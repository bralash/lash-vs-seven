import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { Chip, ChipStack } from '../components/Chip'
import { useChipFlight } from '../components/ChipFlight'
import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { useWear } from '../components/faces/wardrobe'
import { ArrowLeft } from '../components/Icons'
import { useCrewLook } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { CardFound } from '../match/CardFound'
import { useChips } from '../match/chips'
import { BONUS, BONUS_ID, collect, REWARD, TIER_NAME, timeLeft, useMissions, type MissionView } from '../match/missions'
import '../styles/homepage.css'
import '../styles/missions.css'
import { Tile, TierStar } from './home/Tile'

/*
 * This week's missions: three cards, easy to hard, each with a paper star that fills as you go, and its chips; a finished
 * one has a Collect button that sends the chips flying into your pile. Collect all three for the
 * bonus. The homepage shows a tile (MissionsTile) that opens this page.
 */

/** a balance that counts up to its new value instead of jumping */
function useCountUp(n: number | null) {
  const [shown, setShown] = useState(n)
  const from = useRef(n)
  useEffect(() => {
    if (n === null) return
    const start = from.current ?? n
    from.current = n
    if (start === n || matchMedia('(prefers-reduced-motion: reduce)').matches) return setShown(n)
    const t0 = performance.now()
    let raf = 0
    const step = (t: number) => {
      const k = Math.min(1, (t - t0) / 700)
      setShown(Math.round(start + (n - start) * (1 - (1 - k) ** 3)))
      if (k < 1) raf = requestAnimationFrame(step)
    }
    // wait for the chips to land first
    const wait = setTimeout(() => (raf = requestAnimationFrame(step)), 550)
    return () => {
      clearTimeout(wait)
      cancelAnimationFrame(raf)
    }
  }, [n])
  return shown
}

/** The progress as chunky segments (up to 12), or a solid bar past that. */
function Bar({ n, target }: { n: number; target: number }) {
  return (
    <div className="msn__bar" role="progressbar" aria-valuemin={0} aria-valuemax={target} aria-valuenow={n} aria-label={`${n} of ${target}`}>
      {Array.from({ length: target }, (_, i) => (
        <span key={i} className={`msn__seg${i < n ? ' msn__seg--on' : ''}`} style={{ '--i': i } as CSSProperties} />
      ))}
    </div>
  )
}

/** the chips on offer, or the button that takes them */
function Prize({ n, ready, busy, onCollect }: { n: number; ready: boolean; busy: boolean; onCollect: (el: HTMLElement) => void }) {
  return ready ? (
    <button type="button" className="soft-go msn__collect" disabled={busy} onClick={(e) => onCollect(e.currentTarget)}>
      Collect <Chip v={n >= 100 ? 100 : 25} size={22} />{n}
    </button>
  ) : (
    <span className="msn__reward" aria-label={`${n} chips`}><Chip v={n >= 100 ? 100 : 25} size={20} />{n}</span>
  )
}

function Card({ x, busy, onCollect }: { x: MissionView; busy: boolean; onCollect: (el: HTMLElement) => void }) {
  const state = x.got ? 'got' : x.done ? 'done' : 'on'
  return (
    <li className={`msn msn--t${x.m.tier} msn--${state}`}>
      <TierStar tier={x.m.tier} full={x.n / x.m.target} />
      <div className="msn__main">
        <h2 className="msn__name">{x.m.name}<small>{TIER_NAME[x.m.tier]}</small></h2>
        <p className="msn__blurb">{x.m.blurb}</p>
      </div>
      {x.got ? <span className="msn__got">Collected</span> : <Prize n={REWARD[x.m.tier]} ready={x.done} busy={busy} onCollect={onCollect} />}
      {!x.done && (
        <div className="msn__progress">
          <Bar n={x.n} target={x.m.target} />
          <span className="msn__count">{x.n}/{x.m.target}</span>
        </div>
      )}
    </li>
  )
}

export function MissionsPage() {
  const week = useMissions()
  const chips = useChips()
  const balance = useCountUp(chips)
  const pile = useRef<HTMLSpanElement>(null)
  const { fly, layer } = useChipFlight()
  const { play } = useSound()
  const look = useCrewLook()
  const wear = useWear()
  usePageColour('#fffaec')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState(false)

  const take = async (id: string, el: HTMLElement) => {
    setBusy(id)
    setError(false)
    play('tap')
    const paid = await collect(id)
    setBusy(null)
    if (!paid) {
      play('error')
      setError(true)
      return
    }
    fly(el, pile.current, paid)
    setTimeout(() => play('findBig'), 700)
  }

  const earned = week ? week.list.filter((x) => x.got).reduce((s, x) => s + REWARD[x.m.tier], 0) + (week.bonus.got ? BONUS : 0) : 0
  const total = week ? week.list.reduce((s, x) => s + REWARD[x.m.tier], 0) + BONUS : 0

  const waiting = !!week && (week.waiting > 0 || (week.bonus.ready && !week.bonus.got))
  const who = PAPER[look ?? 'bot']

  return (
    <div className="page home missions-page">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="soft-title">Missions</h1>
          </>
        }
        right={
          <Link to="/shop" className="soft-chips" aria-live="polite" aria-label={`${chips ?? 0} chips, open the shop`}>
            <span ref={pile}><ChipStack size={24} /></span>
            <b>{balance === null ? '…' : balance.toLocaleString()}</b>
          </Link>
        }
      />
      <main className="missions">
        {week ? (
          <>
            <section className="missions__hero" style={{ background: who.bg }}>
              <div>
                <h2>{waiting ? 'Chips to collect!' : week.bonus.got ? 'Clean sweep!' : earned ? 'Keep going' : 'Three to do'}</h2>
                <p>New ones in {timeLeft(week.week)}</p>
                <div className="missions__haul" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={earned} aria-label="Chips collected this week"><span style={{ width: `${(earned / total) * 100}%` }} /></div>
                <small><b>{earned}</b> of {total} chips</small>
              </div>
              <span className="missions__who" aria-hidden="true"><PaperFigure who={who} wear={look ? wear : undefined} mood={waiting ? 'lucky' : week.bonus.got ? 'win' : 'hello'} /></span>
            </section>

            <CardFound />

            <ol className="missions__list">
              {week.list.map((x) => (
                <Card key={x.m.id} x={x} busy={busy === x.m.id} onCollect={(el) => take(x.m.id, el)} />
              ))}
            </ol>

            <div className={`msn-bonus${week.bonus.got ? ' msn-bonus--got' : ''}`}>
              <span className="msn-bonus__stars" aria-hidden="true">{week.list.map((x) => <TierStar key={x.m.id} tier={x.m.tier} full={x.got ? 1 : 0} />)}</span>
              <div className="msn__main">
                <h2 className="msn__name">Clean sweep</h2>
                <p className="msn__blurb">{week.bonus.got ? 'See you next week' : 'Collect all three'}</p>
              </div>
              {week.bonus.got ? <span className="msn__got">Collected</span> : <Prize n={BONUS} ready={week.bonus.ready} busy={busy === BONUS_ID} onCollect={(el) => take(BONUS_ID, el)} />}
            </div>
            {error && <p className="missions__error" role="alert">Couldn’t collect right now. Check your connection and try again.</p>}
          </>
        ) : (
          <p className="missions__wait">Loading this week’s missions…</p>
        )}

        <section className="soft-notes" aria-label="What counts">
          <h2>What counts</h2>
          <ul>
            <li><b>Online with friends</b>Everything counts. After three wins in a day against the same friend, the rest count as played, not won.</li>
            <li><b>Against Ops</b>Only Ops missions and Ultimates.</li>
            <li><b>Pass &amp; play, or watching</b>Nothing. A match counts when it pays chips.</li>
          </ul>
        </section>
      </main>
      {layer}
    </div>
  )
}

/** The homepage tile: a star for each mission, filling up as you go. */
export function MissionsTile({ onTap }: { onTap: () => void }) {
  const week = useMissions()
  if (!week) return null
  const line = week.waiting ? 'Collect!' : `${timeLeft(week.week)} left`
  return <Tile to="/missions" kind="missions" title="Missions" line={line} call={week.waiting} label={`This week’s missions: ${line}`} onTap={onTap} art={week.list.map((x) => <TierStar key={x.m.id} tier={x.m.tier} full={x.n / x.m.target} />)} />
}
