import { OpsFace } from '../components/OpsFace'
import { VsBlock } from '../components/VsBlock'

/*
 * Dev-only (route: /dev/sharepic): the picture WhatsApp and others show with a link, 1200 × 630.
 * To redo public/share.jpg: open this page at that size in headless Chrome, screenshot it, save as JPEG.
 * The title stays inside the middle square, which is all that small previews show.
 */
export default function SharePic() {
  const side = (colour: string, face: 'bot' | 'die') => (
    <div style={{ display: 'grid', placeItems: 'center', background: colour }}>
      <OpsFace look={face} mood="win" size={200} />
    </div>
  )
  return (
    <main style={{ position: 'fixed', inset: 0, zIndex: 99, width: 1200, height: 630, display: 'grid', gridTemplateColumns: '270px 1fr 270px', background: 'var(--paper)', overflow: 'hidden' }}>
      <style>{'*, *::before, *::after { animation: none !important; transition: none !important; }'}</style>
      {side('var(--lash)', 'bot')}
      <div style={{ display: 'grid', alignContent: 'center', justifyItems: 'center', gap: 22, borderInline: '8px solid var(--ink)', background: 'var(--grain) 0 0 / 18px 18px, var(--paper)', textTransform: 'uppercase' }}>
        <b style={{ font: '400 138px/.9 var(--display)', color: 'var(--ink)' }}>Lash</b>
        <VsBlock mood="idle" eyes size={104} />
        <b style={{ font: '400 138px/.9 var(--display)', color: 'var(--ink)' }}>Seven</b>
        <span style={{ marginTop: 14, padding: '10px 20px', background: 'var(--ink)', color: 'var(--paper)', font: '500 26px/1.2 var(--mono)', letterSpacing: '.03em' }}>Pick a game. Settle it.</span>
      </div>
      {side('var(--seven)', 'die')}
    </main>
  )
}
