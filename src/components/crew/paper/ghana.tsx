import { Hand, Legs, Limb, P, PaperFace, Weave, type PaperCharacter, type Shades } from './kit'

/* Anansops, Trotrops, Yaa Asantewops and Addo D. The three people have brown skin; the paper round
   them is their own colour. */

const SKIN = { lit: '#935c3c', main: '#7b4a30', shade: '#613824', ink: '#28140c', lip: '#efc2a2' }

/* ── Anansops: thin as a reed, eight limbs, always rubbing his hands ── */
const A: Shades = ['#fdf3e3', '#eccfa3', '#cf9f66', '#a8743f', '#81542b', '#5d3a1d', '#2b180a']
const legs: [number, number][][] = [[[136, 196], [62, 136], [26, 196]], [[136, 212], [48, 196], [16, 270]], [[138, 230], [66, 246], [50, 334]]]
export const ANANSOPS: PaperCharacter = {
  id: 'anansops', name: 'Anansops', bg: '#f6ecdd', shades: A, shadow: 122, headBox: '82 28 136 148',
  hat: [150, 76, 92], torso: { d: 'M118 170H182L192 282H108Z', at: [150, 176], w: 22, hem: 280 },
  back: (
    // Ananse Ntontan, the spider's web: wisdom and craftiness
    <g>
      <circle cx="150" cy="140" r="122" fill="#e6cfa9" />
      {Array.from({ length: 8 }, (_, i) => <ellipse key={i} cx="150" cy="62" rx="22" ry="30" fill="#f6ecdd" transform={`rotate(${i * 45} 150 140)`} />)}
    </g>
  ),
  body: (_, on) => (
    <>
      <g className="crew-legs">
        {legs.map((l, i) => <Limb key={i} at={l} w={13} lit={A[3]} shade={A[5]} />)}
        {legs.map((l, i) => <Limb key={`r${i}`} at={l.map(([x, y]) => [300 - x, y])} w={13} lit={A[4]} shade={A[6]} />)}
      </g>
      <Legs gap={16} w={16} top={264} c={[A[4], A[5]]} shoe={[A[2], A[3]]} />
      <g className="crew-chest">
        <P d="M124 170H176L188 276H112Z" c={A[4]} /><P d="M124 170H138L130 276H112Z" c={A[3]} /><P d="M176 170L188 276H166L164 170Z" c={A[5]} />
        <P d="M122 172L146 170L190 262L188 282H112L114 262H160Z" c="#f3b83a" /><Weave x={114} y={262} w={74} cols={7} rows={1} h={19} c="#2c7d4d" /><P d="M130 172l12-1 8 18-12 4zM154 206l12-6 8 18-12 6z" c="#c2392f" />
        {on?.clothes}
      </g>
      <g className="crew-scheme">
        <Limb at={[[126, 188], [98, 226], [142, 236]]} w={14} lit={A[2]} shade={A[4]} /><Limb at={[[174, 188], [202, 226], [158, 236]]} w={14} lit={A[3]} shade={A[5]} />
        <Hand x={144} y={232} r={12} lit={A[2]} shade={A[3]} /><Hand x={157} y={232} r={12} lit={A[3]} shade={A[4]} />
      </g>
    </>
  ),
  head: (mood, on) => (
    <>
      <P d="M96 104L112 64H188L204 104L186 150L150 172L114 150Z" c={A[4]} /><P d="M96 104L112 64L124 100L122 156L114 150Z" c={A[3]} /><P d="M204 104L188 64L178 100L178 156L186 150Z" c={A[5]} />
      {/* four little eyes beside the big two */}
      {[[108, 100], [114, 120], [192, 100], [186, 120]].map(([x, y]) => <circle key={`${x}${y}`} cx={x} cy={y} r="4.5" fill={A[0]} />)}
      <PaperFace x={150} y={110} gap={18} dark={A[0]} pupil={A[6]} brow={A[6]} mouth={A[0]} mouthY={35} mood={mood === 'idle' ? 'smug' : mood} />
      {/* a storyteller's cap */}
      {!on?.hat && <><P d="M104 80L116 46L172 30L206 58L196 80Z" c="#f3b83a" /><P d="M172 30L206 58L196 80H160Z" c="#d99a20" /><P d="M102 70H198V84H102Z" c="#c2392f" /><Weave x={102} y={70} w={96} cols={9} rows={1} h={14} c="#2c7d4d" /></>}
    </>
  ),
}

/* ── Trotrops: a ball with a bigger ball on top, hanging out of his door ── */
const Y: Shades = ['#fffbe8', '#ffe9a3', '#fbd050', '#eeb324', '#c98d12', '#966508', '#3a2503']
export const TROTROPS: PaperCharacter = {
  id: 'trotrops', name: 'Trotrops', bg: '#faf1d6', shades: Y, shadow: 104, headBox: '82 32 164 156',
  hand: [SKIN.lit, SKIN.main],
  hat: [166, 74, 116], torso: { d: 'M126 174H208L230 214V250L208 280H126L104 250V214Z', at: [167, 182], w: 34, hem: 276 },
  back: <><circle cx="172" cy="140" r="112" fill="#f3dc9c" />{Array.from({ length: 12 }, (_, i) => <path key={i} d="M164 22L172 2L180 22Z" fill="#f3dc9c" transform={`rotate(${i * 30} 172 140)`} />)}</>,
  body: (mood, on) => (
    <>
      <P d="M-2 336V66L14 52H58L72 66V336Z" c={Y[0]} /><P d="M40 52H58L72 66V336H40Z" c={Y[1]} /><P d="M8 150V82L18 72H50L60 82V150Z" c="#a9d5e6" /><P d="M8 150V82L18 72H42Z" c="#cfeaf4" />
      <P d="M-2 200H72V216H-2Z" c={Y[3]} /><P d="M-2 216H72V230H-2Z" c={Y[5]} /><P d="M70 150h9v112h-9z" c={Y[5]} />
      <g className="crew-lean">
        <Limb at={[[140, 282], [128, 322]]} w={22} lit={SKIN.main} shade={SKIN.shade} /><P d="M106 336L112 322H142L148 336Z" c={Y[4]} />
        <g className="crew-kick"><Limb at={[[192, 280], [224, 306]]} w={22} lit={SKIN.main} shade={SKIN.shade} /><P d="M212 322L226 298L250 312L246 324Z" c={Y[4]} /></g>
        <Limb at={[[122, 208], [98, 224], [78, 206]]} w={20} lit={SKIN.lit} shade={SKIN.shade} /><Hand x={75} y={204} r={14} lit={SKIN.lit} shade={SKIN.main} />
        <g className="crew-chest">
          <P d="M114 262H220L226 298L196 306L168 298L138 306L108 296Z" c={Y[5]} /><P d="M168 262H220L226 298L196 306L168 298Z" c="#7c5205" />
          <P d="M126 174H208L230 214V250L206 282H128L104 250V214Z" c={SKIN.main} /><P d="M104 250L128 282H150L132 246Z" c={SKIN.lit} /><P d="M230 250L206 282H180L200 246Z" c={SKIN.shade} />
          <P d="M126 174H208L230 214V244L168 258L104 244V214Z" c={Y[2]} /><P d="M126 174H142L128 249L104 244V214Z" c={Y[1]} /><P d="M208 174L230 214V244L204 250L190 174Z" c={Y[4]} />
          <P d="M104 214L168 230L230 214V228L168 244L104 228Z" c="#fffdf4" />
          {on?.clothes}
          <P d="M136 174h9l74 68-6 6z" c={Y[6]} /><P d="M184 232H222L226 266H184Z" c={Y[5]} /><P d="M204 232H222L226 266H204Z" c="#7c5205" /><P d="M192 232l3-14h20l2 14z" c="#79b98a" />
        </g>
        {mood === 'sulk' ? (
          <><Limb at={[[216, 206], [240, 232], [234, 264]]} w={20} lit={SKIN.main} shade={SKIN.shade} /><Hand x={234} y={268} r={14} lit={SKIN.lit} shade={SKIN.main} /></>
        ) : (
          <>
            <Limb at={[[216, 206], [262, 208], [262, 168]]} w={20} lit={SKIN.main} shade={SKIN.shade} />
            <g className="crew-circle">
              {mood === 'win' ? [-40, -14, 12, 38].map((r, i) => <g key={r} transform={`translate(262 160) rotate(${r})`}><P d="M-12-58H12V-10H-12Z" c={i % 2 ? '#9bd0a8' : '#6fae80'} /></g>) : <Limb at={[[262, 152], [265, 128]]} w={10} lit={SKIN.lit} shade={SKIN.main} />}
              <Hand x={262} y={160} r={15} lit={SKIN.lit} shade={SKIN.main} />
            </g>
          </>
        )}
      </g>
    </>
  ),
  head: (mood) => (
    <g className="crew-lean">
      <P d="M94 100h14v34H94zM222 100h14v34h-14z" c={SKIN.shade} />
      <P d="M102 92L126 62H206L230 92V142L204 176H128L102 142Z" c={SKIN.main} /><P d="M102 92L126 62L122 168L102 142Z" c={SKIN.lit} /><P d="M230 92L206 62L212 166L230 142Z" c={SKIN.shade} />
      <P d="M118 100L144 92H188L212 100V150L190 166H140L118 150Z" c={SKIN.lit} />
      <PaperFace x={165} y={118} gap={24} dark={SKIN.ink} brow={SKIN.ink} mouth={mood === 'smug' || mood === 'sulk' || mood === 'ouch' ? SKIN.ink : '#fff3d6'} mouthY={32} mood={mood === 'idle' ? 'idle' : mood} calm s={1.05} />
      {/* the towel, one end down his neck, and a cedi behind his ear */}
      <P d="M96 94L112 54L146 38H190L220 54L236 94L166 78Z" c={Y[2]} /><P d="M96 94L112 54L146 38L132 85Z" c={Y[1]} /><P d="M190 38L220 54L236 94L200 85Z" c={Y[4]} /><P d="M104 74L166 60L228 74L231 82L166 68L101 82Z" c="#c2392f" />
      <P d="M218 60L240 92L250 150L232 156L222 112Z" c={Y[3]} />
      <g transform="rotate(-28 96 104)"><P d="M74 96h34v15H74z" c="#79b98a" /><circle cx="91" cy="103.5" r="4" fill="#dff0e2" /></g>
    </g>
  ),
}

/* ── Yaa Asantewops: a tall bell of kente that nobody walks past ── */
const Q: Shades = ['#fff1f5', '#f6c3d2', '#e58aa7', '#c94f78', '#a5345d', '#7a2145', '#3a0c1f']
const GOLD = '#f3b83a'
export const YAA: PaperCharacter = {
  id: 'yaa', name: 'Yaa Asantewops', bg: '#f8e8ed', shades: Q, shadow: 104, headBox: '76 0 148 178',
  hand: [SKIN.lit, SKIN.main],
  hat: [150, 70, 92], torso: { d: 'M150 168L198 184L218 266H82L102 184Z', at: [150, 182], w: 30, hem: 264 },
  back: <>{Array.from({ length: 9 }, (_, i) => <path key={i} d="M138 26L150 4L162 26L156 120H144Z" fill="#efc7d3" transform={`rotate(${i * 22.5 - 90} 150 152)`} />)}<circle cx="150" cy="152" r="96" fill="#efc7d3" /></>,
  body: (_, on) => (
    <>
      <g className="crew-chest">
        <Limb at={[[108, 196], [66, 232], [108, 262]]} w={20} lit={SKIN.lit} shade={SKIN.shade} />
        <P d="M150 170L198 186L240 336H60L102 186Z" c={Q[3]} /><P d="M102 186L126 178L104 336H60Z" c={Q[2]} /><P d="M198 186L174 178L196 336H240Z" c={Q[5]} />
        <P d="M93 218H207L213 240H87ZM75 282H225L231 304H69Z" c={GOLD} /><Weave x={89} y={218} w={122} cols={9} rows={2} h={11} c="#2c7d4d" /><Weave x={71} y={282} w={158} cols={11} rows={2} h={11} c="#c2392f" />
        {/* the cloth over one shoulder */}
        <P d="M98 184L128 172L206 262L196 292L160 262Z" c={Q[1]} /><P d="M128 172L206 262L201 277L112 178Z" c={Q[2]} />
        <P d="M118 176L150 166L182 176L168 194L150 200L132 194Z" c={SKIN.main} /><path d="M122 180Q150 204 178 180" fill="none" stroke={GOLD} strokeWidth="8" strokeDasharray="7 3" />
        {on?.clothes}
      </g>
      {/* her staff, with the Golden Stool on top */}
      <P d="M252 104h8v232h-8z" c="#c98d12" /><P d="M256 104h4v232h-4z" c="#966508" />
      <g className="crew-glow"><P d="M230 54Q256 76 282 54L278 74Q256 88 234 74Z" c={GOLD} /><P d="M246 78h20v16h-20z" c="#c98d12" /><P d="M234 92h44v10h-44z" c={GOLD} /></g>
      <Limb at={[[194, 196], [228, 224], [254, 200]]} w={20} lit={SKIN.main} shade={SKIN.shade} /><Hand x={256} y={196} r={13} lit={SKIN.lit} shade={SKIN.main} />
    </>
  ),
  head: (mood, on) => (
    <>
      <P d="M108 98H192L194 134L172 164L150 172L128 164L106 134Z" c={SKIN.main} /><P d="M108 98H124L126 162L106 134Z" c={SKIN.lit} /><P d="M192 98L194 134L172 164L178 98Z" c={SKIN.shade} />
      <PaperFace x={150} y={122} gap={20} dark={SKIN.ink} brow={SKIN.ink} mouth={SKIN.lip} mouthY={29} mood={mood} s={0.95} />
      {on?.hat ? <><P d="M100 112L102 70L126 46H174L198 70L200 112L180 92L150 84L120 92Z" c="#3a2016" /><P d="M100 112L102 70L126 46L120 92Z" c="#573324" /></> : <><P d="M98 104L84 52L112 14L170 2L216 36L204 104L150 84Z" c={Q[3]} /><P d="M98 104L84 52L112 14L130 60L118 96Z" c={Q[2]} /><P d="M170 2L216 36L204 104L176 94Z" c={Q[5]} />
      <P d="M94 90L150 70L207 90L204 106L150 86L98 106Z" c={GOLD} /><P d="M104 40L196 20L212 34L88 62Z" c={GOLD} /><path d="M112 90l12-4 3 9-12 4zM136 82l12-4 2 8-12 4zM162 78l12 4-2 9-12-4zM186 86l12 5-2 8-12-4z" fill="#2c7d4d" /></>}
      <g className="crew-hoops" fill="none" stroke={GOLD} strokeWidth="6"><circle cx="104" cy="152" r="11" /><circle cx="196" cy="152" r="11" /></g>
    </>
  ),
}

/* ── Addo D: glasses first, then everything else ── */
const E: Shades = ['#eefaf5', '#bfe3d5', '#80c0ab', '#3f8f7a', '#2b6f5e', '#1e5145', '#0c2820']
export const ADDO: PaperCharacter = {
  id: 'addo', name: 'Addo D', bg: '#e3f0eb', shades: E, shadow: 90, headBox: '78 32 144 148',
  hand: [SKIN.lit, SKIN.main],
  hat: [150, 66, 88], torso: { d: 'M150 166L206 184L216 288H84L94 184Z', at: [150, 180], w: 28, hem: 286 },
  back: <><P d="M150 6L183 98L281 101L204 161L231 255L150 200L69 255L96 161L19 101L117 98Z" c="#c1dcd2" /></>,
  body: (mood, on) => (
    <>
      <Legs gap={22} w={32} top={272} c={[E[4], E[5]]} shoe={[E[6], '#071a15']} />
      <g className="crew-chest">
        <Limb at={[[92, 200], [54, 234], [98, 258]]} w={24} lit={E[2]} shade={E[4]} />
        <P d="M150 166L206 184L216 288H84L94 184Z" c={E[3]} /><P d="M94 184L124 174L108 288H84Z" c={E[2]} /><P d="M206 184L176 174L192 288H216Z" c={E[5]} />
        <P d="M126 172H174L150 240Z" c="#fffdf6" /><P d="M150 172H174L150 240Z" c={E[1]} /><P d="M144 178h12l5 38-11 18-11-18z" c={GOLD} /><P d="M150 178h6l5 38-11 18z" c="#d99a20" />
        <P d="M126 172L112 196L126 206L118 212L150 246Z" c={E[4]} /><P d="M174 172L188 196L174 206L182 212L150 246Z" c={E[6]} />
        <P d="M186 218h16v4h-16z" c="#c2392f" /><P d="M186 222h16v4h-16z" c={GOLD} /><P d="M186 226h16v4h-16z" c="#5fb37c" />
        <circle cx="150" cy="262" r="4" fill={E[1]} />
        {on?.clothes}
      </g>
      <g className={mood === 'win' ? 'crew-hail' : 'crew-chest'}>
        <Limb at={[[206, 202], [250, 214], [250, 166]]} w={24} lit={E[4]} shade={E[5]} />
        {mood === 'win' ? (
          <><Limb at={[[246, 144], [236, 110]]} w={10} lit={SKIN.lit} shade={SKIN.main} /><Limb at={[[254, 144], [264, 110]]} w={10} lit={SKIN.lit} shade={SKIN.main} /></>
        ) : (
          <g transform="rotate(8 250 120)"><P d="M222 82H274V146H222Z" c="#fffdf6" /><P d="M226 78H280V140H226Z" c={GOLD} /><P d="M226 78h8v62h-8z" c="#c98d12" /><text x="257" y="114" textAnchor="middle" fontSize="18" fontWeight="800" fontFamily="Bricolage Grotesque" fill={E[6]}>SHS</text></g>
        )}
        <Hand x={250} y={152} r={14} lit={SKIN.lit} shade={SKIN.main} />
      </g>
    </>
  ),
  head: (mood) => (
    <>
      <P d="M92 100h14v30H92zM194 100h14v30h-14z" c={SKIN.shade} />
      <P d="M102 90L118 54L150 42L182 54L198 90L194 136L174 170H126L106 136Z" c={SKIN.main} /><P d="M102 90L118 54L150 42L122 84L120 160L106 136Z" c={SKIN.lit} /><P d="M198 90L182 54L178 84L180 160L194 136Z" c={SKIN.shade} />
      <P d="M126 58L146 50L132 68Z" c="#b98263" />
      <PaperFace x={150} y={112} gap={24} dark={SKIN.ink} brow={SKIN.ink} mouth={mood === 'win' ? '#fff3d6' : SKIN.ink} mouthY={39} mood={mood} calm />
      <g className="crew-specs" fill="#fffaf0" fillOpacity=".3" stroke={E[6]} strokeWidth="6"><circle cx="126" cy="112" r="20" /><circle cx="174" cy="112" r="20" /><path d="M146 110h8M106 108l-10-3M194 108l10-3" fill="none" /></g>
    </>
  ),
}
