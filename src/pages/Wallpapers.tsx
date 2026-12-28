import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../components/Icons'
import { Modal } from '../components/Modal'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import '../styles/homepage.css'
import '../styles/lobby.css'
import '../styles/wallpapers.css'

/* Phone wallpapers to keep. They're drawn in dev/Wallpapers.tsx and photographed into public/wallpapers/ by
   scripts/wallpapers.mjs: <id>.webp to look at, <id>.png (1440×3120) to save. */
interface Wall { id: string; name: string; /** the two halves, for one that needs two phones */ halves?: [left: string, right: string] }
const WALLS: Wall[] = [
  { id: '2027', name: '2027' },
  { id: 'almanac', name: 'Almanac' },
  { id: 'crossover', name: 'Crossover night' },
  { id: 'moon', name: 'Goodnight' },
  { id: 'load', name: 'One more bag' },
  { id: 'ops', name: 'Ops is in your phone' },
  { id: 'shore', name: 'Canoes' },
  { id: 'tower', name: 'Hold it steady' },
  { id: 'queen', name: 'Yaa Asantewops' },
  { id: 'eyes', name: 'Lights out' },
  { id: 'cup', name: 'Half a cup each', halves: ['cup-left', 'cup-right'] },
  { id: 'web', name: 'The pot of wisdom' },
  { id: 'kente', name: 'Woven' },
  { id: 'pitch', name: 'Last kick' },
  { id: 'oware', name: 'Oware' },
]
const small = (id: string) => `/wallpapers/${id}.webp`

/** an iPhone or iPad only puts a picture in Photos through its share sheet; a download ends up in Files */
const APPLE = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const PHONE = APPLE || /Android/.test(navigator.userAgent)

export function WallpapersPage() {
  const { play } = useSound()
  const [open, setOpen] = useState<Wall | null>(null)
  usePageColour('#fffaec')
  return (
    <div className="page home walls-page">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="soft-title">Wallpapers</h1>
          </>
        }
      />
      <main>
        <p className="walls-how">Free, for any phone. Tap one to see it with your clock on it.</p>
        <ul className="walls-pick">
          {WALLS.map((w) => (
            <li key={w.id} className={w.halves && 'is-pair'}>
              <button type="button" onClick={() => { play('tap'); setOpen(w) }}>
                <span className="walls-pic">{(w.halves ?? [w.id]).map((id) => <img key={id} src={small(id)} alt="" width="540" height="1170" loading="lazy" />)}</span>
                <b>{w.name}</b>
                {w.halves && <small>For two phones, side by side</small>}
              </button>
            </li>
          ))}
        </ul>
      </main>
      {open && <Try wall={open} onClose={() => setOpen(null)} />}
    </div>
  )
}

/** the picture on a phone with the real time on it, and the button to keep it */
function Try({ wall, onClose }: { wall: Wall; onClose: () => void }) {
  const ids = wall.halves ?? [wall.id]
  const [now, setNow] = useState(() => new Date())
  const [files, setFiles] = useState<Record<string, File>>({})
  const [failed, setFailed] = useState(false)
  const [turn, setTurn] = useState(0)
  const [note, setNote] = useState('')
  const which = ids.join()
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 5000)
    return () => clearInterval(t)
  }, [])
  // fetched before the tap: a share sheet only opens straight after one
  useEffect(() => {
    let alive = true
    setFailed(false)
    for (const id of which.split(','))
      fetch(`/wallpapers/${id}.png`)
        .then((r) => { if (!r.ok || !r.headers.get('content-type')?.includes('image')) throw new Error('picture'); return r.blob() })
        .then((b) => alive && setFiles((f) => ({ ...f, [id]: new File([b], `lash-vs-seven-${id}.png`, { type: 'image/png' }) })))
        .catch(() => alive && setFailed(true))
    return () => { alive = false }
  }, [which, turn])

  const save = async (id: string) => {
    const file = files[id]
    if (!file) return
    if (APPLE && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] })
        setNote('If you tapped Save Image, it’s in Photos. Open it there, tap Share, then Use as Wallpaper.')
      } catch { /* they closed the sheet */ }
      return
    }
    const url = URL.createObjectURL(file)
    const a = document.createElement('a')
    a.href = url
    a.download = file.name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
    setNote(PHONE ? 'Saved. Open it in your gallery and choose Set as wallpaper.' : 'Saved to your downloads. Send it to your phone to use it.')
  }

  const day = now.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })
  const time = now.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: false })
  return (
    <Modal title={wall.name} onClose={onClose}>
      <div className="walls-try">
        <div className="walls-phones">
          {ids.map((id) => (
            <div key={id} className="walls-phone">
              <img src={small(id)} alt={wall.name} width="540" height="1170" />
              <div aria-hidden="true"><span>{day}</span><b>{time}</b></div>
            </div>
          ))}
        </div>
        <div className="walls-save">
          {failed ? (
            <button type="button" className="soft-go" onClick={() => setTurn(turn + 1)} data-autofocus>Try again</button>
          ) : ids.map((id, i) => (
            <button key={id} type="button" className="soft-go" onClick={() => save(id)} disabled={!files[id]} {...(i ? {} : { 'data-autofocus': true })}>
              {!files[id] ? 'Getting it…' : wall.halves ? (i ? 'Save right' : 'Save left') : 'Save'}
            </button>
          ))}
        </div>
        <p className="walls-note" role="status">{failed ? 'Couldn’t load the picture. Check your internet.' : note || (wall.halves ? 'One each. Put the phones together to finish the cup.' : APPLE ? 'Tap Save, then choose Save Image.' : 'Sharp enough for any phone.')}</p>
      </div>
    </Modal>
  )
}
