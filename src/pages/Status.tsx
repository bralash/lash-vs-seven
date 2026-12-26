import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { ShareDialog } from '../match/ShareResult'
import '../styles/homepage.css'
import '../styles/lobby.css'
import '../styles/status.css'

/* Pictures to put on a WhatsApp status, to bring friends in. They're drawn in dev/StatusPosters.tsx and
   photographed into public/status/: <id>.webp to look at, <id>.png to send. */
const PICTURES = [
  { id: 'tonight', alt: 'The crew crowd round: Who’s losing tonight?', say: 'Who’s losing tonight?' },
  { id: 'trotro', alt: 'A trotro with one seat left: One more! One more!', say: 'One seat left. Get in.' },
  { id: 'nobody', alt: 'Addo D crowned on top of a heap of losers: I’ve run out of people to beat.', say: 'I’ve run out of people to beat. Next!' },
  { id: 'kenkey', alt: 'A plate of kenkey and fish: Loser buys the kenkey.', say: 'Loser buys the kenkey. Who’s hungry?' },
  { id: 'lost', alt: 'A robot under its own rain cloud: I lost at Ludo. Don’t talk to me.', say: 'I don’t want to talk about it. You try.' },
  { id: 'card', alt: 'A playing card, one way up I win, the other way You lose', say: 'I win. Prove me wrong.' },
  { id: 'games', alt: 'All the games: Every game you argue about.', say: 'Every game we argue about, in one place.' },
  { id: 'ops', alt: 'Ops, the computer: Nobody to play with? Play me.', say: 'Nobody to play with? Ops is always awake.' },
]

export function StatusPage() {
  const { play } = useSound()
  const [open, setOpen] = useState<(typeof PICTURES)[number] | null>(null)
  usePageColour('#fffaec')
  return (
    <div className="page home status-page">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="soft-title">Put it on your status</h1>
          </>
        }
      />
      <main>
        <p className="status-how">Pick one and share it. In WhatsApp, choose <b>My status</b>.</p>
        <ul className="status-pick">
          {PICTURES.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { play('tap'); setOpen(p) }} aria-label={`Share: ${p.alt}`}>
                <img src={`/status/${p.id}.webp`} alt="" width="540" height="960" loading="lazy" />
              </button>
            </li>
          ))}
        </ul>
      </main>
      {open && (
        <ShareDialog
          title="Share it"
          draw={() => fetch(`/status/${open.id}.png`).then((r) => { if (!r.ok || !r.headers.get('content-type')?.includes('image')) throw new Error('picture'); return r.blob() })}
          preview={`/status/${open.id}.webp`}
          file={`lash-vs-seven-${open.id}`}
          message={`${open.say} https://lash-vs-seven.web.app`}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  )
}
