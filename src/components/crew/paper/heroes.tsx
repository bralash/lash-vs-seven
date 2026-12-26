import { useContext } from 'react'
import { Pulling } from './faces'
import { Hand, Legs, Limb, P, PaperFace, Weave, type PaperCharacter, type Shades } from './kit'

/* Thanops, Spidops, Ghops and Batops. */

/* ── Thanops: a mountain with a gauntlet ── */
const T: Shades = ['#f7effc', '#dcc4ec', '#b893d6', '#9570bd', '#73509c', '#54387a', '#2a1743']
export const THANOPS: PaperCharacter = {
  id: 'thanops', name: 'Thanops', bg: '#f0e8f6', shades: T, shadow: 110, headBox: '80 32 140 152',
  hat: [150, 68, 94], torso: { d: 'M48 180L98 150H202L252 180L208 288H92Z', at: [150, 176], w: 38, hem: 286 },
  back: (
    <>
      <circle cx="150" cy="142" r="104" fill="#dccbea" />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} transform={`rotate(${i * 60 - 90} 150 142) translate(272 142)`} d="M-13 0L0-11 13 0 0 11Z" fill="#c4a9dc" />)}
    </>
  ),
  body: (mood, on) => (
    <>
      <Legs gap={25} w={36} top={280} c={[T[4], T[5]]} shoe={[T[1], T[2]]} />
      <g className="crew-chest">
        <Limb at={[[62, 192], [34, 236], [52, 282]]} w={36} lit={T[2]} shade={T[3]} /><Hand x={54} y={290} r={21} lit={T[2]} shade={T[3]} />
        <P d="M48 180L98 150H202L252 180L208 288H92Z" c={T[4]} /><P d="M48 180L98 150L110 190L92 288Z" c={T[3]} /><P d="M252 180L202 150L190 190L208 288Z" c={T[5]} />
        <P d="M70 166L98 150H202L230 166L190 206L150 226L110 206Z" c={T[1]} /><P d="M150 150H202L230 166L190 206L150 226Z" c={T[2]} /><P d="M150 178L166 194L150 212L134 194Z" c={T[0]} />
        <P d="M90 270H210V288H92Z" c={T[1]} /><P d="M150 270H210V288H150Z" c={T[2]} />
        {on?.clothes}
      </g>
      {/* the gauntlet, up; when he sulks, the stones have gone out */}
      <g className={mood === 'win' ? 'crew-hail' : 'crew-chest'}>
        <Limb at={[[238, 194], [270, 184], [262, 136]]} w={34} lit={T[3]} shade={T[4]} />
        <P d="M236 142L232 96L246 74H282L294 98L288 142Z" c={T[0]} /><P d="M264 74H282L294 98L288 142H264Z" c={T[1]} /><P d="M234 128H290L288 146H237Z" c={T[2]} />
        <P d="M246 74l2-18h10l1 18zM261 74l1-20h10l1 20zM275 74l4-14 9 4-3 16z" c={T[1]} />
        {[[242, 90], [254, 88], [266, 88], [279, 91], [292, 110], [262, 112]].map(([x, y], i) => (
          <path key={i} className={mood === 'sulk' ? undefined : 'crew-stone'} style={{ animationDelay: `${i * 0.18}s` }} d={`M${x - 5} ${y}l5-6 5 6-5 6z`} transform={i === 5 ? `translate(${-x * 0.7} ${-y * 0.7}) scale(1.7)` : undefined} fill={mood === 'sulk' ? T[3] : ['#e2506b', '#3d8fe0', '#e8a020', '#35a86b', '#8a4fd0', '#ffcf3f'][i]} />
        ))}
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M98 86L116 52L150 40L184 52L202 86L198 142L174 178H126L102 142Z" c={T[2]} /><P d="M184 52L202 86L198 142L174 178L180 100Z" c={T[4]} /><P d="M98 86L116 52L150 40L126 84L116 140L102 142Z" c="#c9a9e2" />
      <P d="M104 142L126 178H174L196 142L170 156H130Z" c={T[3]} /><P d="M132 160h5v18h-5zM147 160h6v18h-6zM163 160h5v18h-5z" c={T[5]} />
      <PaperFace x={150} y={106} gap={23} dark={T[6]} brow={T[5]} mouth={T[6]} mouthY={35} mood={mood} />
    </>
  ),
}

/* ── Spidops: drawn the right way up, and hung upside down by crew.css ── */
const S: Shades = ['#fff4ec', '#ffcfb4', '#fb9c72', '#ee6a40', '#c94a29', '#96331c', '#3f1209']
const WEB = { fill: 'none', strokeWidth: 5, strokeLinejoin: 'round' } as const
export const SPIDOPS: PaperCharacter = {
  id: 'spidops', name: 'Spidops', bg: '#fbeae1', shades: S, shadow: 56, headBox: '84 34 132 144',
  hat: [150, 70, 88], torso: { d: 'M108 170H192L178 258H122Z', at: [150, 174], w: 24, hem: 256 },
  back: (
    <g stroke="#f3c6b0" {...WEB}>
      {[118, 84, 50].map((r) => <polygon key={r} points={Array.from({ length: 8 }, (_, i) => `${150 + r * Math.cos((i * Math.PI) / 4 + 0.39)},${178 + r * Math.sin((i * Math.PI) / 4 + 0.39)}`).join(' ')} />)}
      {[0, 1, 2, 3].map((i) => <path key={i} transform={`rotate(${i * 45 + 22.5} 150 178)`} d="M20 178H280" />)}
    </g>
  ),
  body: (_, on) => (
    <>
      <path className="crew-thread" d="M150 220V420" stroke={S[5]} strokeWidth="4" />
      <Limb at={[[134, 240], [70, 214], [100, 286]]} w={26} lit={S[3]} shade={S[4]} /><Limb at={[[166, 240], [230, 214], [200, 286]]} w={26} lit={S[4]} shade={S[5]} />
      <P d="M86 288l22-10 12 12-16 18-20-6z" c={S[5]} /><P d="M214 288l-22-10-12 12 16 18 20-6z" c={S[6]} />
      <g className="crew-chest">
        <P d="M112 172H188L176 256H124Z" c={S[3]} /><P d="M112 172H130L134 256H124Z" c={S[2]} /><P d="M188 172L176 256H164L170 172Z" c={S[4]} />
        <P d="M150 186L158 202L150 222L142 202Z" c={S[6]} /><path d="M144 196l-14-8M143 206l-16 4M156 196l14-8M157 206l16 4" stroke={S[6]} strokeWidth="4" />
        {on?.clothes}
      </g>
      <Limb at={[[120, 186], [92, 230], [146, 268]]} w={20} lit={S[2]} shade={S[3]} /><Limb at={[[180, 186], [208, 232], [154, 286]]} w={20} lit={S[3]} shade={S[4]} />
      <Hand x={150} y={270} lit={S[2]} shade={S[3]} /><Hand x={150} y={290} lit={S[3]} shade={S[4]} />
    </>
  ),
  head: (mood) => (
    <>
      <P d="M96 98L116 54L150 42L184 54L204 98L188 148L150 172L112 148Z" c={S[3]} /><P d="M96 98L116 54L150 42V80Z" c={S[2]} /><P d="M204 98L184 54L150 42V80L170 160L188 148Z" c={S[4]} />
      <path d="M150 42V84M150 124V172M116 54L144 90M184 54L156 90M112 148L142 118M188 148L158 118M124 66Q150 80 176 66M118 140Q150 124 182 140M130 158Q150 144 170 158" fill="none" stroke={S[5]} strokeWidth="2.5" opacity=".65" />
      <P d="M102 86L142 100L140 126L118 126L104 112Z" c={S[0]} /><P d="M198 86L158 100L160 126L182 126L196 112Z" c={S[0]} />
      <PaperFace x={150} y={110} gap={25} dark={S[6]} brow={S[6]} mouth={S[6]} mouthY={35} mood={mood} s={0.85} />
    </>
  ),
}

/* ── Ghops: a poncho, a skull and no small talk ── */
const N: Shades = ['#f4f1e2', '#d9d5b9', '#aeab86', '#85835f', '#646447', '#494a34', '#23251a']
/** the skull's stitched grin, until he's pulling a face with a mouth of its own */
const Stitches = () => (useContext(Pulling) ? null : <path d="M136 137v10M145 137v10M155 137v10M164 137v10" stroke={N[6]} strokeWidth="3" />)
export const GHOPS: PaperCharacter = {
  id: 'ghops', name: 'Ghops', bg: '#ecebdf', shades: N, shadow: 100, headBox: '80 34 140 144',
  hat: [150, 62, 86], torso: { d: 'M150 154L210 184L230 266H70L90 184Z', at: [150, 184], w: 38, hem: 262 },
  back: <><circle cx="150" cy="142" r="116" fill="#d5d3bd" /><circle cx="150" cy="142" r="92" fill="#ecebdf" /><P d="M144 6h12v272h-12zM14 136h272v12H14z" c="#d5d3bd" /></>,
  body: (mood, on) => (
    <>
      <Legs gap={24} w={30} top={280} c={[N[5], N[6]]} shoe={[N[6], '#171910']} />
      <g className="crew-chest">
        <Limb at={[[214, 204], [250, 232], [246, mood === 'win' ? 150 : 196]]} w={22} lit={N[3]} shade={N[4]} />
        <g transform={`translate(246 ${mood === 'win' ? 138 : 184})`}><P d="M-10-34h20v40h-20z" c={N[5]} /><P d="M0-34h10v40H0z" c={N[6]} /><P d="M-10-20h20v7h-20z" c={N[0]} /><P d="M-6-44h16v10H-6z" c={N[2]} /><Hand x={0} y={4} r={14} lit={N[5]} shade={N[6]} /></g>
        <P d="M150 154L210 184L236 292L200 284L178 304L150 288L122 304L100 284L64 292L90 184Z" c={N[3]} />
        <P d="M90 184L150 154L122 304L100 284L64 292Z" c={N[2]} /><P d="M90 184L112 172L86 288L64 292Z" c={N[1]} /><P d="M210 184L150 154L178 304L200 284L236 292Z" c={N[4]} />
        <P d="M150 154V288L136 296L130 200Z" c={N[3]} />
        <P d="M104 176L150 196L196 176L188 156H112Z" c={N[5]} /><P d="M150 196L196 176L188 156H150Z" c={N[6]} />
        <P d="M92 200L204 262L198 272L88 212Z" c={N[5]} /><P d="M138 218l22 12-6 16-22-12z" c={N[1]} />
        {on?.clothes}
      </g>
    </>
  ),
  head: (mood) => (
    <g className="crew-peek">
      <P d="M96 96L112 56L150 42L188 56L204 96L198 146L176 172H124L102 146Z" c={N[5]} /><P d="M96 96L112 56L150 42L120 84L116 160L102 146Z" c={N[4]} /><P d="M204 96L188 56L176 80L182 160L198 146Z" c={N[6]} />
      <P d="M112 84H188L186 130L170 162H130L114 130Z" c={N[0]} /><P d="M150 84H188L186 130L170 162H150Z" c={N[1]} />
      <PaperFace x={150} y={108} gap={21} dark={N[6]} brow={N[5]} mouth={N[6]} mouthY={34} mood={mood} />
      {mood === 'idle' && <Stitches />}
      <P d="M150 116l5 11h-10z" c={N[6]} />
      {/* night goggles pushed up, and the headset */}
      <P d="M104 62H196V76H104Z" c={N[6]} /><Hand x={132} y={66} r={15} lit={N[2]} shade={N[3]} /><Hand x={168} y={66} r={15} lit={N[2]} shade={N[3]} />
      <P d="M88 94h16v32H88z" c={N[2]} /><path d="M96 126L104 150L122 152" fill="none" stroke={N[2]} strokeWidth="5" />
    </g>
  ),
}

/* ── Batops: hides in his cape; there's kente inside it when he wins ── */
const K: Shades = ['#f1f1fa', '#c4c6e0', '#8e91b8', '#5f638d', '#454869', '#30324c', '#171829']
export const BATOPS: PaperCharacter = {
  id: 'batops', name: 'Batops', bg: '#e7e7f1', shades: K, shadow: 98, headBox: '82 16 136 160',
  hat: [150, 66, 68], torso: { d: 'M104 160H196L200 294H100Z', at: [150, 196], w: 32, hem: 290 },
  back: <><circle cx="150" cy="138" r="122" fill="#cdcee3" /><circle cx="186" cy="112" r="104" fill="#e7e7f1" /></>,
  body: (mood, on) => mood === 'win' ? (
    <>
      <Legs gap={20} w={28} c={[K[4], K[5]]} shoe={[K[5], K[6]]} />
      <g className="crew-flap">
        <P d="M150 160L70 128L2 150L18 176L6 206L28 224L24 256L56 262L64 296L112 280L150 300Z" c={K[4]} /><P d="M150 160L230 128L298 150L282 176L294 206L272 224L276 256L244 262L236 296L188 280L150 300Z" c={K[5]} />
        <P d="M140 172L74 144L30 160L42 214L78 252L116 262Z" c="#f1b32b" /><Weave x={42} y={166} w={84} cols={6} rows={6} c="#c2392f" />
        <P d="M160 172L226 144L270 160L258 214L222 252L184 262Z" c="#e09f1e" /><Weave x={174} y={166} w={84} cols={6} rows={6} c="#2c7d4d" />
      </g>
      <P d="M112 164H188L180 296H120Z" c={K[3]} /><P d="M150 164H188L180 296H150Z" c={K[4]} /><P d="M118 252H182V268H119Z" c={K[1]} />
      <P d="M150 196l8-8 20 2-10 8-4 14-14-6-14 6-4-14-10-8 20-2z" c={K[6]} />
      {on?.clothes}
      <Hand x={34} y={150} r={13} lit={K[2]} shade={K[3]} /><Hand x={266} y={150} r={13} lit={K[2]} shade={K[3]} />
    </>
  ) : (
    <g className="crew-chest">
      <P d="M150 148L204 170L242 320L212 334L192 318L172 336L150 320L128 336L108 318L88 334L58 320L96 170Z" c={K[4]} />
      <P d="M96 170L150 148L128 336L108 318Z" c={K[3]} /><P d="M96 170L108 318L88 334L58 320Z" c={K[2]} /><P d="M204 170L192 318L212 334L242 320Z" c={K[6]} /><P d="M150 148L172 336L192 318L204 170Z" c={K[5]} />
      <P d="M150 148L172 336L150 320L128 336Z" c={K[4]} />
      {on?.clothes}
    </g>
  ),
  head: (mood) => (
    <>
      <P d="M98 88L104 18L132 58H168L196 18L202 88L196 146L150 172L104 146Z" c={K[4]} /><P d="M98 88L104 18L132 58L118 96L116 152L104 146Z" c={K[3]} /><P d="M202 88L196 18L168 58L182 96L184 152L196 146Z" c={K[6]} />
      <P d="M110 128L136 120L150 128L164 120L190 128L184 152L150 172L116 152Z" c="#f1ddcf" /><P d="M150 128L164 120L190 128L184 152L150 172Z" c="#dcbfae" />
      <PaperFace x={150} y={102} gap={24} dark={K[0]} pupil={K[6]} brow={K[6]} mouth={K[6]} mouthY={43} mood={mood} />
      {/* the collar he hides behind */}
      {mood !== 'win' && <><P d="M88 178L104 150L150 176L128 206Z" c={K[2]} /><P d="M212 178L196 150L150 176L172 206Z" c={K[5]} /></>}
    </>
  ),
}
