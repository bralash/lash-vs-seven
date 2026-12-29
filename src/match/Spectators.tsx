import { onValue, ref } from 'firebase/database'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { asLook } from '../components/OpsFace'
import { asWear } from '../components/faces/wardrobe'
import { Binoculars } from '../components/Icons'
import { hangFrom, TopSheet, type Hang } from '../components/TopSheet'
import { db } from '../lib/firebase'
import { useSound } from '../lib/sound'
import { roomPath, type Watcher } from '../lobby/rooms'
import { reactionOf, StickerArt, type Sticker } from './Reactions'
import { ACTS } from './stickers/acts'

/*
 * People watching an online match. Everyone in a watched room (players and watchers) has them in the top
 * bar: the latest one's face and how many there are. With nobody watching, players have the binoculars
 * there during a match. Tapping it says who, and lets a player invite someone (the room's link, shared or
 * copied). A watcher's reaction comes out of the same spot, with their face and name, so nothing lands on
 * the board. Watchers write their latest reaction to matches/{game}/{code}/wreact/{uid}, the way players
 * use react/.
 */

const SHOW_MS = 2400

interface Cheer {
  id: number
  who: string
  from?: Watcher
  s: Sticker
}

const Head = ({ w }: { w?: Watcher }) => <PaperHead size={32} who={PAPER[asLook(w?.look) ?? 'screen']} wear={asWear(w?.wear)} />

export function Spectators({
  game,
  code,
  pid,
  watchers,
  invite,
}: {
  game: string
  code: string
  pid: string
  watchers?: Record<string, Watcher>
  /** a player in the match: the room's link to send someone, and the game's name for the message */
  invite?: { url: string; name: string }
}) {
  const list = Object.entries(watchers ?? {}).sort(([, a], [, b]) => (a.at ?? 0) - (b.at ?? 0))
  const [at, setAt] = useState<Hang | null>(null)
  // one at a time: a new one takes the last one's place
  const [cheer, setCheer] = useState<Cheer | null>(null)
  const nextId = useRef(0)
  const seen = useRef<Record<string, number> | null>(null)
  const namesRef = useRef(watchers)
  namesRef.current = watchers
  const { play } = useSound()
  const [copied, setCopied] = useState(false)

  // the phone's share sheet where there is one, otherwise the link goes on the clipboard
  const sendInvite = async () => {
    if (!invite) return
    play('tap')
    const text = `Watch my ${invite.name} match on Lash vs Seven`
    if (navigator.share) {
      try {
        await navigator.share({ title: text, text, url: invite.url })
        return
      } catch (e) {
        if ((e as Error).name === 'AbortError') return
      }
    }
    try {
      await navigator.clipboard.writeText(invite.url)
      setCopied(true)
      setTimeout(() => setCopied(false), 2400)
    } catch {
      /* no clipboard */
    }
  }

  useEffect(
    () =>
      onValue(ref(db, `${roomPath(game, code)}/wreact`), (snap) => {
        const all = (snap.val() ?? {}) as Record<string, { k: string; n: number }>
        const before = seen.current
        seen.current = Object.fromEntries(Object.entries(all).map(([u, r]) => [u, r.n]))
        if (!before) return // what was already there when we arrived isn't news
        for (const [u, r] of Object.entries(all)) {
          const known = reactionOf(r.k)
          if (r.n === before[u] || !known) continue
          const id = nextId.current++
          const who = u === pid ? 'You' : (namesRef.current?.[u]?.name ?? 'Someone watching')
          setCheer({ id, who, from: namesRef.current?.[u], s: known })
          setTimeout(() => setCheer((c) => (c?.id === id ? null : c)), SHOW_MS)
          if (u !== pid) play('tap')
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, code, pid],
  )

  // it belongs in the top bar, which is drawn further up (components/TopBar.tsx)
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => setSlot(document.getElementById('watch-slot')), [])

  if (!slot || (!list.length && !cheer && !invite)) return null
  const newest = list.at(-1)
  return (
    <>
      {createPortal(
        <span className="watch">
          {(newest || invite) && (
            <button
              type="button"
              className={`icon-btn watch__btn${newest ? ' watch__btn--on' : ''}`}
              onClick={(e) => setAt(at ? null : hangFrom(e))}
              aria-expanded={!!at}
              aria-label={list.length ? `${list.length} watching` : 'Invite someone to watch'}
            >
              {newest ? <><span key={newest[0]} className="watch__face"><Head w={newest[1]} /></span>{list.length}</> : <Binoculars />}
            </button>
          )}
          {cheer && (
            <span key={cheer.id} className="watch__cheer" aria-hidden="true">
              {/* a pack's sticker has their own character in it */}
              {cheer.s.k in ACTS || <Head w={cheer.from} />}
              <span className="watch__emoji"><StickerArt s={cheer.s} who={{ look: asLook(cheer.from?.look) ?? 'screen', wear: asWear(cheer.from?.wear) }} size={34} /></span>
              <b>{cheer.who}</b>
            </span>
          )}
          <span className="watch__says" aria-live="polite">{cheer && `${cheer.who}: ${cheer.s.label}`}</span>
        </span>,
        slot,
      )}
      {at && (newest || invite) && (
        <TopSheet at={at} label="Watching" onClose={() => setAt(null)}>
          <h2 className="tsheet__title">{list.length ? 'Watching' : 'Nobody’s watching yet'}</h2>
          {list.length > 0 && (
            <ul className="tsheet__list">
              {list.map(([id, w]) => (
                <li key={id} className="tsheet__row">
                  <Head w={w} />
                  <span className="tsheet__name">{w.name}</span>
                  {id === pid && <small>You</small>}
                </li>
              ))}
            </ul>
          )}
          {invite && (
            <>
              {!list.length && <p className="tsheet__note">Friends can watch, cheer and hear your voice notes. They never see anything hidden.</p>}
              <button type="button" className="soft-go tsheet__go" onClick={sendInvite}>{copied ? 'Link copied' : 'Invite to watch'}</button>
            </>
          )}
        </TopSheet>
      )}
    </>
  )
}
