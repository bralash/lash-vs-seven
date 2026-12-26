import { useId, useState, type ReactNode } from 'react'
import { useSound } from '../lib/sound'
import { Modal } from './Modal'

/*
 * Feedback goes to WhatsApp for now: pick Bug or Idea, say what happened, and the button opens
 * WhatsApp with it all written out to the app's number. Nothing is stored here; replies happen in
 * the chat. From a result screen the game is tagged in the message.
 */

/** where feedback goes (WhatsApp, international format, digits only) */
const FEEDBACK_TO = '233503123939'

type Kind = 'bug' | 'idea'
const KINDS: { k: Kind; label: string; say: string; hint: string; art: ReactNode }[] = [
  {
    k: 'bug', label: 'A bug', say: 'Something broke', hint: 'What went wrong? What were you doing when it happened?',
    art: (
      <>
        <path d="M17 27L8 21M16 37H5M18 46L9 54M47 27L56 21M48 37H59M46 46L55 54M26 13L21 5M38 13L43 5" stroke="#1c1512" strokeWidth="3.400" strokeLinecap="round" fill="none" />
        <path d="M22 20L26 11H38L42 20Z" fill="#3a2f2a" /><path d="M32 11H38L42 20H32Z" fill="#1c1512" />
        <path d="M32 18L18 23L14 37L20 52L32 58Z" fill="#ff6f52" /><path d="M32 18L46 23L50 37L44 52L32 58Z" fill="#d9442b" />
        <path d="M22 28L27 27L28 32L23 34ZM20 41L26 40L27 46L22 47ZM37 28L42 29L41 35L36 33ZM37 42L43 41L42 48L37 48Z" fill="#1c1512" />
      </>
    ),
  },
  {
    k: 'idea', label: 'An idea', say: 'Something to add', hint: 'A game, a feature, a new character…',
    art: (
      <>
        <path d="M32 2V8M8 12L13 16M56 12L51 16M3 33H9M61 33H55" stroke="#1c1512" strokeWidth="3.400" strokeLinecap="round" fill="none" />
        <path d="M23 13H41L50 23V34L41 46H23L14 34V23Z" fill="#ffd84f" /><path d="M32 13H41L50 23V34L41 46H32Z" fill="#f0ab1c" /><path d="M23 18L28 17L22 29L18 27Z" fill="#fff3b8" />
        <path d="M23 46H41V54L37 60H27L23 54Z" fill="#8d879b" /><path d="M32 46H41V54L37 60H32Z" fill="#5d566c" />
      </>
    ),
  },
]

export function feedbackLink(kind: Kind, text: string, game?: string) {
  const head = `Lash vs Seven · ${kind === 'bug' ? 'Bug' : 'Idea'}${game ? `\nGame: ${game}` : ''}`
  return `https://wa.me/${FEEDBACK_TO}?text=${encodeURIComponent(`${head}\n\n${text.trim()}`)}`
}

/** A button that opens the feedback sheet. `game`: tags the message (from a result screen). */
export function FeedbackButton({ game, className = 'link-btn', children = 'Bug or idea?' }: { game?: string; className?: string; children?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const { play } = useSound()
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => {
          play('tap')
          setOpen(true)
        }}
      >
        {children}
      </button>
      {open && <FeedbackSheet game={game} onClose={() => setOpen(false)} />}
    </>
  )
}

function FeedbackSheet({ game, onClose }: { game?: string; onClose: () => void }) {
  const [kind, setKind] = useState<Kind>('bug')
  const [text, setText] = useState('')
  const id = useId()
  const { play } = useSound()
  const hint = KINDS.find((x) => x.k === kind)!.hint
  return (
    <Modal title="Bug or idea?" onClose={onClose}>
      <div className="feedback">
        <div className="feedback__kinds" role="group" aria-label="What kind">
          {KINDS.map((x) => (
            <button key={x.k} type="button" className={`feedback__kind feedback__kind--${x.k}`} aria-pressed={kind === x.k} onClick={() => { play('tap'); setKind(x.k) }}>
              <svg viewBox="0 0 64 64" aria-hidden="true">{x.art}</svg>
              <span><b>{x.label}</b><small>{x.say}</small></span>
            </button>
          ))}
        </div>
        <label className="feedback__label" htmlFor={id}>
          {game ? `About ${game}` : 'Tell us about it'}
        </label>
        <textarea id={id} className="feedback__text" value={text} onChange={(e) => setText(e.target.value)} placeholder={hint} rows={5} maxLength={1000} data-autofocus />
        <a
          className={`feedback__send${text.trim() ? '' : ' is-off'}`}
          href={text.trim() ? feedbackLink(kind, text, game) : undefined}
          target="_blank"
          rel="noopener noreferrer"
          aria-disabled={!text.trim()}
          onClick={() => text.trim() && onClose()}
        >
          Send on WhatsApp
        </a>
        <p className="feedback__note">WhatsApp opens with your message ready. Nothing goes until you press send there.</p>
      </div>
    </Modal>
  )
}
