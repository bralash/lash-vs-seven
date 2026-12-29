import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { asLook } from '../components/OpsFace'
import { asWear } from '../components/faces/wardrobe'
import { PACKS, REACTIONS } from '../match/Reactions'
import { StickerPic, StickerPlay } from '../match/stickers/Show'

// Dev-only: every sticker, acted out and as stills (route: /dev/stickers).
// ?who=queen&wear=crown who does it, ?pack=church just one, ?t=900 frozen that many ms in. Tap one to play it.

export default function StickerLab() {
  const [params] = useSearchParams()
  const look = asLook(params.get('who')) ?? 'cyclops'
  const wear = asWear(params.get('wear'))
  const t = params.get('t')
  const [n, setN] = useState<Record<string, number>>({})
  const page = useRef<HTMLElement>(null)
  useEffect(() => {
    if (t === null) return
    const id = setTimeout(() => page.current?.getAnimations({ subtree: true }).forEach((a) => (a.pause(), (a.currentTime = Number(t)))), Number(t))
    return () => clearTimeout(id)
  }, [t, n])
  return (
    <main ref={page} style={{ padding: 16, background: '#24483b', color: '#fffaf0', font: '600 14px "Bricolage Grotesque", sans-serif' }}>
      {[{ id: 'base', name: 'Everyone’s six', stickers: REACTIONS }, ...PACKS].filter((p) => !params.has('pack') || p.id === params.get('pack')).map((p) => (
        <section key={p.id}>
          {p.name}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 200px)', gap: 8 }}>
            {p.stickers.map((s) => (
              <button key={s.k} type="button" onClick={() => setN((x) => ({ ...x, [s.k]: (x[s.k] ?? 0) + 1 }))} style={{ height: 175, padding: '34px 0 0 6px', border: 0, background: '#ffffff14', color: 'inherit', textAlign: 'left', overflow: 'hidden', fontSize: 9 }}>
                <StickerPlay key={n[s.k] ?? 0} k={s.k} word={s.label} quiet={!n[s.k]} look={look} wear={wear} />
                <StickerPic k={s.k} look={look} wear={wear} size={32} />
              </button>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
