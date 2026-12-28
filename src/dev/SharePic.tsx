import type { CSSProperties } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LogoMark } from '../components/Logo'
import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import { gameBySlug } from '../games/registry'
import { ICONS } from '../pages/home/icons'
import { PEKA_LOGO, Trophy } from '../cup/art'

/*
 * Dev-only (route: /dev/sharepic): the pictures that carry the logo outside the app.
 * - /dev/sharepic at 1200×630 → public/share.jpg, what WhatsApp and others show with a link.
 *   The title stays inside the middle square, which is all that small previews show.
 * - /dev/sharepic?icon at 180, 192 and 512 square → public/apple-touch-icon.png, icon-192.png, icon-512.png.
 *   The card stays inside the middle 80%, since phones cut icons to their own shape.
 * - /dev/sharepic?game=ludo at 1200×630 → public/invite/ludo.jpg, what a link to that game shows.
 *   scripts/invite-pics.mjs makes them all (every new game needs one).
 * - /dev/sharepic?game=pekacup → public/invite/pekacup.jpg, for a link to the Peka Cup.
 * To redo one of the others: open it at that size in headless Chrome and screenshot it.
 */
const full: CSSProperties = { position: 'fixed', inset: 0, zIndex: 99, overflow: 'hidden', background: '#ffc93c' }

export default function SharePic() {
  const [params] = useSearchParams()
  if (params.has('icon')) {
    return (
      <main style={{ ...full, display: 'grid', placeItems: 'center' }}>
        <style>{'.pic-icon { width: 74vmin; height: 74vmin }'}</style>
        <LogoMark className="pic-icon" />
      </main>
    )
  }
  if (params.get('game') === 'pekacup') return <CupPic />
  const game = gameBySlug(params.get('game') ?? '')
  const icon = game && ICONS[game.slug]
  const side = (who: 'bot' | 'die', mood: 'win' | 'lose', colour: string, top: string, x: 'left' | 'right') => (
    <div style={{ position: 'absolute', [x]: 26, bottom: 0, width: 262 }}>
      <div style={{ marginBottom: -26, position: 'relative', zIndex: 1 }}><PaperFigure who={PAPER[who]} mood={mood} plain still /></div>
      <div style={{ height: 22, background: top, clipPath: 'polygon(6% 0, 94% 0, 100% 100%, 0 100%)' }} />
      <div style={{ height: 150, background: colour }} />
    </div>
  )
  return (
    <main data-ready style={{ ...full, width: 1200, height: 630, color: '#1c1512', fontFamily: '"Bricolage Grotesque", sans-serif', textAlign: 'center' }}>
      <style>{'*, *::before, *::after { animation: none !important; transition: none !important; } .pic-card { width: 270px; height: 270px } .pic-mini { width: 52px; height: 52px }'}</style>
      <svg viewBox="0 0 1200 630" style={{ position: 'absolute', inset: 0 }} fill="#fff" opacity=".2">
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M600 210L1500 110V310Z" transform={`rotate(${i * 22.5} 600 210)`} />)}
      </svg>
      {side('bot', 'win', 'linear-gradient(94deg, #ff9466 52%, #f08555 52.200%)', '#ffc9b2', 'left')}
      {side('die', 'lose', 'linear-gradient(94deg, #93aaff 52%, #8399ec 52.200%)', '#c9d4ff', 'right')}
      <div style={{ position: 'relative', display: 'grid', justifyItems: 'center', paddingTop: game ? 46 : 58 }}>
        {game && icon ? (
          <>
            <span style={{ width: 290, height: 290, display: 'grid', placeItems: 'center', borderRadius: 62, background: `linear-gradient(135deg, transparent 50%, rgb(60 20 0 / .08) 50%), ${icon.bg}`, boxShadow: '0 0 0 12px #fffaf0, 0 20px 0 6px #1c151226', transform: 'rotate(-4deg)' }}>
              <svg viewBox="0 0 48 48" width="250" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ fontFamily: '"Bricolage Grotesque", sans-serif' }}>{icon.art}</svg>
            </span>
            <b style={{ marginTop: 34, font: `800 ${game.name.length > 9 ? 92 : 116}px/1 "Bricolage Grotesque"`, letterSpacing: '-.045em', whiteSpace: 'nowrap' }}>{game.name}</b>
            <span style={{ marginTop: 14, display: 'flex', alignItems: 'center', gap: 12, fontSize: 36, fontWeight: 700, letterSpacing: '-.025em' }}><LogoMark className="pic-mini" />Lash vs Seven</span>
          </>
        ) : (
          <>
            <LogoMark className="pic-card" />
            <b style={{ marginTop: 26, font: '800 94px/1 "Bricolage Grotesque"', letterSpacing: '-.045em' }}>Lash vs Seven</b>
            <span style={{ marginTop: 18, fontSize: 37, fontWeight: 700, letterSpacing: '-.025em' }}>Pick a game. Settle it.</span>
          </>
        )}
      </div>
    </main>
  )
}

function CupPic() {
  return (
    <main data-ready style={{ ...full, width: 1200, height: 630, background: '#8e1414', color: '#fffaf0', fontFamily: '"Bricolage Grotesque", sans-serif', textAlign: 'center' }}>
      <style>{'*, *::before, *::after { animation: none !important; transition: none !important; } .pic-mini { width: 48px; height: 48px } .pic-cup svg { width: 100%; height: auto; display: block }'}</style>
      <svg viewBox="0 0 1200 630" style={{ position: 'absolute', inset: 0 }} fill="#fff" opacity=".07">
        {Array.from({ length: 16 }, (_, i) => <path key={i} d="M600 230L1500 130V330Z" transform={`rotate(${i * 22.5} 600 230)`} />)}
      </svg>
      <div style={{ position: 'absolute', left: 30, bottom: -8, width: 262 }}><PaperFigure who={PAPER.goat} mood="win" plain still /></div>
      <div style={{ position: 'absolute', right: 30, bottom: -8, width: 262 }}><PaperFigure who={PAPER.brute} mood="win" plain still /></div>
      <div style={{ position: 'relative', display: 'grid', justifyItems: 'center', paddingTop: 34 }}>
        <img src={PEKA_LOGO} alt="" style={{ display: 'block', height: 150 }} />
        <span className="pic-cup" style={{ width: 190, marginTop: 14 }}><Trophy /></span>
        <b style={{ marginTop: 14, font: '800 92px/1 "Bricolage Grotesque"', letterSpacing: '-.045em', whiteSpace: 'nowrap' }}>The Peka Cup</b>
        <span style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 12, fontSize: 32, fontWeight: 700, letterSpacing: '-.025em' }}><LogoMark className="pic-mini" />Football, on Lash vs Seven</span>
      </div>
    </main>
  )
}
