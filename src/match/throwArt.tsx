import type { CSSProperties, ReactNode } from 'react'
import { P } from '../components/crew/paper/folds'
import { webPath } from '../components/faces/spidops'

/*
 * Everything that gets thrown (Throws.tsx) and the mess it leaves on a face, folded out of paper like
 * the crew: flat panels, no outlines, light from the left. Each is drawn in a 40×40 box.
 */

/** the six stones' colours, lit and shaded; which one flies is picked from the flight, so it's random per throw */
const STONES = [['#7fb0ff', '#3a7bff', '#2257c9'], ['#ff8a8a', '#e5333b', '#a81f2b'], ['#cda3ff', '#9b4dff', '#6b2bc2'], ['#fff0a3', '#ffd23f', '#d99f17'], ['#ffc185', '#ff8c1a', '#c96208'], ['#8fe3a8', '#2fbf5b', '#1c8a3e']]

const coin = (x: number, y: number, r: number) => (
  <g key={`${x}-${y}-${r}`} transform={`translate(${x} ${y}) scale(${r})`}>
    <P d="M-.4-1H.4L1-.4V.4L.4 1H-.4L-1 .4V-.4Z" c="#ffd257" /><P d="M0-1H.4L1-.4V.4L.4 1H0Z" c="#d99a1f" /><P d="M0-.55L.5 0L0 .55L-.5 0Z" c="#fff0b0" />
  </g>
)
const star = (x: number, y: number, r: number, c = '#ffc531', d = '#e8960c') => (
  <g key={`${x}-${y}-${r}`} transform={`translate(${x} ${y}) scale(${r})`}>
    <P d="M0-1L.29-.4L.95-.31L.47.15L.59.81L0 .5L-.59.81L-.47.15L-.95-.31L-.29-.4Z" c={c} /><P d="M0-1L.29-.4L.95-.31L.47.15L.59.81L0 .5Z" c={d} />
  </g>
)
/** a small six-sided nut, flat on */
const nut = (x: number, y: number, r: number) => (
  <g key={`${x}-${y}`} transform={`translate(${x} ${y}) scale(${r})`}>
    <P d="M-.5-.9H.5L1 0L.5 .9H-.5L-1 0Z" c="#b9e4f6" /><P d="M0-.9H.5L1 0L.5 .9H0Z" c="#2f83b5" /><P d="M-.2-.4H.2L.45 0L.2 .4H-.2L-.45 0Z" c="#123a57" />
  </g>
)
/** Die's little red die, seen from its corner: the numbers on its top, left and right (1 or 3) */
const smallDie = (left: number) => (
  <>
    <P d="M20 3L36 11L20 20L4 11Z" c="#ffb3a3" /><P d="M4 11L20 20V38L4 28Z" c="#dd4f3e" /><P d="M36 11L20 20V38L36 28Z" c="#8d2620" />
    <P d="M20 8.500L25 11L20 14L15 11Z" c="#fffdf5" />
    {(left === 1 ? [[12, 24.500]] : [[7.500, 18], [12, 24.500], [16.500, 31]]).map(([x, y]) => <P key={y} d={`M${x - 1.800} ${y - 3}L${x + 1.800} ${y - 1}V${y + 3}L${x - 1.800} ${y + 1}Z`} c="#fffdf5" />)}
    {[[24, 30.500], [32, 18.500]].map(([x, y]) => <P key={y} d={`M${x - 1.600} ${y - 1}L${x + 1.600} ${y - 3}V${y + 1}L${x - 1.600} ${y + 3}Z`} c="#f5ead0" />)}
  </>
)
/** little wedges flying off a knock */
const whack = (c = '#1c1512') => <P d="M2 9L11 13L10 15ZM1 21L10 20V22ZM4 33L11 27L12 29ZM38 9L29 13L30 15ZM39 21L30 20V22ZM36 33L29 27L28 29Z" c={c} />
const drips = (c: string) => <g className="throw__drips"><P d="M10 29L12 33L10 36L8 33Z" c={c} /><P d="M20 31L22 35L20 38L18 35Z" c={c} /><P d="M30 28L32 32L30 35L28 32Z" c={c} /></g>

export const THROW_ART = {
  tomato: () => (
    <>
      <P d="M12 11H28L36 19V28L28 37H12L4 28V19Z" c="#f0604a" /><P d="M20 11H28L36 19V28L28 37H20Z" c="#c63f30" /><P d="M8 20L13 14L16 16L11 23Z" c="#ffa08c" />
      <P d="M20 15L9 11L17 8L20 2L23 8L31 11Z" c="#4fae68" /><P d="M20 2L23 8L31 11L20 15Z" c="#2c7243" />
    </>
  ),
  rock: () => (<><P d="M5 26L9 13L19 7L30 11L35 23L28 34H13Z" c="#a5a29c" /><P d="M19 7L30 11L23 19L14 17Z" c="#d3cfc7" /><P d="M30 11L35 23L28 34L23 19Z" c="#7b7872" /><P d="M23 19L28 34H13L14 17Z" c="#918e87" /></>),
  paper: () => (<><P d="M6 21L10 10L20 5L31 9L35 21L30 32L19 36L9 31Z" c="#dfe4ea" /><P d="M20 5L31 9L25 17L16 14Z" c="#cbd2db" /><P d="M31 9L35 21L25 17Z" c="#b3bcc8" /><P d="M25 17L35 21L30 32L22 26Z" c="#98a3b1" /><P d="M16 14L25 17L22 26L12 23Z" c="#f6f8fa" /><P d="M12 23L22 26L19 36L9 31Z" c="#bcc5cf" /><P d="M22 26L30 32L19 36Z" c="#838f9f" /></>),
  slipper: () => (
    <g transform="rotate(20 20 20)">
      <P d="M15 2H24L29 9L28 20L28 32L23 38H16L11 32V20L10 9Z" c="#ff7a45" /><P d="M20 2H24L29 9L28 20V32L23 38H20Z" c="#d64a17" />
      <P d="M16 6H20V35H17L14 31V20L13 10Z" c="#ffa277" /><P d="M16 27H20V34H17L15 31ZM16 7H20V12H14Z" c="#ff8d5c" />
      <P d="M20 8L15 14L9 23L13 25L20 16Z" c="#5b86ff" /><P d="M20 8L25 14L30 23L26 25L20 16Z" c="#2348c4" /><P d="M20 7L23 10L20 13L17 10Z" c="#16308c" />
    </g>
  ),
  balloon: () => (
    <>
      <P d="M20 2L29 6L33 15L29 25L20 32L11 25L7 15L11 6Z" c="#6cc6ff" /><P d="M20 2L29 6L33 15L29 25L20 32Z" c="#3596e0" /><P d="M20 2L29 6L24 14L20 12Z" c="#58b2f3" />
      <P d="M11 6L17 5L14 12L9 17L7 15Z" c="#d3f0ff" /><P d="M7 15L11 25L20 32L16 20Z" c="#8fd6ff" /><P d="M20 30L25 37L20 36L15 37Z" c="#1f6fb8" /><P d="M35 25L38 31L35 35L32 31Z" c="#6cc6ff" /><P d="M35 25L38 31L35 35Z" c="#3596e0" />
    </>
  ),
  pie: () => (
    <>
      <P d="M3 23H37L31 35H9Z" c="#dfe5eb" /><P d="M20 23H37L31 35H20Z" c="#a9b4c0" /><P d="M11 23H14L16 35H13ZM18 23H21V35H19Z" c="#f6f9fb" /><P d="M27 23H30L27 35H24Z" c="#8f9ba9" />
      <P d="M3 23L8 16H32L37 23L34 26H6Z" c="#ffd978" /><P d="M20 16H32L37 23L34 26H20Z" c="#eeb544" />
      <P d="M6 20L12 11L18 20ZM14 19L20 8L26 19ZM22 20L28 11L34 20Z" c="#fffaf0" /><P d="M12 11L18 20H12ZM20 8L26 19H20ZM28 11L34 20H28Z" c="#ecdcc0" />
      <P d="M18 2H22L25 5V8L22 11H18L15 8V5Z" c="#ef4d4d" /><P d="M20 2H22L25 5V8L22 11H20Z" c="#b32632" />
    </>
  ),
  fanice: () => (
    <g transform="rotate(-8 20 20)">
      {/* a sachet with its corner bitten off and the ice cream coming out */}
      <P d="M17 8L21 2L26 4L31 3L33 9L31 13H17Z" c="#ffc2d8" /><P d="M26 4L31 3L33 9L31 13H25Z" c="#f294b6" />
      <P d="M8 8H18L22 12L27 9L31 12L32 34H8Z" c="#e6ebf0" /><P d="M20 10L22 12L27 9L31 12L32 34H20Z" c="#bcc6d1" />
      <P d="M8 17H31.200L31.600 27H8Z" c="#f0483e" /><P d="M20 17H31.200L31.600 27H20Z" c="#b92c2f" /><P d="M20 18L24 22L20 26L16 22Z" c="#fffaf0" />
      <P d="M8 34L10 37L12 34L14 37L16 34L18 37L20 34Z" c="#e6ebf0" /><P d="M20 34L22 37L24 34L26 37L28 34L30 37L32 34Z" c="#bcc6d1" />
      <P d="M3 12L5 9L4 6L1 9ZM36 20L39 18L38 23L35 24Z" c="#8fd8ff" />
    </g>
  ),
  kenkey: () => (
    <>
      <P d="M20 11L12 2L19 5L20 1L22 5L29 2Z" c="#c9a45a" /><P d="M20 11L20 1L22 5L29 2Z" c="#a07c38" />
      <P d="M14 10H26L35 19V28L27 37H13L5 28V19Z" c="#f0dba5" /><P d="M20 10H26L35 19V28L27 37H20Z" c="#c9a862" />
      <P d="M14 10L11 20L13 37L5 28V19Z" c="#fbedc6" /><P d="M20 10L17 22L20 37H15L13 22L16 10Z" c="#dcc081" /><P d="M23 10L28 21L25 37H22L24 22L20 10Z" c="#e2c78c" /><P d="M26 10L35 19V28L30 33L32 22Z" c="#ae8c47" />
      <P d="M13 9H27L25 13H15Z" c="#8a6a2c" />
    </>
  ),
  egg: () => (
    <g transform="rotate(14 20 20)">
      <P d="M20 2L27 9L32 20L30 30L24 37H16L10 30L8 20L13 9Z" c="#f2c594" /><P d="M20 2L27 9L32 20L30 30L24 37H20L23 20Z" c="#cc9158" /><P d="M13 9L17 8L13 20L8 20Z" c="#ffe3c0" />
      <P d="M16 24L18 26L16 28L14 26ZM19 14L20.500 15.500L19 17L17.500 15.500ZM13 30L14.500 31.500L13 33L11.500 31.500Z" c="#b57a42" />
    </g>
  ),
  tilapia: () => (
    <g transform="rotate(-14 20 20)">
      <P d="M29 20L39 9L36 20L39 31Z" c="#4f7d92" /><P d="M29 20L36 20L39 31Z" c="#38606f" /><P d="M12 12L19 4L27 13Z" c="#4f7d92" /><P d="M16 28L20 34L24 27Z" c="#38606f" />
      <P d="M1 21L10 12L22 10L32 20L22 30L10 29Z" c="#9fc6d4" /><P d="M1 21L32 20L22 30L10 29Z" c="#6c9bad" /><P d="M1 21L10 12L13 20L10 29Z" c="#c4e0e8" /><P d="M1 21L13 20L10 29Z" c="#8fb8c6" />
      <P d="M17 14L20 17L17 20L15 17ZM23 14L26 17L23 20L20 17Z" c="#c4e0e8" /><P d="M17 21L20 24L17 27L15 24ZM23 21L26 24L23 26L20 24Z" c="#4f7d92" />
      <circle cx="8.500" cy="18" r="2.400" fill="#fffaf0" /><circle cx="8.500" cy="18" r="1.200" fill="#1c1512" /><P d="M1 21L6 23L4 24.500Z" c="#c94a4a" />
    </g>
  ),
  ball: () => (
    <>
      <P d="M13 3H27L37 13V27L27 37H13L3 27V13Z" c="#eceff2" /><P d="M20 3H27L37 13V27L27 37H20Z" c="#bcc4ce" />
      <P d="M20 12L28 18L25 27H15L12 18Z" c="#322b3c" /><P d="M20 12L28 18L25 27H20Z" c="#1c1624" />
      <P d="M13 3H20L18 7L12 8ZM3 13L6 14L7 21L3 25ZM10 34L13 31L18 34L17 37H13Z" c="#322b3c" /><P d="M27 3H20L22 7L28 8ZM37 13L34 14L33 21L37 25ZM30 34L27 31L22 34L23 37H27Z" c="#1c1624" />
      <P d="M19.500 7H20.500V13H19.500ZM12 17.500L6.500 14.500L6 15.500L12 18.500ZM15.500 26L12.500 31L13.500 31.500L16.500 27Z" c="#aab3be" /><P d="M28 17.500L33.500 14.500L34 15.500L28 18.500ZM24.500 26L27.500 31L26.500 31.500L23.500 27Z" c="#8a95a3" />
    </>
  ),
  fufu: () => (
    <>
      {/* two soft mounds in light soup, in a clay asanka */}
      <P d="M2 20H38L33 32L26 37H14L7 32Z" c="#5a4a48" /><P d="M20 20H38L33 32L26 37H20Z" c="#362b2c" /><P d="M2 20L9 15H31L38 20L31 25H9Z" c="#7a6562" />
      <P d="M5 20L11 16.500H29L35 20L29 23.500H11Z" c="#f0743a" /><P d="M20 16.500H29L35 20L29 23.500H20Z" c="#cf5220" />
      <P d="M16 20V13L19 8L24 6L29 8L32 13V20L28 22H20Z" c="#f3e3b8" /><P d="M24 6L29 8L32 13V20L28 22H24Z" c="#d6bd85" /><P d="M6 20V14L9 10L13 8L18 10L21 14V20L17 23H10Z" c="#fff3cf" /><P d="M13.500 8L18 10L21 14V20L17 23H13.500Z" c="#e8d3a0" /><P d="M9 10L13.500 8V14L8 15Z" c="#fffdf4" />
      <P d="M29 17L34 16L36 20L31 23L28 21Z" c="#a5603a" /><P d="M34 16L36 20L31 23L32 19Z" c="#743c22" /><P d="M21 21L24 19.500L26 21.500L23 23.500Z" c="#58a85e" />
    </>
  ),
  axe: () => (
    <g transform="rotate(38 20 20)">
      <P d="M17 1H20V40H17Z" c="#a56b3f" /><P d="M20 1H23V40H20Z" c="#6d4222" /><P d="M17 27H23V29H17ZM17 32H23V34H17Z" c="#c63f30" />
      <P d="M16 6H24V17H16Z" c="#5c6a7a" /><P d="M16 8L9 6V17L16 15Z" c="#8fa3b5" />
      <P d="M24 8L33 1L38 8L39 14L36 21L31 26L29 18L24 15Z" c="#dbe7f0" /><P d="M24 12L39 13L36 21L31 26L29 18L24 15Z" c="#9db4c6" /><P d="M33 1L38 8L39 14L36 21L31 26L35 14Z" c="#7fe0ff" />
    </g>
  ),
  stone: (id) => {
    const [a, b, c] = STONES[id % STONES.length]
    return <><circle className="throw__glow" cx="20" cy="20" r="16" fill={b} opacity=".3" /><P d="M13 7H27L34 16L20 35L6 16Z" c={b} /><P d="M13 7H20L15 16H6Z" c={a} /><P d="M20 7L25 16H15Z" c="#fff" /><P d="M27 7L34 16L20 35L25 16Z" c={c} /><P d="M15 16L20 35L6 16Z" c={a} /></>
  },
  web: () => (<><P d="M13 4H27L36 13V27L27 36H13L4 27V13Z" c="#fffaf0" /><P d="M20 4H27L36 13V27L27 36H20Z" c="#d9d3ca" /><path d={webPath(16, 6, 3)} transform="translate(20 20)" stroke="#8f8a94" strokeWidth="1.3" fill="none" /></>),
  cube: () => (<><circle className="throw__glow" cx="20" cy="20" r="17" fill="#ff5fc8" opacity=".3" /><P d="M20 4L34 12L20 20L6 12Z" c="#ffd0ef" /><P d="M6 12L20 20V36L6 28Z" c="#ff78cf" /><P d="M34 12L20 20V36L34 28Z" c="#c9278f" /><P d="M9 17L14 20V27L9 24Z" c="#fff" /></>),
  rubble: () => (<><path d="M28 10L36 2M9 30L3 36" stroke="#a3603a" strokeWidth="2.500" /><P d="M5 24L9 10L21 5L32 11L35 24L26 34L12 35Z" c="#b4aa9b" /><P d="M9 10L21 5L18 16Z" c="#ddd4c5" /><P d="M21 5L32 11L18 16Z" c="#c9bfaf" /><P d="M32 11L35 24L26 34L18 16Z" c="#7d7467" /><P d="M18 16L26 34L12 35Z" c="#978d7f" /></>),
  flash: () => (<><P d="M15 5H25V12H15Z" c="#777d86" /><P d="M20 5H25V12H20Z" c="#50565e" /><P d="M24 6L32 9L33 21L30 22L29 12L24 10Z" c="#c9ced4" /><circle cx="11" cy="8" r="3.500" fill="none" stroke="#e8b23a" strokeWidth="2" /><P d="M12 12H28L30 15V33L27 36H13L10 33V15Z" c="#aab1b9" /><P d="M20 12H28L30 15V33L27 36H20Z" c="#717983" /><P d="M10 19H20V28H10Z" c="#ffd257" /><P d="M20 19H30V28H20Z" c="#d99a1f" /></>),
  gum: () => (<><P d="M12 6H27L35 14V23L31 27L30 33H27L26 28L22 29L20 37H17L16 29L9 26L5 20V13Z" c="#eda63a" /><P d="M20 6H27L35 14V23L31 27L30 33H27L26 28L22 29L20 37Z" c="#c07a1c" /><P d="M9 14L14 9L19 10L12 18Z" c="#ffe3a8" /></>),
  coins: () => <>{coin(13, 25, 10)}{coin(28, 13, 9)}{coin(29, 30, 7)}</>,
  batarang: () => (<><P d="M20 12L23 9V14L38 8L33 17L34 27L26 23L20 32L14 23L6 27L7 17L2 8L17 14V9Z" c="#5a6076" /><P d="M20 12L23 9V14L38 8L33 17L34 27L26 23L20 32Z" c="#32364a" /></>),
  stool: () => (<><P d="M3 7L10 11H30L37 7L35 15L29 18H11L5 15Z" c="#dd9c5e" /><P d="M20 11H30L37 7L35 15L29 18H20Z" c="#ab6a33" /><P d="M9 18H14L16 24L13 31H8L11 24ZM17 18H20V31H17Z" c="#c98548" /><P d="M31 18H26L24 24L27 31H32L29 24ZM20 18H23V31H20Z" c="#8d5426" /><P d="M5 31H20V36H5Z" c="#dd9c5e" /><P d="M20 31H35V36H20Z" c="#ab6a33" /></>),
  book: () => (<><P d="M9 7H34V36H9Z" c="#fffaf0" /><P d="M31 7H34V36H31Z" c="#d8ccb8" /><P d="M5 4H30V33H5Z" c="#2fa45f" /><P d="M18 4H30V33H18Z" c="#1f7f47" /><P d="M5 4H9V33H5Z" c="#176338" /><P d="M12 11H27V22H12Z" c="#ffd257" /><text x="19.500" y="19.500" textAnchor="middle" fontSize="7.500" fontWeight="800" fontFamily="system-ui, sans-serif" fill="#1c1512">SHS</text></>),
  goldball: () => (
    <>
      {/* a golden ball on its little stand, like the ones on his shelf */}
      <P d="M12 33H28L31 38H9Z" c="#6d4222" /><P d="M20 33H28L31 38H20Z" c="#4a2b14" /><P d="M15 29H25L27 33H13Z" c="#d99a1f" />
      <P d="M14 2H26L35 11V22L26 31H14L5 22V11Z" c="#ffd257" /><P d="M20 2H26L35 11V22L26 31H20Z" c="#d99a1f" /><P d="M14 2H20L12 12L5 15V11Z" c="#fff0b0" />
      <P d="M20 10L26 14.500L24 21.500H16L14 14.500Z" c="#b87a10" /><P d="M20 10L26 14.500L24 21.500H20Z" c="#8f5c08" />
      <path d="M20 10V2.500M26 14.500L34.500 12M24 21.500L28 29M16 21.500L12 29M14 14.500L5.500 12" stroke="#b87a10" strokeWidth="1.300" />
    </>
  ),
  spanner: () => (
    <g transform="rotate(40 20 20)">
      <P d="M16 12H24V31H16Z" c="#7ec8ea" /><P d="M20 12H24V31H20Z" c="#2f83b5" /><P d="M18.500 15H21.500V28H18.500Z" c="#22638d" />
      <P d="M9 1L16 0V6L20 9L24 6V0L31 1L33 8L28 15H12L7 8Z" c="#b9e4f6" /><P d="M24 0L31 1L33 8L28 15H20V9L24 6Z" c="#47a5d6" />
      <P d="M15 28H25L29 34L25 40H15L11 34Z" c="#b9e4f6" /><P d="M20 28H25L29 34L25 40H20Z" c="#47a5d6" /><P d="M18 31H22L24 34L22 37H18L16 34Z" c="#123a57" />
    </g>
  ),
  eyeball: () => (
    <>
      <P d="M13 3H27L37 13V27L27 37H13L3 27V13Z" c="#fffdf8" /><P d="M27 3L37 13V27L27 37H20L31 20L20 3Z" c="#fbd0dd" /><P d="M3 27L13 37H27L30 32L14 31Z" c="#f4a7bf" />
      <P d="M13 10H24L31 17V25L24 31H13L7 25V17Z" c="#c95c81" /><P d="M13 10H24L31 17L19 20L7 25V17Z" c="#e67f9f" /><P d="M16 15H22L26 19V23L22 27H16L12 23V19Z" c="#4a1730" /><P d="M21 14H25L27 17L24 20L20 18Z" c="#fff" />
    </>
  ),
  dice: () => (<><g transform="translate(-1 11) scale(.72) rotate(-12 20 20)">{smallDie(3)}</g><g transform="translate(14 -1) scale(.66) rotate(14 20 20)">{smallDie(1)}</g></>),
} satisfies Record<string, (id: number) => ReactNode>

/** what's left on the face for a moment */
export const SPLAT_ART: Record<keyof typeof THROW_ART, () => ReactNode> = {
  tomato: () => (<><P d="M20 3L24 11L33 6L30 15L39 19L30 23L34 33L25 28L20 38L16 29L6 34L10 24L1 20L10 15L6 7L15 11Z" c="#f0604a" /><P d="M20 3L24 11L33 6L30 15L39 19L30 23L34 33L25 28L20 38Z" c="#c63f30" /><P d="M14 16L17 18L14 21L12 18ZM25 19L28 21L25 24L23 21ZM19 26L21 28L19 30L17 28Z" c="#ffe3a8" /></>),
  rock: () => star(20, 21, 20),
  paper: () => (<><P d="M3 10L11 6L13 13L6 16Z" c="#fffaf0" /><P d="M27 3L36 7L31 13L25 10Z" c="#e4d9c4" /><P d="M30 27L38 30L35 37L28 34Z" c="#cfc4ae" /><P d="M4 29L11 28L12 35L5 36Z" c="#fffaf0" /></>),
  slipper: () => (<>{whack()}<g opacity=".78" transform="translate(4 3) scale(.8) rotate(12 20 20)"><P d="M15 2H24L29 9L28 20V32L23 38H16L11 32V20L10 9Z" c="#ff7a45" /><P d="M20 2H24L29 9L28 20V32L23 38H20Z" c="#d64a17" /><P d="M20 8L30 23L26 25L20 16L13 25L9 23Z" c="#ffd0b8" /></g></>),
  balloon: () => (<><P d="M20 2L24 11L34 5L31 14L39 17L30 21L35 31L25 26L20 34L15 26L5 31L10 21L1 17L9 14L6 5L16 11Z" c="#6cc6ff" /><P d="M20 2L24 11L34 5L31 14L39 17L30 21L35 31L25 26L20 34Z" c="#3596e0" /><P d="M13 13L20 11L16 19Z" c="#d3f0ff" />{drips('#58b2f3')}</>),
  pie: () => (<><P d="M12 4H28L36 11V20L38 26L33 34L26 32L20 37L14 33L6 34L2 26L4 19V11Z" c="#fff8e2" /><P d="M20 4H28L36 11V20L38 26L33 34L26 32L20 37Z" c="#ecd9ae" /><P d="M9 17L15 9L18 17ZM18 14L24 7L28 15ZM11 28L17 21L21 29ZM23 27L28 19L33 27Z" c="#ffd978" /><P d="M18 16H22L25 19V22L22 25H18L15 22V19Z" c="#ef4d4d" /><P d="M20 16H22L25 19V22L22 25H20Z" c="#b32632" /></>),
  fanice: () => (<><P d="M12 5H28L35 12V20L31 26L30 33H26L25 26H20L18 37H14L13 27L6 23L4 14Z" c="#ffd3e3" /><P d="M20 5H28L35 12V20L31 26L30 33H26L25 26H20Z" c="#f294b6" /><P d="M3 3L7 6L5 9L1 6ZM37 3L39 7L35 9L33 6ZM3 31L7 33L4 37L1 35ZM37 30L39 34L35 37L33 34Z" c="#8fd8ff" /></>),
  kenkey: () => (<>{whack('#a07c38')}<P d="M8 4L14 3L13 9L8 10ZM17 31L22 30L24 36L18 38Z" c="#fbedc6" /><P d="M27 3L34 6L31 11L26 8ZM29 30L35 32L33 37L28 35Z" c="#dcc081" /></>),
  egg: () => (<><P d="M13 5L22 3L31 7L36 14L34 22L36 29L31 34L29 29L23 30L20 38L16 31L8 31L4 24L7 17L5 10Z" c="#fffdf6" /><P d="M22 3L31 7L36 14L34 22L36 29L31 34L29 29L23 30L20 38Z" c="#ebe2d0" /><P d="M16 10H24L29 15V21L24 26H16L11 21V15Z" c="#ffc531" /><P d="M20 10H24L29 15V21L24 26H20Z" c="#ef9a12" /><P d="M14 14L18 12L16 17Z" c="#fff0b0" /><P d="M2 3L9 2L7 6L4 8ZM32 1L38 4L35 7ZM1 33L6 35L3 38Z" c="#cc9158" /></>),
  tilapia: () => (<>{whack('#38606f')}<P d="M14 10L18 14L14 18L11 14ZM24 8L28 12L24 16L21 12ZM19 19L23 23L19 27L16 23ZM29 20L32 23L29 27L26 23Z" c="#9fc6d4" /><P d="M14 10L18 14L14 18ZM24 8L28 12L24 16ZM19 19L23 23L19 27ZM29 20L32 23L29 27Z" c="#6c9bad" />{drips('#8fd8ff')}</>),
  ball: () => (<>{whack()}<g className="throw__stars">{star(8, 7, 5)}{star(32, 7, 5)}{star(20, 3, 4)}</g></>),
  fufu: () => (<><P d="M10 6L20 3L31 6L37 14L34 24L35 34H31L29 27L24 29L22 38H18L16 29L10 28L8 35H5L6 24L2 15Z" c="#f0743a" /><P d="M20 3L31 6L37 14L34 24L35 34H31L29 27L24 29L22 38H20Z" c="#cf5220" /><P d="M12 9L21 6L29 11L30 20L23 26L13 23L9 16Z" c="#fff6dc" /><P d="M21 6L29 11L30 20L23 26L20 15Z" c="#e3d0a2" /><P d="M6 9L9 7L10 10L7 12Z" c="#58a85e" /></>),
  axe: () => (<><P d="M6 5L36 33L33 36Z" c="#c63f30" /><P d="M20 3L23 11L18 10ZM35 14L28 18V14ZM5 23L12 20L13 24ZM17 36L19 28L22 30Z" c="#1c1512" /></>),
  stone: () => <g className="throw__dust">{[[10, 12], [28, 8], [34, 22], [6, 26], [22, 30], [16, 20], [30, 32], [12, 4]].map(([x, y], i) => <rect key={i} x={x} y={y} width="4" height="4" fill={i % 2 ? '#8a7f6e' : '#b9ad98'} style={{ '--i': i } as CSSProperties} />)}</g>,
  web: () => <g transform="translate(20 20) scale(.38)" fill="none" strokeLinejoin="round"><path d={webPath(50, 12, 5)} stroke="#8f8a94" strokeWidth="4.500" /><path d={webPath(50, 12, 5)} stroke="#fff" strokeWidth="2.200" /></g>,
  cube: () => (<><P d="M22 1L16 11H21L17 19L27 9H22ZM39 20L29 17V22L21 21L31 28V23ZM18 39L24 29H19L23 21L13 31H18ZM1 20L11 23V18L19 19L9 12V17Z" c="#ff78cf" /><P d="M20 14L26 20L20 26L14 20Z" c="#ffd0ef" /></>),
  rubble: () => (<><P d="M20 20L10 9L14 8ZM20 20L29 6L31 9ZM20 20L35 23L36 27ZM20 20L17 35L14 34ZM20 20L5 22L6 18Z" c="#4a4339" /><P d="M5 30L11 28L13 34L7 36Z" c="#ddd4c5" /><P d="M29 30L35 31L33 36L28 35Z" c="#978d7f" /></>),
  flash: () => (<>{star(20, 21, 21, '#ffe07a', '#ffd257')}{star(20, 21, 15, '#fff', '#fffdf4')}</>),
  gum: () => (<><P d="M8 13L12 6L21 5L31 7L35 14L34 23L30 26L29 35H26L25 27L21 29L20 38H17L16 28L10 27L9 33H6V24L4 19Z" c="#eda63a" /><P d="M21 5L31 7L35 14L34 23L30 26L29 35H26L25 27L21 29L20 38Z" c="#c07a1c" /><P d="M11 13L17 9L14 17Z" c="#ffe3a8" /></>),
  coins: () => <g className="throw__coins">{[[6, 10], [30, 6], [34, 26], [8, 30], [20, 34]].map(([x, y], i) => <g key={i} className="throw__coin" style={{ '--i': i } as CSSProperties}>{coin(x, y, 4.500)}</g>)}</g>,
  batarang: () => (<><g className="throw__stuck">{THROW_ART.batarang()}</g><P d="M3 7L9 10L7 12ZM37 7L31 10L33 12ZM5 33L11 29L12 32Z" c="#1c1512" /></>),
  stool: () => (<><g transform="translate(10 -9) scale(.5)"><g className="throw__perch">{THROW_ART.stool()}</g></g><g className="throw__stars">{star(7, 16, 5)}{star(33, 14, 5)}</g></>),
  book: () => (<>{whack()}<g transform="translate(5 3) scale(.8)"><g className="throw__smack">{THROW_ART.book()}</g></g></>),
  goldball: () => (<>{whack('#b87a10')}<g className="throw__stars">{star(8, 8, 6)}{star(32, 8, 6)}{star(20, 3, 5)}</g>{coin(6, 32, 3)}{coin(34, 31, 3.500)}</>),
  spanner: () => (<>{whack('#22638d')}{[[7, 8, 4.500], [33, 7, 5], [35, 31, 4], [6, 32, 5]].map(([x, y, r], i) => <g key={i} className="throw__nut" style={{ '--i': i } as CSSProperties}>{nut(x, y, r)}</g>)}<path className="throw__zap" d="M15 1L20 7L16 9L23 16" stroke="#ffd54a" strokeWidth="2.600" fill="none" strokeLinejoin="round" /></>),
  eyeball: () => (
    // it sticks where it lands, and has a look round
    <g className="throw__eye">
      <P d="M13 5H27L36 14V26L27 35H13L4 26V14Z" c="#fffdf8" /><P d="M27 5L36 14V26L27 35H20L31 20L20 5Z" c="#fbd0dd" /><P d="M4 26L13 35H27L30 31L14 30Z" c="#f4a7bf" />
      <g className="throw__pupil"><P d="M16 12H24L29 17V24L24 29H16L11 24V17Z" c="#c95c81" /><P d="M18 16H23L26 19V23L23 26H18L15 23V19Z" c="#4a1730" /><P d="M22 14H25L27 17L24 19L21 17Z" c="#fff" /></g>
      {drips('#f4a7bf')}
    </g>
  ),
  dice: () => (<>{whack('#8d2620')}<g className="throw__bounce" style={{ '--i': 0 } as CSSProperties}><g transform="translate(-3 17) scale(.55)">{smallDie(1)}</g></g><g className="throw__bounce" style={{ '--i': 1 } as CSSProperties}><g transform="translate(21 15) scale(.55)">{smallDie(1)}</g></g></>),
}
