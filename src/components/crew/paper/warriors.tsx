import { PaperFace, type PaperCharacter } from './kit'

/* Kratops: a wedge in a cape, axe stood beside him; behind him the rings of the Adinkrahene.
   Hulkops: a boulder leaning on his fists; behind him Dwennimmen, the ram's horns, for strength. */

export const KRATOPS: PaperCharacter = {
  id: 'kratops', name: 'Kratops', bg: '#f3e6dd', shadow: 112, headBox: '84 34 132 176',
  hat: [150, 74, 104], torso: { d: 'M88 164H212L206 266H94Z', at: [150, 180], w: 44, hem: 262, badge: [188, 238] },
  shades: ['#fbe6da', '#f4cfbd', '#dd7a6b', '#b94a45', '#8a2f33', '#6d2329', '#3d1219'],
  back: <><circle cx="150" cy="138" r="124" fill="#eab5a6" /><circle cx="150" cy="138" r="100" fill="#f3e6dd" /><circle cx="150" cy="138" r="82" fill="#eab5a6" /></>,
  body: (_, on) => (
    <>
      <path d="M112 296h32v40h-36z" fill="#6d2329" /><path d="M158 296h32l4 40h-36z" fill="#541a21" />

      <g className="crew-chest">
        {/* the cape: a wide wedge of panels, lit from the left */}
        <path d="M62 178L104 158L150 176L196 158L238 178L262 302L206 316L150 306L94 316L38 302Z" fill="#7c292e" />
        <path d="M62 178L104 158L122 210L94 316L38 302Z" fill="#b94a45" />
        <path d="M62 178L82 170L66 309L38 302Z" fill="#dd7a6b" />
        <path d="M238 178L196 158L186 214L206 316L262 302Z" fill="#8a2f33" /><path d="M238 178L218 168L232 309L262 302Z" fill="#75272d" />
        {/* what he wears under it, and the cloth with its woven blocks */}
        <path d="M112 186H188L198 312L150 304L102 312Z" fill="#c9544b" /><path d="M150 186H188L198 312L150 304Z" fill="#b34541" />
        <path d="M107 252H193L198 312L150 304L102 312Z" fill="#eda894" />
        <path d="M107 252h14v13h-15zM135 252h15v13h-15zM164 252h15v13h-15zM120 266h15v14h-15zM149 266h15v14h-15zM178 266h15v14h-14zM104 281h16v14h-17zM134 281h15v14h-15zM164 281h15v14h-15z" fill="#a53c3b" />
        <path d="M103 240H197V254H103Z" fill="#f8dccb" /><path d="M150 240H197V254H150Z" fill="#efc3af" />
        {on?.clothes}
        {/* the shoulder plate */}
        <path d="M44 208L56 166L98 150L112 172L86 214Z" fill="#f4c4b2" /><path d="M86 214L112 172L98 150L92 178Z" fill="#dd9482" />
        <circle cx="74" cy="184" r="14" fill="#a53c3b" /><circle cx="74" cy="184" r="9.5" fill="#f4c4b2" /><circle cx="74" cy="184" r="5" fill="#a53c3b" />
        {/* his arm held out, and the axe stood on the floor beside him, blade facing away */}
        <path d="M222 178L240 182L280 214L276 240L246 236L218 216Z" fill="#a53c3b" /><path d="M218 216L246 236L276 240L278 226L248 220Z" fill="#75272d" />
        <path d="M272 62h10V336h-10z" fill="#a53c3b" /><path d="M278 62h4V336h-4z" fill="#6d2329" />
        <path d="M280 84L314 56Q334 98 314 144L280 118Z" fill="#dd7a6b" /><path d="M280 101H316Q315 120 306 138L280 118Z" fill="#c9544b" /><path d="M314 56Q334 98 314 144L305 137Q318 100 305 63Z" fill="#f4bfae" />
        <path d="M267 74h20v54h-20z" fill="#8a2f33" /><path d="M278 74h9v54h-9z" fill="#6d2329" />
        <path d="M264 212h25v26h-25z" fill="#f8dccb" /><path d="M278 212h11v26h-11z" fill="#efc3af" />
      </g>

    </>
  ),
  head: (mood) => (
    <>

        <path d="M98 104Q98 44 150 42Q202 44 202 104V140H98Z" fill="#f4cfbd" />
        <path d="M172 47Q202 60 202 104V140H180Q188 90 172 47Z" fill="#e2a893" />
        <path d="M112 62Q122 49 138 44L136 140H114Q120 98 112 62Z" fill="#c9544b" />
        <path d="M94 118L120 126L150 118L180 126L206 118L198 176L164 206L150 232L136 206L102 176Z" fill="#6d252b" />
        <path d="M94 118L120 126L136 206L102 176Z" fill="#97383a" /><path d="M120 126L150 118V160L136 206Z" fill="#832f33" /><path d="M206 118L180 126L164 206L198 176Z" fill="#4c171f" />
        <path d="M138 202h24v11h-24z" fill="#f4c4b2" /><path d="M150 202h12v11h-12z" fill="#dd9482" />
        <PaperFace x={150} y={109} gap={23} dark="#3d1219" brow="#5e1f26" mouth="#f4c4b2" mouthY={42} mood={mood} />
      
    </>
  ),
}

const G = { cream: '#fbf6dc', pale: '#e4e4b4', light: '#add283', mid: '#86ba60', main: '#689f49', deep: '#4b8039', dark: '#345f2f', ink: '#1d3a20' }

/** one arm; the right one is the same shape turned over, in its own (shaded) greens */
function Arm({ up, c }: { up: boolean; c: [string, string, string, string] }) {
  return up ? (
    <>
      <path d="M92 186L98 140L62 116L58 82H14L6 128L36 182Z" fill={c[1]} /><path d="M92 186L98 140L62 116L58 82L44 82L42 126L70 158Z" fill={c[2]} />
      <path d="M8 44L20 28H54L68 44V78L54 92H20L6 78Z" fill={c[0]} /><path d="M68 44V78L54 92H20L42 78L48 50Z" fill={c[1]} />
      <path d="M22 28l4 22 6-22zM38 28l4 22 6-22z" fill={c[3]} />
    </>
  ) : (
    <>
      <path d="M46 156L88 166L86 236L74 286H18L8 226Z" fill={c[1]} /><path d="M88 166L86 236L74 286H46L56 226L60 172Z" fill={c[2]} />
      <path d="M8 288L24 270H68L84 288V320L70 338H22L6 320Z" fill={c[0]} /><path d="M84 288V320L70 338H22L50 320L58 290L68 270Z" fill={c[1]} />
      <path d="M22 338l5-22 6 22zM40 338l5-22 6 22zM58 338l5-22 6 22z" fill={c[3]} />
    </>
  )
}

export const HULKOPS: PaperCharacter = {
  id: 'hulkops', name: 'Hulkops', bg: '#e9efdc', shadow: 132, headBox: '68 32 164 168',
  hat: [150, 82, 118], torso: { d: 'M36 182L80 124L150 104L220 124L264 182L252 240L208 284H92L48 240Z', at: [150, 200], w: 48, hem: 280, badge: [208, 214] },
  shades: [G.cream, G.pale, G.light, G.main, G.deep, G.dark, G.ink],
  back: (
    <g fill="none" stroke="#c4d8a4" strokeWidth="21" strokeLinecap="butt">
          {[[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([x, y]) => (
            <path key={`${x}${y}`} transform={`translate(150 146) scale(${x} ${y})`} d="M0-10H54Q112-10 112-62Q112-112 68-112Q30-112 30-76Q30-48 58-48Q76-48 76-66" />
          ))}
        </g>
  ),
  body: (mood, on) => {
    const up = mood === 'win'
    return (
      <>
      <path d="M108 292h36v46h-40z" fill={G.deep} /><path d="M156 292h36l4 46h-40z" fill={G.dark} />
      {up && <g className="crew-chest"><Arm up c={[G.light, G.mid, G.main, G.main]} /><g transform="translate(300 0) scale(-1 1)"><Arm up c={[G.mid, G.main, G.deep, G.deep]} /></g></g>}

      <g className="crew-chest">
        <path d="M88 262H212L218 312L196 304L178 314L150 304L122 314L104 304L82 312Z" fill={G.dark} /><path d="M150 262H212L218 312L196 304L178 314L150 304Z" fill={G.ink} />
        {/* the boulder: shoulders, chest, belly */}
        <path d="M36 182L80 124L150 104L220 124L264 182L252 240L208 284H92L48 240Z" fill={G.main} />
        <path d="M36 182L80 124L112 180L92 284L48 240Z" fill={G.mid} />
        <path d="M264 182L220 124L188 180L208 284L252 240Z" fill={G.deep} />
        <path d="M94 176L150 190V230L112 234Z" fill={G.light} /><path d="M206 176L150 190V230L188 234Z" fill={G.mid} />
        <path d="M112 234L150 230V240L118 246Z" fill={G.main} /><path d="M188 234L150 230V240L182 246Z" fill={G.deep} />
        <path d="M118 246L150 240V284H108Z" fill={G.mid} />
        {/* what's left of the school shirt */}
        <path d="M80 124L116 114L104 166L112 196L94 224L86 208L74 236L62 206L44 214L36 182Z" fill={G.cream} /><path d="M116 114L104 166L112 196L94 224L90 176Z" fill={G.pale} />
        <path d="M220 124L184 114L196 166L188 196L206 224L214 208L226 236L238 206L256 214L264 182Z" fill={G.pale} /><path d="M264 182L220 124L230 184L226 236L238 206L256 214Z" fill="#cccf96" />
        {on?.clothes}
      </g>

      {!up && (
        <>
          <g className="crew-fist crew-fist--l"><Arm up={false} c={[G.light, G.mid, G.main, G.main]} /><path d="M46 156L88 166L86 204L74 192L62 212L50 194L26 208Z" fill={G.cream} /><path d="M88 166L86 204L74 192L70 162Z" fill={G.pale} /></g>
          <g className="crew-fist crew-fist--r"><g transform="translate(300 0) scale(-1 1)"><Arm up={false} c={[G.mid, G.main, G.deep, G.deep]} /><path d="M46 156L88 166L86 204L74 192L62 212L50 194L26 208Z" fill="#cccf96" /><path d="M88 166L86 204L74 192L70 162Z" fill={G.pale} /></g></g>
        </>
      )}

      {mood === 'idle' && <path className="crew-thump" d="M296 322l14-8M298 336h14M206 322l-10-8" stroke={G.dark} strokeWidth="5" strokeLinecap="round" />}
      </>
    )
  },
  head: (mood, on) => (
    <>

        {!on?.clothes && <><path d="M141 186h18l5 32-14 14-14-14z" fill={G.cream} /><path d="M150 186h9l5 32-14 14z" fill={G.pale} /></>}
        <path d="M100 92H200L210 142L192 184L150 194L108 184L90 142Z" fill={G.light} />
        <path d="M150 92H200L210 142L192 184L150 194Z" fill={G.mid} />
        <path d="M90 142L108 184L150 194V174L118 164Z" fill={G.mid} /><path d="M210 142L192 184L150 194V174L182 164Z" fill={G.main} />
        <path d="M142 146L150 128L158 146L150 153Z" fill={G.mid} /><path d="M150 128L158 146L150 153Z" fill={G.main} />
        <PaperFace x={150} y={136} gap={26} dark={G.ink} brow={G.dark} mouth={G.ink} mouthY={34} mood={mood} />
        {(mood === 'idle' || mood === 'sulk') && <path d="M136 171l4-13 5 13zM155 171l5-13 4 13z" fill={G.cream} />}
        {/* the mop, all folds */}
        <g>
          <path d="M88 116L70 88L92 88L84 56L114 66L122 34L150 58L178 34L186 66L216 56L208 88L230 88L212 116L190 98L172 110L150 98L128 110L110 98Z" fill={G.dark} />
          <path d="M88 116L70 88L92 88L110 98ZM84 56L114 66L110 98L92 88ZM122 34L150 58L128 110L114 66Z" fill="#457638" />
          <path d="M212 116L230 88L208 88L190 98ZM216 56L186 66L190 98L208 88ZM178 34L186 66L172 110L150 98Z" fill={G.ink} />
        </g>
      
    </>
  ),
}
