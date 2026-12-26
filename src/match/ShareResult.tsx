import { useEffect, useRef, useState } from 'react'
import { Modal } from '../components/Modal'
import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { drawShareCard, type CardInput } from './shareCard'
import { castOf } from './stage'

interface Props {
  card: CardInput
  /** text sent alongside the image, e.g. "Emmanuel beat Seven 2–1 at Tic-Tac-Toe" */
  message: string
}

/** Share icon → preview of the result card, then the phone's share sheet (or download / copy). */
export function ShareResult({ card, message }: Props) {
  const [open, setOpen] = useState(false)
  const cast = useRef<HTMLDivElement>(null)
  return (
    <>
      <button type="button" className="btn btn--lg share-btn" onClick={() => setOpen(true)} aria-label="Share result" title="Share result">
        <ShareIcon />
      </button>
      {/* the players, standing still out of sight, for the picture to be drawn from */}
      {open && (
        <div ref={cast} className="share-cast" aria-hidden="true">
          {card.players.map((p, i) => {
            const c = castOf.get(p.seat)
            return <PaperFigure key={p.seat} who={PAPER[c?.look ?? (i % 2 ? 'die' : 'bot')]} wear={c?.wear} mood={c?.mood ?? (card.winner < 0 ? 'draw' : card.winner === i ? 'win' : 'lose')} plain still />
          })}
        </div>
      )}
      {open && <ShareDialog title="Your result card" draw={() => drawShareCard(card, [...cast.current!.querySelectorAll('svg')], card.players.map((p) => castOf.get(p.seat)?.tall))} file={`lash-vs-seven-${card.game}`} message={message} onClose={() => setOpen(false)} />}
    </>
  )
}

/** A picture on its way out: a preview, then the phone's share sheet (or download / copy). `draw` runs once. */
export function ShareDialog({ title, draw, preview, file: name, message, onClose }: { title: string; draw: () => Promise<Blob>; /** a small copy to show while the real one is on its way */ preview?: string; /** its file name, without the .png */ file: string; message: string; onClose: () => void }) {
  const [blob, setBlob] = useState<Blob | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const [failed, setFailed] = useState(false)
  const drawing = useRef(draw)

  useEffect(() => {
    let alive = true
    let made: string | null = null
    drawing
      .current()
      .then((b) => {
        if (!alive) return
        made = URL.createObjectURL(b)
        setBlob(b)
        setUrl(made)
      })
      .catch(() => alive && setFailed(true))
    return () => {
      alive = false
      if (made) URL.revokeObjectURL(made)
    }
  }, [])

  const fileName = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`
  const file = blob ? new File([blob], fileName, { type: 'image/png' }) : null
  const canShareFile = typeof navigator.canShare === 'function' && (file ? navigator.canShare({ files: [file] }) : !!preview && !failed)
  const canCopy = (!!blob || (!!preview && !failed)) && typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write

  const share = async () => {
    if (!file) return
    try {
      await navigator.share({ files: [file], text: message })
    } catch {
      /* the person closed the share sheet */
    }
  }
  const download = () => {
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = fileName
    a.click()
    setNote('Saved to your downloads')
  }
  const copy = async () => {
    if (!blob) return
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })])
      setNote('Image copied — paste it into a chat')
    } catch {
      setNote('Couldn’t copy here — use Download instead')
    }
  }

  return (
    <Modal title={title} onClose={onClose}>
      <div className="share">
        <div className="share__preview" aria-busy={!url}>
          {url || (preview && !failed) ? <img src={url ?? preview} alt={title} /> : <p className="hint">{failed ? preview ? 'Couldn’t load the picture. Check your internet and try again.' : 'Couldn’t draw the card' : 'Drawing your card…'}</p>}
        </div>
        <div className="share__actions">
          {canShareFile && (
            <button type="button" className="btn btn--primary" onClick={share} disabled={!file} data-autofocus>
              <ShareIcon /> Share
            </button>
          )}
          <button type="button" className={`btn${canShareFile ? '' : ' btn--primary'}`} onClick={download} disabled={!url}>
            Download
          </button>
          {canCopy && (
            <button type="button" className="btn" onClick={copy} disabled={!blob}>
              Copy image
            </button>
          )}
        </div>
        <p className="hint share__note" role="status">{note}</p>
      </div>
    </Modal>
  )
}

function ShareIcon() {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="square" aria-hidden="true">
      <path d="M12 3v13M6 9l6-6 6 6" />
      <path d="M4 14v7h16v-7" />
    </svg>
  )
}
