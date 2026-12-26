/*
 * The 18 card faces, folded from paper like the characters: flat facets in two or three tones, no outlines, each on
 * its own colour, in a 100×100 box. A 4×4 board uses the first eight. They're kept as text, because the 3D table
 * paints them onto its cards and the flat board shows them as they are.
 */

export interface Face {
  name: string
  bg: string
  art: string
}

const P = (points: string, fill: string) => `<polygon points="${points}" fill="${fill}"/>`
const spot = (cx: number, cy: number, r: number, n: number, turn = 0) =>
  Array.from({ length: n }, (_, k) => {
    const a = ((k / n) * 360 + turn - 90) * (Math.PI / 180)
    return [+(cx + Math.cos(a) * r).toFixed(1), +(cy + Math.sin(a) * r).toFixed(1)] as const
  })
/** a round thing cut from paper: n straight sides */
const N = (cx: number, cy: number, r: number, n: number, fill: string, turn = 0) => P(spot(cx, cy, r, n, turn).join(' '), fill)
/** a star folded along every point: each half of a point in its own tone */
const burst = (cx: number, cy: number, out: number, inn: number, n: number, light: string, dark: string) => {
  const o = spot(cx, cy, out, n)
  const i = spot(cx, cy, inn, n, 180 / n)
  return o.map((p, k) => P(`${cx},${cy} ${i[(k + n - 1) % n]} ${p}`, light) + P(`${cx},${cy} ${p} ${i[k]}`, dark)).join('')
}
const turned = (deg: number, art: string) => `<g transform="rotate(${deg} 50 50)">${art}</g>`

const wheel = (x: number) => N(x, 71, 10, 10, '#2a211d') + N(x, 71, 4.5, 8, '#d8cfc0')
const kente = () => {
  let out = ''
  for (let r = 0; r < 4; r++)
    for (let c = 0; c < 4; c++) {
      const x = 16 + c * 17
      const y = 16 + r * 17
      const box = (dx: number, dy: number, w: number, h: number, fill: string) => P(`${x + dx},${y + dy} ${x + dx + w},${y + dy} ${x + dx + w},${y + dy + h} ${x + dx},${y + dy + h}`, fill)
      out += (r + c) % 2
        ? box(0, 0, 17, 17, '#1f8a55') + box(3, 0, 3.4, 17, '#ffd23f') + box(10.6, 0, 3.4, 17, '#ffd23f')
        : box(0, 0, 17, 17, '#ffb91f') + box(0, 3, 17, 3.4, '#d8352a') + box(0, 10.6, 17, 3.4, '#2a211d')
    }
  return out + P('16,16 84,16 84,20 16,20', '#d8352a') + P('16,80 84,80 84,84 16,84', '#d8352a')
}
const football = () => {
  const mid = spot(50, 50, 13, 5)
  const rim = spot(50, 50, 35, 5)
  const line = mid.map((p, k) => `<path d="M${p[0]} ${p[1]}L${spot(50, 50, 24, 5)[k].join(' ')}" stroke="#b9ae9c" stroke-width="2.4"/>`).join('')
  const patches = rim.map((_, k) => {
    const a = k * 72
    return P([spot(50, 50, 23.5, 1, a)[0], spot(50, 50, 28, 1, a + 19)[0], spot(50, 50, 35, 1, a + 15)[0], spot(50, 50, 36, 1, a)[0], spot(50, 50, 35, 1, a - 15)[0], spot(50, 50, 28, 1, a - 19)[0]].join(' '), '#2b2430')
  })
  return N(50, 50, 36, 20, '#fffaf0') + P(['50,50', ...spot(50, 50, 36, 20).slice(5, 13)].join(' '), '#e6ddcd') + line + patches.join('') + P(mid.join(' '), '#2b2430')
}
const moon = () => {
  const arc = (cx: number, r: number, from: number, to: number) => Array.from({ length: 7 }, (_, k) => spot(cx, 50, r, 1, from + ((to - from) * k) / 6)[0])
  const out = arc(48, 36, 20, 340 - 180)
  const far = arc(48, 36, 160, 340)
  const cut = spot(63, 44, 27, 24).filter(([x, y]) => (x - 48) ** 2 + (y - 50) ** 2 < 36 ** 2)
  return `<mask id="m"><rect width="100" height="100" fill="#000"/>${N(48, 50, 36, 18, '#fff')}${P(cut.length ? spot(64, 41, 28, 18).join(' ') : '', '#000')}</mask><g mask="url(#m)">${P(['48,50', ...far, '48,0'].join(' '), '#fff0b8')}${P(['48,50', ...out].join(' '), '#f0c65a')}${P('48,50 30,95 10,70', '#ffe08a')}</g>${burst(74, 34, 9, 3.6, 4, '#fff7d6', '#ffe08a')}${burst(62, 56, 5.5, 2.2, 4, '#fff7d6', '#ffe08a')}`
}

export const FACES: Face[] = [
  {
    name: 'Trotro',
    bg: '#a9dcf2',
    art:
      P('20,25 42,25 42,35 20,35', '#c9552e') + P('31,25 42,25 42,35 31,35', '#a8431f') + P('45,28 62,28 62,35 45,35', '#2f8a63') +
      P('14,34 72,34 90,53 90,71 8,71 8,40', '#ffd23f') + P('8,58 90,58 90,71 8,71', '#efa51c') + P('8,54 90,54 90,59 8,59', '#d8352a') +
      P('16,39 33,39 33,51 16,51', '#274a66') + P('16,39 28,39 16,51', '#6fa3c4') + P('37,39 53,39 53,51 37,51', '#274a66') + P('37,39 48,39 37,51', '#6fa3c4') +
      P('57,39 70,39 81,51 57,51', '#274a66') + P('57,39 68,39 57,51', '#6fa3c4') + P('85,60 90,60 90,65 85,65', '#fffaf0') + wheel(27) + wheel(71),
  },
  { name: 'Kente', bg: '#f7d9c0', art: kente() },
  {
    name: 'Drum',
    bg: '#c9e6b0',
    art:
      P('24,24 76,24 61,60 66,88 34,88 39,60', '#c06a30') + P('50,24 76,24 61,60 66,88 50,88', '#954a20') +
      '<path d="M27 32l9 23 7-23 7 25 7-25 7 23 9-23" fill="none" stroke="#fbe9c8" stroke-width="2.8" stroke-linejoin="round"/>' +
      P('39,58 61,58 62,65 38,65', '#d8352a') + P('24,24 36,15 64,15 76,24 64,32 36,32', '#fff2d6') + P('50,15 64,15 76,24 64,32 50,32', '#eed5a8'),
  },
  {
    name: 'Ice cream',
    bg: '#bfe8df',
    art:
      P('32,50 68,50 50,94', '#e8ab5c') + P('50,50 68,50 50,94', '#c98338') + P('41,50 59,50 50,72', '#f5c682') +
      P('27,50 25,36 35,21 50,15 65,21 75,36 73,50 62,55 50,50 38,55', '#ff7f9c') + P('27,50 25,36 35,21 50,15 46,50 38,55', '#ffb0c2') + P('62,55 73,50 75,36 60,40', '#e75a7c') +
      N(51, 14, 7, 8, '#d8352a') + P('46,12 50,8 52,13', '#ff7a68'),
  },
  {
    name: 'Gem',
    bg: '#dccdf7',
    art:
      P('14,40 32,20 68,20 86,40 50,86', '#8a63ff') + P('14,40 38,40 50,86', '#7246f0') + P('62,40 86,40 50,86', '#5326c4') + P('32,20 38,40 14,40', '#b79dff') +
      P('32,20 68,20 62,40 38,40', '#d6c6ff') + P('68,20 86,40 62,40', '#9c7bff'),
  },
  {
    name: 'Cocoa',
    bg: '#fbe08a',
    art: turned(32,
      P('46,14 46,3 54,3 54,14', '#5d7a2c') + P('50,10 68,28 73,50 66,74 50,93 34,74 27,50 32,28', '#c4501a') + P('50,10 32,28 27,50 34,74 50,93 38,72 35,50 39,28', '#f08a2c') +
      P('50,10 39,28 35,50 38,72 50,93 48,50', '#dd6a20') + P('50,10 48,50 50,93 60,72 63,50 59,28', '#f59a3c')),
  },
  {
    name: 'Key',
    bg: '#ffc2b8',
    art: turned(-38,
      N(27, 50, 21, 8, '#ffc531', 22.5) + P('8,42 8,58 19,70 35,70 46,58 46,50 8,50', '#e39a12') + N(27, 50, 9.5, 8, '#ffc2b8', 22.5) +
      P('45,44 94,44 94,50 45,50', '#ffc531') + P('45,50 94,50 94,56 45,56', '#e39a12') + P('70,56 77,56 77,70 70,70', '#e39a12') + P('84,56 94,56 94,67 84,67', '#c98008')),
  },
  { name: 'Black star', bg: '#ffd23f', art: burst(50, 53, 42, 17.5, 5, '#544761', '#241d2b') },
  {
    name: 'Crown',
    bg: '#c4d4ff',
    art:
      P('12,32 32,52 50,18 68,52 88,32 80,82 20,82', '#ffc531') + P('50,18 68,52 88,32 80,82 50,82', '#eba51a') + P('32,52 50,18 50,68', '#ffdc7a') + P('20,72 80,72 80,82 20,82', '#c9790c') +
      N(50, 60, 6.5, 6, '#d8352a') + N(31, 64, 4.5, 6, '#1f8a55') + N(69, 64, 4.5, 6, '#1f8a55') + N(12, 30, 5, 6, '#fff0b8') + N(50, 15, 5.5, 6, '#fff0b8') + N(88, 30, 5, 6, '#ffdc7a'),
  },
  { name: 'Football', bg: '#8fd08a', art: football() },
  {
    name: 'Parasol',
    bg: '#fbe6ef',
    art:
      P('48,46 52,46 52,92 48,92', '#8a5a2c') + P('50,14 20,28 6,54 26,50', '#d8352a') + P('50,14 26,50 42,54', '#ffc531') + P('50,14 42,54 58,54', '#1f8a55') + P('50,14 58,54 74,50', '#ffc531') + P('50,14 74,50 94,54 80,28', '#b3241c') +
      P('6,54 26,50 17,62', '#ffc531') + P('26,50 42,54 34,64', '#d8352a') + P('42,54 58,54 50,66', '#ffc531') + P('58,54 74,50 66,64', '#b3241c') + P('74,50 94,54 83,62', '#eba51a') + N(50, 11, 5.5, 6, '#eba51a'),
  },
  {
    name: 'Fish',
    bg: '#ffe3b3',
    art:
      P('70,50 94,28 87,50 94,72', '#ff8a3c') + P('87,50 94,72 70,50', '#e2661c') + P('36,30 54,14 62,34', '#ff8a3c') + P('40,68 52,82 58,66', '#e2661c') +
      P('8,52 32,28 62,32 78,50 62,68 32,72', '#2fa7c4') + P('8,52 78,50 62,68 32,72', '#1a7c9b') + P('8,52 32,28 36,50 32,72', '#86d9ea') + P('46,30 62,32 54,50', '#5cc3da') + N(24, 46, 4.2, 8, '#1c1512'),
  },
  {
    name: 'Canoe',
    bg: '#8ed3e8',
    art:
      P('49,14 53,14 53,58 49,58', '#8a5a2c') + P('53,16 82,28 53,40', '#ffd23f') + P('53,28 82,28 53,40', '#eba51a') + P('4,46 22,58 78,58 96,44 82,78 20,78', '#d8352a') + P('50,58 78,58 96,44 82,78 50,78', '#ab2219') +
      P('13,63 88,62 85,69 17,69', '#fffaf0') + P('50,62.5 88,62 85,69 50,69', '#e6ddcd') + P('6,78 20,72 34,78 50,72 66,78 80,72 94,78 94,90 6,90', '#2b7fa8') + P('6,84 20,79 34,84 50,79 66,84 80,79 94,84 94,90 6,90', '#1d6388'),
  },
  { name: 'Moon', bg: '#6a56b8', art: moon() },
  {
    name: 'Palm',
    bg: '#ffb27a',
    art:
      P('45,40 53,40 62,90 48,90', '#a4622c') + P('50,40 53,40 62,90 56,90', '#7c4319') + P('49,38 24,24 6,42 28,36', '#2fa35c') + P('49,38 22,42 12,64 32,50', '#1f8a55') + P('49,38 38,14 16,12 34,24', '#52bd6f') +
      P('49,38 60,12 84,12 66,24', '#2fa35c') + P('49,38 76,24 94,42 72,36', '#1f8a55') + P('49,38 78,42 88,64 68,50', '#146a40') + N(45, 43, 5, 7, '#6b3a18') + N(55, 43, 5, 7, '#512a10') + P('22,90 50,84 80,90', '#ffe3b3'),
  },
  {
    name: 'Stool',
    bg: '#d5ecc8',
    art:
      P('24,48 36,48 31,62 36,76 24,76 17,62', '#954a20') + P('64,48 76,48 83,62 76,76 64,76 69,62', '#7a3916') + P('42,48 58,48 58,76 42,76', '#c06a30') + P('50,48 58,48 58,76 50,76', '#954a20') +
      P('6,20 26,36 74,36 94,20 90,42 74,52 26,52 10,42', '#d98242') + P('50,36 74,36 94,20 90,42 74,52 50,52', '#b55e28') + P('14,76 86,76 90,88 10,88', '#d98242') + P('50,76 86,76 90,88 50,88', '#b55e28') + N(50, 62, 4.5, 4, '#ffd23f'),
  },
  { name: 'Sun', bg: '#cfe9ff', art: burst(50, 50, 43, 25, 10, '#ff9d2e', '#f27a14') + N(50, 50, 23, 10, '#ffd23f') + P(['50,50', ...spot(50, 50, 23, 10).slice(2, 7)].join(' '), '#ffbe26') },
  {
    name: 'Pepper',
    bg: '#fff3c9',
    art:
      P('22,30 36,20 54,28 66,46 74,64 94,84 68,80 44,68 26,50', '#e2302a') + P('22,30 26,50 44,68 68,80 94,84 66,70 48,54 36,38', '#ad1c1c') + P('36,20 54,28 60,40 44,34', '#ff7a68') +
      P('18,32 24,20 38,16 42,24 34,34 24,38', '#2fa35c') + P('24,20 12,10 18,5 31,18', '#1f8a55'),
  },
]

/** A card's picture: card k shows face ⌊k/2⌋. The paper it's on has one soft fold across it. */
export const faceSvg = (face: Face, px: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 100 100"><rect width="100" height="100" fill="${face.bg}"/><polygon points="100,0 100,100 0,100" fill="#1c1512" opacity=".05"/><g transform="translate(8 8) scale(.84)">${face.art}</g></svg>`

export function FaceArt({ face }: { face: Face }) {
  return <svg viewBox="0 0 100 100" className="mem-face__art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: face.art }} />
}
