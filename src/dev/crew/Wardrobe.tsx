import { PAPER, PAPER_CREW } from '../../components/crew/paper'
import { PaperFigure, PaperHead } from '../../components/crew/paper/kit'
import { ITEMS } from '../../components/faces/wardrobe'

/** Dev only (/dev/paperwear): every item on everyone. ?item=jersey for one, ?mood=win */
export default function PaperWardrobe() {
  const q = new URLSearchParams(location.search)
  const only = q.get('item')?.split(',')
  return (
    <main className="home" style={{ padding: 16, display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 10 }}>
      {ITEMS.filter((it) => !only || only.includes(it.id)).flatMap((it) =>
        PAPER_CREW.map((who) => (
          <div key={it.id + who.id} style={{ background: who.bg, borderRadius: 20, padding: '26px 6px 6px', position: 'relative' }}>
            <PaperFigure who={who} wear={[it.id]} mood={(q.get('mood') as 'win') ?? 'idle'} />
            <span style={{ position: 'absolute', right: 4, bottom: 4 }}><PaperHead who={who} wear={[it.id]} size={42} /></span>
          </div>
        )),
      )}
      {!only && <PaperHead who={PAPER.screen} />}
    </main>
  )
}
