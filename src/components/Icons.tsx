// Inline stroke icons (no icon-font dependency).
const base = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
  'aria-hidden': true,
}

export const ArrowLeft = () => (
  <svg {...base}><path d="M20 12H5M11 5l-7 7 7 7" /></svg>
)
export const Close = () => (
  <svg {...base}><path d="M5 5l14 14M19 5L5 19" /></svg>
)
export const Copy = () => (
  <svg {...base}><path d="M9 9h11v11H9z" /><path d="M5 15H4V4h11v1" /></svg>
)
export const Exit = () => (
  <svg {...base}><path d="M14 4H5v16h9" /><path d="M10 12h11M17 8l4 4-4 4" /></svg>
)

/* The top bar's, folded out of paper in their own colours: light from the left, like the crew. */
const paper = { viewBox: '0 0 48 48', className: 'paper-icon', 'aria-hidden': true }

export const Binoculars = () => (
  <svg {...paper}><path d="M10 7h9v7h-9zM29 7h9v7h-9z" fill="#1c1512" /><path d="M9 12h11l3 20H3zM28 12h11l6 20H25z" fill="#4a63d8" /><path d="M15 12h5l3 20h-8zM34 12h5l6 20H34z" fill="#3448ad" /><path d="M19 16h10v11H19z" fill="#2a3a8f" /><circle cx="13" cy="32" r="11" fill="#1c1512" /><circle cx="35" cy="32" r="11" fill="#1c1512" /><circle cx="13" cy="32" r="7.600" fill="#a9defb" /><circle cx="35" cy="32" r="7.600" fill="#a9defb" /><path d="M13 24.400a7.600 7.600 0 0 1 0 15.200zM35 24.400a7.600 7.600 0 0 1 0 15.200z" fill="#6fbdec" /><circle cx="10.500" cy="29.500" r="2.200" fill="#fff" /><circle cx="32.500" cy="29.500" r="2.200" fill="#fff" /></svg>
)
export const Smile = () => (
  <svg {...paper}><path d="M24 3l13 4.500 7.500 11.500-1 13.500L34 42l-13 3L8 38.500 3 26l3-13.500z" fill="#ffc531" /><path d="M24 3l13 4.500 7.500 11.500-1 13.500L34 42l-13 3 9-20z" fill="#f2a71b" /><rect x="13.500" y="15" width="5" height="9" rx="2.500" fill="#1c1512" /><rect x="28.500" y="15" width="5" height="9" rx="2.500" fill="#1c1512" /><path d="M12 28h24c-1 7-6 11-12 11s-11-4-12-11z" fill="#1c1512" /><path d="M18 36.500c1.500-2.500 3.500-3.500 6-3.500s4.500 1 6 3.500c-1.800 1.600-3.800 2.500-6 2.500s-4.200-.9-6-2.500z" fill="#e2432c" /></svg>
)
export const Menu = () => (
  <svg {...paper}><g fill="currentColor"><rect x="6" y="9" width="36" height="7.500" rx="3.700" /><rect x="6" y="20.300" width="36" height="7.500" rx="3.700" /><rect x="6" y="31.600" width="24" height="7.500" rx="3.700" /></g></svg>
)
export const SoundOn = () => (
  <svg {...paper}><path d="M14 16L27 6v18H4v-8z" fill="#35a869" /><path d="M4 24h23v18L14 32H4z" fill="#1c7a48" /><path d="M33 17c4 4 4 10 0 14M38.500 11c7 7 7 19 0 26" fill="none" stroke="#1c1512" strokeWidth="4" strokeLinecap="round" /></svg>
)
export const SoundOff = () => (
  <svg {...paper}><path d="M14 16L27 6v18H4v-8z" fill="#b9b2a6" /><path d="M4 24h23v18L14 32H4z" fill="#8b8478" /><path d="M33 19l11 11M44 19L33 30" fill="none" stroke="#e2432c" strokeWidth="4.500" strokeLinecap="round" /></svg>
)
export const Rules = () => (
  <svg {...paper}><path d="M8 4h23l9 9v31H8z" fill="#8f9fff" /><path d="M31 4l9 9h-9z" fill="#dfe4ff" /><path d="M40 13v31H24z" fill="#6f80ea" /><path d="M18 20c0-8 12-8 12 0 0 5-6 5-6 10" fill="none" stroke="#1c1512" strokeWidth="4.500" strokeLinecap="round" /><circle cx="24" cy="37" r="2.800" fill="#1c1512" /></svg>
)
export const FullScreen = () => (
  <svg {...paper}><path d="M5 5h14v7h-7v7H5zM43 5v14h-7v-7h-7V5z" fill="#ff9466" /><path d="M5 43V29h7v7h7v7zM43 43H29v-7h7v-7h7z" fill="#d9632f" /></svg>
)
export const Door = () => (
  <svg {...paper}><path d="M8 5h24v38H8z" fill="#7a1f14" /><path d="M12 9h16v34H12z" fill="#ffd976" /><path d="M8 5l15 6v36L8 43z" fill="#e2432c" /><path d="M8 5l6 2.400v37.200L8 43z" fill="#c22b1e" /><circle cx="19.500" cy="28" r="1.900" fill="#ffd976" /><path d="M29 21h7v-6l10 9.500L36 34v-6h-7z" fill="#1c1512" /></svg>
)
