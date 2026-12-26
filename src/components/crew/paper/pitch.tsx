import { useContext } from 'react'
import { Cup } from '../../faces/goat'
import { Pulling } from './faces'
import { Hand, Legs, Limb, P, PaperFace, type PaperCharacter, type Shades } from './kit'

/* ── GOAT: small, sky blue, and always one touch ahead. No badge or sponsor on the shirt, ever. ── */
const G: Shades = ['#f4fbff', '#cfeafb', '#a5d8f5', '#7cc3ee', '#549fd0', '#2f6c9b', '#12293d']
const SKIN = { lit: '#f8d3b1', main: '#e9b78e', shade: '#cb9168', ink: '#2a1a12', lip: '#fff0e0' }
const HAIR = { lit: '#8a5a30', main: '#66401f', shade: '#482b13' }
const BEARD = { lit: '#b0713f', main: '#935a2f', shade: '#744320' }
const NAVY = '#1d2f4d'

/** the shirt's seven stripes, from the shoulder line down to the hem */
const shoulder = (x: number) => 166 + Math.abs(x - 150) * 0.34
const stripes = Array.from({ length: 7 }, (_, i) => {
  const t = [102 + i * 13.72, 102 + (i + 1) * 13.72], b = [94 + i * 16, 94 + (i + 1) * 16]
  const peak = i === 3 ? 'L150 166' : ''
  return { d: `M${t[0]} ${shoulder(t[0])}${peak}L${t[1]} ${shoulder(t[1])}L${b[1]} 276H${b[0]}Z`, c: i % 2 ? (i > 4 ? '#dbe7ef' : '#fdfeff') : i > 4 ? G[4] : i < 1 ? G[2] : G[3] }
})

/** a bare arm in a short sleeve */
const Arm = ({ at, right }: { at: [number, number][]; right?: boolean }) => {
  const [[x1, y1], [x2, y2]] = at
  return (
    <>
      <Limb at={at} w={19} lit={right ? SKIN.main : SKIN.lit} shade={SKIN.shade} />
      <Limb at={[[x1, y1], [x1 + (x2 - x1) * 0.62, y1 + (y2 - y1) * 0.62]]} w={27} lit={right ? G[3] : G[2]} shade={right ? G[5] : G[4]} />
    </>
  )
}
/** a hand pointing at the sky */
const Point = ({ x, y }: { x: number; y: number }) => <><Limb at={[[x, y - 8], [x, y - 32]]} w={10} lit={SKIN.lit} shade={SKIN.main} /><Hand x={x} y={y} r={13} lit={SKIN.lit} shade={SKIN.main} /></>

/** beaten: his shirt pulled up over his nose, so only the eyes show */
const ShirtUp = ({ mood }: { mood: string }) => {
  const look = useContext(Pulling)?.look ?? mood
  if (look !== 'lose' && look !== 'sulk' && look !== 'unlucky') return null
  return (
    <>
      <P d="M97 124L150 116L203 124L200 158L182 186H118L100 158Z" c="#fdfeff" />
      <P d="M97 124L112 122L120 186H118L100 158ZM127 119.500L142 117L144 186H132Z" c={G[2]} /><P d="M158 117L173 119.500L168 186H156Z" c={G[3]} />
      <P d="M188 122L203 124L200 158L182 186H180Z" c={G[4]} /><P d="M173 119.500L188 122L180 186H168Z" c="#dbe7ef" />
      <P d="M97 124L150 116L203 124L202 131L150 123L98 131Z" c={NAVY} />
    </>
  )
}

const HORN = 'M112 104C66 104 20 78 26 40C30 14 58 6 74 24C58 22 50 34 58 48C70 68 100 70 124 72Z'

export const GOAT: PaperCharacter = {
  id: 'goat', name: 'GOAT', bg: '#e4f1fa', shades: G, shadow: 92, headBox: '78 32 144 148',
  hand: [SKIN.lit, SKIN.main],
  hat: [150, 70, 94], torso: { d: 'M150 166L198 182L206 276H94L102 182Z', at: [150, 178], w: 26, hem: 274 },
  back: (
    // the joke in his name: a pair of curling horns behind him
    <>
      <circle cx="150" cy="164" r="108" fill="#c9e3f4" />
      <path d={HORN} fill="#b3d6ec" /><path d={HORN} fill="#a3cbe5" transform="translate(300 0) scale(-1 1)" />
    </>
  ),
  body: (mood, on) => (
    <>
      <Legs gap={23} w={24} top={284} c={[SKIN.lit, SKIN.main]} shoe={['#f3b83a', '#d99a20']} />
      <P d="M113 306h28v18h-28z" c="#fdfeff" /><P d="M159 306h28v18h-28z" c="#dbe7ef" /><P d="M113 306h28v5h-28zM159 306h28v5h-28z" c={G[3]} />
      <g className="crew-chest">
        {mood !== 'win' && <Arm at={[[106, 194], [66, 226], [100, 256]]} />}
        <P d="M98 264H202L208 300H154L150 288L146 300H92Z" c={NAVY} /><P d="M98 264H122L116 300H92Z" c="#33496d" /><P d="M178 264H202L208 300H184Z" c="#121f35" />
        {stripes.map((s) => <P key={s.d} d={s.d} c={s.c} />)}
        <P d="M124 172H176L150 200Z" c={SKIN.main} /><P d="M150 172H176L150 200Z" c={SKIN.shade} /><P d="M118 174L126 170L150 194L174 170L182 174L150 206Z" c={NAVY} />
        <text x="150" y="252" textAnchor="middle" fontSize="42" fontWeight="800" letterSpacing="-2" fontFamily="Bricolage Grotesque, system-ui, sans-serif" fill={NAVY} stroke="#fdfeff" strokeWidth="6" strokeLinejoin="round" paintOrder="stroke">10</text>
        {on?.clothes}
      </g>
      {mood === 'win' ? (
        // one finger to the sky, his World Cup in the other hand
        <g className="crew-sky">
          <Arm at={[[106, 196], [62, 172], [62, 118]]} /><Point x={62} y={106} />
          <Arm at={[[194, 196], [238, 172], [238, 118]]} right />
          <g transform="translate(238 136) scale(1.25)"><Cup /></g>
          <Hand x={238} y={104} r={14} lit={SKIN.lit} shade={SKIN.main} />
        </g>
      ) : (
        <g className="crew-chest">
          <Arm at={[[194, 194], [232, 226], [222, 254]]} right />
          {/* the captain's armband */}
          <P d="M205 194L224 210L214 223L195 207Z" c="#f3b83a" />
          <Hand x={220} y={260} r={13} lit={SKIN.lit} shade={SKIN.main} />
        </g>
      )}
      {/* never far from the ball */}
      <g transform="translate(226 310)"><g className="crew-ball">
        <P d="M-11-26H11L26-11V11L11 26H-11L-26 11V-11Z" c="#fdfeff" /><P d="M0-26H11L26-11V11L11 26H0Z" c="#cdd8e0" />
        <P d="M0-10L10-3L6 9H-6L-10-3Z" c={NAVY} /><P d="M-11-26H0L-3-19L-13-17ZM-26-11L-20-9L-18 3L-26 9ZM-14 23L-9 17L-1 22L-3 26H-11Z" c={NAVY} /><P d="M11-26H0L3-19L13-17ZM26-11L20-9L18 3L26 9ZM14 23L9 17L1 22L3 26H11Z" c="#121f35" />
      </g></g>
    </>
  ),
  head: (mood, on) => (
    <>
      <P d="M92 100h14v30H92zM194 100h14v30h-14z" c={SKIN.shade} />
      <P d="M102 90L118 58H182L198 90L194 138L174 170H126L106 138Z" c={SKIN.main} /><P d="M102 90L118 58L122 84L120 140L106 138Z" c={SKIN.lit} /><P d="M198 90L182 58L178 84L180 140L194 138Z" c={SKIN.shade} />
      <P d="M148 108L156 126H142Z" c={SKIN.shade} />
      {/* the beard: up to the ears, over the lip, close at the chin */}
      <P d="M102 100L112 104L118 128L134 132L150 128L166 132L182 128L188 104L198 100L195 142L176 170L150 178L124 170L105 142Z" c={BEARD.main} />
      <P d="M102 100L112 104L118 128L126 168L124 170L105 142Z" c={BEARD.lit} /><P d="M198 100L188 104L182 128L174 168L176 170L195 142Z" c={BEARD.shade} />
      <PaperFace x={150} y={106} gap={23} dark={SKIN.ink} brow={HAIR.shade} mouth={SKIN.lip} mouthY={41} mood={mood} calm />
      <ShirtUp mood={mood} />
      {on?.hat ? (
        <><P d="M100 104L104 74L120 60H180L196 74L200 104L188 84H112Z" c={HAIR.main} /><P d="M100 104L104 74L120 60L112 84Z" c={HAIR.lit} /></>
      ) : (
        <>
          {/* short at the sides, brushed across on top */}
          <P d="M99 106L98 74L112 48L142 34L178 38L202 60L201 106L190 84L170 78L140 84L112 82Z" c={HAIR.main} />
          <P d="M99 106L98 74L112 48L142 34L122 62L112 82Z" c={HAIR.lit} /><P d="M178 38L202 60L201 106L190 84L170 78Z" c={HAIR.shade} />
          <P d="M142 34L178 38L160 58L122 62Z" c={HAIR.lit} />
        </>
      )}
    </>
  ),
}
