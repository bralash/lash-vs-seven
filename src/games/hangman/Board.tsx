import { useId, useState, type FormEvent } from 'react'
import { TARGETS } from '../anagram/words'
import { MAX_LEN, checkWord } from './engine'

/* ── The secret word, kept on the setter's device only ─────────────────── */

export interface Secret {
  word: string
  salt: string
}
// sessionStorage: survives a refresh mid-round, never leaves this tab
const secretKey = (id: string) => `lvs_hm:${id}`
export function loadSecret(id: string): Secret | null {
  try {
    const raw = sessionStorage.getItem(secretKey(id))
    return raw ? (JSON.parse(raw) as Secret) : null
  } catch {
    return null
  }
}
export function saveSecret(id: string, s: Secret) {
  try {
    sessionStorage.setItem(secretKey(id), JSON.stringify(s))
  } catch {
    /* storage blocked: the word lives in memory for this page only */
  }
}

/* ── The word, as tiles ───────────────────────────────────────────────── */

/**
 * `masked` is what's been found ('_' for the rest). `word` (the setter's own view, or the reveal)
 * fills the gaps in a lighter style so you can see what wasn't found.
 */
export function WordTiles({ masked, word, lastLetter }: { masked: string; word?: string; lastLetter?: string }) {
  const long = masked.length > 10
  return (
    <div className={`hm-word${long ? ' hm-word--long' : ''}`} aria-label={`Word: ${masked.replace(/_/g, ' blank ')}`}>
      {masked.split('').map((c, i) => {
        const shown = c !== '_' ? c : word?.[i]
        return (
          <span key={i} className={`hm-tile${c !== '_' ? ' hm-tile--found' : shown ? ' hm-tile--missed' : ''}${c === lastLetter ? ' hm-tile--new' : ''}`}>
            {shown ?? ''}
          </span>
        )
      })}
    </div>
  )
}

/* ── Keyboard ─────────────────────────────────────────────────────────── */

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

/** Tap a letter. Keys go green (in the word) or dark (not) once answered; the pending one pulses. */
export function Keyboard({
  guessed,
  word,
  masked,
  pending,
  enabled,
  onKey,
}: {
  guessed: string
  /** the setter knows the word; the guesser only knows what's been found */
  word?: string
  masked: string
  pending?: string
  enabled: boolean
  onKey: (l: string) => void
}) {
  const state = (l: string) => {
    if (l === pending) return 'pending'
    if (!guessed.includes(l)) return word?.includes(l) ? 'secret' : ''
    return masked.includes(l) ? 'hit' : 'miss'
  }
  return (
    <div className="hm-keys" role="group" aria-label="Letters">
      {ROWS.map((row) => (
        <div key={row} className="hm-keys__row">
          {row.split('').map((l) => {
            const s = state(l)
            const used = s === 'hit' || s === 'miss' || s === 'pending'
            return (
              <button
                key={l}
                type="button"
                className={`hm-key${s ? ` hm-key--${s}` : ''}`}
                disabled={!enabled || used}
                onClick={() => onKey(l)}
                aria-label={`${l}${s === 'hit' ? ', in the word' : s === 'miss' ? ', not in the word' : ''}`}
              >
                {l}
              </button>
            )
          })}
        </div>
      ))}
    </div>
  )
}

/* ── Picking the word ─────────────────────────────────────────────────── */

const pickThree = () => {
  const out = new Set<string>()
  while (out.size < 3) out.add(TARGETS[Math.floor(Math.random() * TARGETS.length)])
  return [...out]
}

/**
 * Tap a suggestion (no typing needed) or type your own; optional hint when the room has hints on.
 * `hide`: the guesser is in the room (pass & play), so the word shows as dots unless you peek.
 */
export function WordPicker({ hints, hide, guesserName, onLock }: { hints: boolean; hide: boolean; guesserName: string; onLock: (word: string, hint: string) => void }) {
  const [peek, setPeek] = useState(false)
  const masked = hide && !peek
  const [ideas, setIdeas] = useState(pickThree)
  const [word, setWord] = useState('')
  const [hint, setHint] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const wordId = useId()
  const hintId = useId()

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const c = checkWord(word)
    if ('error' in c) return setError(c.error)
    setBusy(true)
    onLock(c.word, hint.trim().slice(0, 40))
  }

  return (
    <form className="hm-pick" onSubmit={submit}>
      <p className="hm-pick__lead">
        Pick a word for <strong>{guesserName}</strong> to guess. Only its length is shared.
      </p>
      <div className="hm-pick__ideas">
        {ideas.map((w) => (
          <button key={w} type="button" className={`btn hm-idea${word === w ? ' hm-idea--on' : ''}`} onClick={() => (setWord(w), setError(''))}>
            {w}
          </button>
        ))}
        <button type="button" className="btn hm-idea hm-idea--more" onClick={() => setIdeas(pickThree)} aria-label="Three more words">
          ↻
        </button>
      </div>
      <div className="field-card hm-field">
        <label className="label" htmlFor={wordId}>
          Or type your own{word && <span className="hm-field__count"> · {word.length} letter{word.length === 1 ? '' : 's'}</span>}
        </label>
        {hide && (
          <button type="button" className="hm-peek" onClick={() => setPeek((v) => !v)} aria-pressed={peek} aria-label={peek ? 'Hide word' : 'Show word'}>
            {peek ? <EyeOff /> : <Eye />}
          </button>
        )}
        <input
          id={wordId}
          value={word}
          onChange={(e) => (setWord(e.target.value.toUpperCase().replace(/[^A-Z]/g, '')), setError(''))}
          placeholder="Secret word"
          maxLength={MAX_LEN}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          className={masked ? 'hm-secret-input' : undefined}
          inputMode="text"
        />
      </div>
      {hints && (
        <div className="field-card hm-field hm-field--hint">
          <label className="label" htmlFor={hintId}>
            Hint (optional)
          </label>
          <input id={hintId} value={hint} onChange={(e) => setHint(e.target.value)} placeholder="e.g. a fruit" maxLength={40} autoComplete="off" />
        </div>
      )}
      <p className="hm-pick__error" role="alert">
        {error}
      </p>
      <button type="submit" className="btn btn--primary btn--lg" disabled={busy || !word}>
        Lock it in <span className="keycap">↵</span>
      </button>
    </form>
  )
}

function Eye() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}
function EyeOff() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.4" aria-hidden="true">
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
      <path d="M4 20L20 4" />
    </svg>
  )
}
