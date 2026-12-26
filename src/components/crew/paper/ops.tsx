import { useContext } from 'react'
import { Pulling } from './faces'
import { Hand, Legs, Limb, P, PaperFace, type Mood, type PaperCharacter, type Shades } from './kit'

/* Ops: a little monitor on a black cloak, fingertips together, already three moves ahead. Only ever
   the opponent: players can't wear her. */

export const OPS_SHADES: Shades = ['#ffd23f', '#8d879b', '#676174', '#484354', '#35313f', '#26232e', '#14121a']
const Z = OPS_SHADES
/** her screen: a loading bar while she thinks, her face the rest of the time */
function Screen({ mood }: { mood: Mood }) {
  if (useContext(Pulling)?.look === 'think') return <g fill={Z[0]}>{[0, 1, 2, 3, 4].map((i) => <rect key={i} className="crew-dot" style={{ animationDelay: `${i * 0.12}s` }} x={106 + i * 18.5} y="107" width="13" height="20" rx="2" />)}</g>
  return <PaperFace x={150} y={112} gap={28} dark={Z[0]} pupil={Z[6]} brow={Z[0]} mouth={Z[0]} mouthY={29} mood={mood} s={1.1} />
}
export const OPS: PaperCharacter = {
  id: 'ops', name: 'Ops', bg: '#ebe8ee', shades: Z, shadow: 92, headBox: '68 48 164 146',
  back: <><P d="M150 10L278 232H22Z" c="#d6d1dc" /><P d="M150 62L232 204H68Z" c="#ebe8ee" /></>,
  body: () => (
    <>
      <Legs gap={20} w={24} top={300} c={[Z[5], Z[6]]} shoe={[Z[4], Z[5]]} />
      <g className="crew-chest">
        <P d="M116 184H184L222 316L186 310L150 318L114 310L78 316Z" c={Z[4]} /><P d="M116 184H132L112 311L78 316Z" c={Z[3]} /><P d="M184 184L222 316L186 310L168 184Z" c={Z[6]} />
        <P d="M150 196L128 186V210ZM150 196L172 186V210Z" c="#ff5a1f" /><P d="M172 186V210L150 196Z" c="#cf4313" />
        <circle cx="150" cy="226" r="4" fill={Z[0]} />
      </g>
      <g className="crew-scheme">
        <Limb at={[[116, 200], [88, 248], [142, 256]]} w={18} lit={Z[2]} shade={Z[3]} /><Limb at={[[184, 200], [212, 248], [158, 256]]} w={18} lit={Z[4]} shade={Z[5]} />
        <Hand x={143} y={254} r={12} lit="#fffaf0" shade="#ddd6cc" /><Hand x={158} y={254} r={12} lit="#ddd6cc" shade="#c4bcb1" />
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M136 172h28v16h-28z" c={Z[6]} />
      <P d="M74 74L90 58H210L226 74V164L210 180H90L74 164Z" c={Z[4]} /><P d="M90 58H210L226 74H74Z" c={Z[2]} /><P d="M226 74V164L210 180V84Z" c={Z[6]} /><P d="M74 74L90 84V180L74 164Z" c={Z[3]} />
      <P d="M90 78H210V160H90Z" c="#0e0c13" /><P d="M90 78H168L112 160H90Z" c="#1d1a26" />
      <Screen mood={mood} />
      <path d="M98 170h30" stroke={Z[2]} strokeWidth="4" /><circle cx="200" cy="170" r="3.5" fill="#ff5a1f" />
    </>
  ),
}
