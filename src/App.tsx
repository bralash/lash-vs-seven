import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link, Navigate, RouterProvider, type RouteObject } from 'react-router-dom'
import './styles/all'
import { game } from './lib/lazyGame'
import { Note } from './lobby/parts'
import { SoundProvider } from './lib/sound'
import { Home } from './pages/Home'
import { Locker, Shop } from './pages/Dresser'
import { StakesPage } from './pages/Stakes'
import { RivalsPage } from './pages/Rivals'
import { MissionsPage } from './pages/Missions'
import { HillsPage } from './pages/Hills'

// Dev-only sandbox; the DEV guard lets the bundler drop it from production builds.
// the admin page loads on its own, so players never download it
const AdminPage = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminPage })))
const BoardLab = import.meta.env.DEV ? lazy(() => import('./dev/BoardLab')) : null
const TttLab = import.meta.env.DEV ? lazy(() => import('./dev/TttLab')) : null
const ShareLab = import.meta.env.DEV ? lazy(() => import('./dev/ShareLab')) : null
const LogoLab = import.meta.env.DEV ? lazy(() => import('./dev/LogoLab')) : null
const StatusPosters = import.meta.env.DEV ? lazy(() => import('./dev/StatusPosters')) : null
const Wallpapers = import.meta.env.DEV ? lazy(() => import('./dev/Wallpapers')) : null
const C4Lab = import.meta.env.DEV ? lazy(() => import('./dev/C4Lab')) : null
const DotsLab = import.meta.env.DEV ? lazy(() => import('./dev/DotsLab')) : null
const OthelloLab = import.meta.env.DEV ? lazy(() => import('./dev/OthelloLab')) : null
const CheckersLab = import.meta.env.DEV ? lazy(() => import('./dev/CheckersLab')) : null
const SeaLab = import.meta.env.DEV ? lazy(() => import('./dev/SeaLab')) : null
const ChessLab = import.meta.env.DEV ? lazy(() => import('./dev/ChessLab')) : null
const RingLab = import.meta.env.DEV ? lazy(() => import('./dev/RingLab')) : null
const SportLab = import.meta.env.DEV ? lazy(() => import('./dev/SportLab')) : null
const DotRushLab = import.meta.env.DEV ? lazy(() => import('./dev/DotRushLab')) : null
const MemoryLab = import.meta.env.DEV ? lazy(() => import('./dev/MemoryLab')) : null
const UnoLab = import.meta.env.DEV ? lazy(() => import('./dev/UnoLab')) : null
const LudoLab = import.meta.env.DEV ? lazy(() => import('./dev/LudoLab')) : null
const PoolLab = import.meta.env.DEV ? lazy(() => import('./dev/PoolLab')) : null
const PongLab = import.meta.env.DEV ? lazy(() => import('./dev/PongLab')) : null
const VsLab = import.meta.env.DEV ? lazy(() => import('./dev/VsLab')) : null
const PaperWardrobe = import.meta.env.DEV ? lazy(() => import('./dev/crew/Wardrobe')) : null
const CrewLab = import.meta.env.DEV ? lazy(() => import('./dev/crew/CrewLab')) : null
const CardsLab = import.meta.env.DEV ? lazy(() => import('./dev/cards/CardsLab')) : null
const EndLab = import.meta.env.DEV ? lazy(() => import('./dev/EndLab')) : null
const OpsLab = import.meta.env.DEV ? lazy(() => import('./dev/OpsLab')) : null
const WardrobeLab = import.meta.env.DEV ? lazy(() => import('./dev/WardrobeLab')) : null
const HillsLab = import.meta.env.DEV ? lazy(() => import('./dev/HillsLab')) : null
const WiresLab = import.meta.env.DEV ? lazy(() => import('./dev/WiresLab')) : null
const Golf3DLab = import.meta.env.DEV ? lazy(() => import('./dev/Golf3DLab')) : null
const InviteLab = import.meta.env.DEV ? lazy(() => import('./dev/InviteLab')) : null
const RoomLab = import.meta.env.DEV ? lazy(() => import('./dev/RoomLab')) : null
const SharePic = import.meta.env.DEV ? lazy(() => import('./dev/SharePic')) : null
const StickerLab = import.meta.env.DEV ? lazy(() => import('./dev/StickerLab')) : null
const AdminLab = import.meta.env.DEV ? lazy(() => import('./dev/AdminLab')) : null

// A data router (rather than <BrowserRouter>) so games can block navigation mid-match with useBlocker.
const routes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/locker', element: <Locker /> },
  // Ops' room became the Locker
  { path: '/ops', element: <Navigate to="/locker" replace /> },
  { path: '/rivals', element: <RivalsPage /> },
  { path: '/stakes', element: <StakesPage /> },
  { path: '/missions', element: <MissionsPage /> },
  // its pictures are heavy, so it loads like a game does
  { path: '/cards', ...game(() => import('./pages/Cards'), 'CardsPage') },
  { path: '/status', ...game(() => import('./pages/Status'), 'StatusPage') },
  { path: '/wallpapers', ...game(() => import('./pages/Wallpapers'), 'WallpapersPage') },
  { path: '/pekacup', ...game(() => import('./cup/PekaCup'), 'PekaCup') },
  { path: '/hills', element: <HillsPage /> },
  // its old name
  { path: '/tower', element: <Navigate to="/hills" replace /> },
  { path: '/shop', element: <Shop /> },
  { path: '/admin', element: <Suspense><AdminPage /></Suspense> },
  { path: '/wordhunt', ...game(() => import('./games/wordhunt/WordHunt'), 'WordHunt') },
  { path: '/anagram', ...game(() => import('./games/anagram/Anagram'), 'Anagram') },
  { path: '/tictactoe', ...game(() => import('./games/tictactoe/TicTacToe'), 'TicTacToe') },
  { path: '/connect4', ...game(() => import('./games/connect4/ConnectFour'), 'ConnectFour') },
  // Table Tennis was retired: Ping Pong took its place
  { path: '/pingpong', element: <Navigate to="/pong" replace /> },
  { path: '/pong', ...game(() => import('./games/pong/Pong'), 'Pong') },
  { path: '/ampe', ...game(() => import('./games/ampe/Ampe'), 'Ampe') },
  { path: '/shootout', ...game(() => import('./games/shootout/Shootout'), 'Shootout') },
  { path: '/hoops', ...game(() => import('./games/hoops/Hoops'), 'Hoops') },
  { path: '/ring', ...game(() => import('./games/ring/Ring'), 'Ring') },
  { path: '/dotrush', ...game(() => import('./games/dotrush/DotRush'), 'DotRush') },
  { path: '/pool', ...game(() => import('./games/pool/Pool'), 'Pool') },
  // Flag Dash was retired: old links go home
  { path: '/dash', element: <Navigate to="/" replace /> },
  { path: '/football', ...game(() => import('./games/football/Football'), 'Football') },
  { path: '/golf', ...game(() => import('./games/golf/Golf'), 'Golf') },
  { path: '/throwback', ...game(() => import('./games/throwback/Throwback'), 'Throwback') },
  { path: '/dots', ...game(() => import('./games/dots/DotsAndBoxes'), 'DotsAndBoxes') },
  { path: '/othello', ...game(() => import('./games/othello/Othello'), 'Othello') },
  { path: '/oware', ...game(() => import('./games/oware/Oware'), 'Oware') },
  { path: '/hangman', ...game(() => import('./games/hangman/Hangman'), 'Hangman') },
  { path: '/spar', ...game(() => import('./games/spar/Spar'), 'Spar') },
  { path: '/uno', ...game(() => import('./games/uno/Uno'), 'Uno') },
  { path: '/ludo', ...game(() => import('./games/ludo/Ludo'), 'Ludo') },
  { path: '/battleship', ...game(() => import('./games/battleship/Battleship'), 'Battleship') },
  { path: '/sudoku', ...game(() => import('./games/sudoku/Sudoku'), 'Sudoku') },
  { path: '/chess', ...game(() => import('./games/chess/Chess'), 'Chess') },
  { path: '/checkers', ...game(() => import('./games/checkers/Checkers'), 'Checkers') },
  { path: '/crossword', ...game(() => import('./games/crossword/Crossword'), 'Crossword') },
  { path: '/quoridor', ...game(() => import('./games/quoridor/Quoridor'), 'Quoridor') },
  { path: '/battleword', ...game(() => import('./games/battleword/Battleword'), 'Battleword') },
  { path: '/memory', ...game(() => import('./games/memory/Memory'), 'Memory') },
  ...(BoardLab ? [{ path: '/dev/board', element: <Suspense><BoardLab /></Suspense> }] : []),
  ...(StickerLab ? [{ path: '/dev/stickers', element: <Suspense><StickerLab /></Suspense> }] : []),
  ...(AdminLab ? [{ path: '/dev/admin', element: <Suspense><AdminLab /></Suspense> }] : []),
  ...(TttLab ? [{ path: '/dev/ttt', element: <Suspense><TttLab /></Suspense> }] : []),
  ...(ShareLab ? [{ path: '/dev/share', element: <Suspense><ShareLab /></Suspense> }] : []),
  ...(LogoLab ? [{ path: '/dev/logos', element: <Suspense><LogoLab /></Suspense> }] : []),
  ...(StatusPosters ? [{ path: '/dev/status', element: <Suspense><StatusPosters /></Suspense> }] : []),
  ...(Wallpapers ? [{ path: '/dev/wallpapers', element: <Suspense><Wallpapers /></Suspense> }] : []),
  ...(C4Lab ? [{ path: '/dev/c4', element: <Suspense><C4Lab /></Suspense> }] : []),
  ...(DotsLab ? [{ path: '/dev/dots', element: <Suspense><DotsLab /></Suspense> }] : []),
  ...(OthelloLab ? [{ path: '/dev/othello', element: <Suspense><OthelloLab /></Suspense> }] : []),
  ...(CheckersLab ? [{ path: '/dev/checkers', element: <Suspense><CheckersLab /></Suspense> }] : []),
  ...(SeaLab ? [{ path: '/dev/sea', element: <Suspense><SeaLab /></Suspense> }] : []),
  ...(ChessLab ? [{ path: '/dev/chess', element: <Suspense><ChessLab /></Suspense> }] : []),
  ...(LudoLab ? [{ path: '/dev/ludo', element: <Suspense><LudoLab /></Suspense> }] : []),
  ...(RingLab ? [{ path: '/dev/ring', element: <Suspense><RingLab /></Suspense> }] : []),
  ...(SportLab ? [{ path: '/dev/sport', element: <Suspense><SportLab /></Suspense> }] : []),
  ...(DotRushLab ? [{ path: '/dev/dotrush', element: <Suspense><DotRushLab /></Suspense> }] : []),
  ...(MemoryLab ? [{ path: '/dev/memory', element: <Suspense><MemoryLab /></Suspense> }] : []),
  ...(UnoLab ? [{ path: '/dev/uno', element: <Suspense><UnoLab /></Suspense> }] : []),
  ...(PoolLab ? [{ path: '/dev/pool', element: <Suspense><PoolLab /></Suspense> }] : []),
  ...(PongLab ? [{ path: '/dev/pong', element: <Suspense><PongLab /></Suspense> }] : []),
  ...(VsLab ? [{ path: '/dev/vs', element: <Suspense><VsLab /></Suspense> }] : []),
  ...(PaperWardrobe ? [{ path: '/dev/paperwear', element: <Suspense><PaperWardrobe /></Suspense> }] : []),
  ...(CrewLab ? [{ path: '/dev/crew', element: <Suspense><CrewLab /></Suspense> }] : []),
  ...(CardsLab ? [{ path: '/dev/cards', element: <Suspense><CardsLab /></Suspense> }] : []),
  ...(EndLab ? [{ path: '/dev/end', element: <Suspense><EndLab /></Suspense> }] : []),
  ...(OpsLab ? [{ path: '/dev/ops', element: <Suspense><OpsLab /></Suspense> }] : []),
  ...(WiresLab ? [{ path: '/dev/wires', element: <Suspense><WiresLab /></Suspense> }] : []),
  ...(Golf3DLab ? [{ path: '/dev/golf3d', element: <Suspense><Golf3DLab /></Suspense> }] : []),
  ...(InviteLab ? [{ path: '/dev/invite', element: <Suspense><InviteLab /></Suspense> }] : []),
  ...(RoomLab ? [{ path: '/dev/room', element: <Suspense><RoomLab /></Suspense> }] : []),
  ...(SharePic ? [{ path: '/dev/sharepic', element: <Suspense><SharePic /></Suspense> }] : []),
  ...(WardrobeLab ? [{ path: '/dev/wardrobe', element: <Suspense><WardrobeLab /></Suspense> }] : []),
  ...(HillsLab ? [{ path: '/dev/hills', element: <Suspense><HillsLab /></Suspense> }] : []),
  { path: '*', element: <NotFound /> },
]
const router = createBrowserRouter(routes)

export function App() {
  return (
    <SoundProvider>
      <RouterProvider router={router} />
    </SoundProvider>
  )
}

function NotFound() {
  return (
    <div className="page home">
      <Note title="Wrong board" mood="think" actions={<Link to="/" className="soft-go">All games</Link>}>
        <p>That page isn’t on the shelf.</p>
      </Note>
    </div>
  )
}
