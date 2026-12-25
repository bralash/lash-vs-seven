import { lazy, Suspense } from 'react'
import { createBrowserRouter, Link, Navigate, RouterProvider, type RouteObject } from 'react-router-dom'
import './styles/all'
import { game } from './lib/lazyGame'
import { SoundProvider } from './lib/sound'
import { Home } from './pages/Home'
import { Locker } from './pages/Locker'
import { RivalsPage, StakesPage } from './pages/Corner'
import { MissionsPage } from './pages/Missions'
import { TowerPage } from './pages/Tower'
import { Shop } from './pages/Shop'

// Dev-only sandbox; the DEV guard lets the bundler drop it from production builds.
// the admin page loads on its own, so players never download it
const AdminPage = lazy(() => import('./pages/Admin').then((m) => ({ default: m.AdminPage })))
const BoardLab = import.meta.env.DEV ? lazy(() => import('./dev/BoardLab')) : null
const TttLab = import.meta.env.DEV ? lazy(() => import('./dev/TttLab')) : null
const ShareLab = import.meta.env.DEV ? lazy(() => import('./dev/ShareLab')) : null
const C4Lab = import.meta.env.DEV ? lazy(() => import('./dev/C4Lab')) : null
const DotsLab = import.meta.env.DEV ? lazy(() => import('./dev/DotsLab')) : null
const OthelloLab = import.meta.env.DEV ? lazy(() => import('./dev/OthelloLab')) : null
const CheckersLab = import.meta.env.DEV ? lazy(() => import('./dev/CheckersLab')) : null
const ChessLab = import.meta.env.DEV ? lazy(() => import('./dev/ChessLab')) : null
const VsLab = import.meta.env.DEV ? lazy(() => import('./dev/VsLab')) : null
const OpsLab = import.meta.env.DEV ? lazy(() => import('./dev/OpsLab')) : null
const WardrobeLab = import.meta.env.DEV ? lazy(() => import('./dev/WardrobeLab')) : null
const TowerMapLab = import.meta.env.DEV ? lazy(() => import('./dev/TowerMapLab')) : null
const SharePic = import.meta.env.DEV ? lazy(() => import('./dev/SharePic')) : null

// A data router (rather than <BrowserRouter>) so games can block navigation mid-match with useBlocker.
const routes: RouteObject[] = [
  { path: '/', element: <Home /> },
  { path: '/locker', element: <Locker /> },
  // Ops' room became the Locker
  { path: '/ops', element: <Navigate to="/locker" replace /> },
  { path: '/rivals', element: <RivalsPage /> },
  { path: '/stakes', element: <StakesPage /> },
  { path: '/missions', element: <MissionsPage /> },
  { path: '/tower', element: <TowerPage /> },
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
  { path: '/ring', ...game(() => import('./games/ring/Ring'), 'Ring') },
  { path: '/dotrush', ...game(() => import('./games/dotrush/DotRush'), 'DotRush') },
  { path: '/pool', ...game(() => import('./games/pool/Pool'), 'Pool') },
  { path: '/dash', ...game(() => import('./games/dash/Dash'), 'Dash') },
  { path: '/football', ...game(() => import('./games/football/Football'), 'Football') },
  { path: '/golf', ...game(() => import('./games/golf/Golf'), 'Golf') },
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
  ...(TttLab ? [{ path: '/dev/ttt', element: <Suspense><TttLab /></Suspense> }] : []),
  ...(ShareLab ? [{ path: '/dev/share', element: <Suspense><ShareLab /></Suspense> }] : []),
  ...(C4Lab ? [{ path: '/dev/c4', element: <Suspense><C4Lab /></Suspense> }] : []),
  ...(DotsLab ? [{ path: '/dev/dots', element: <Suspense><DotsLab /></Suspense> }] : []),
  ...(OthelloLab ? [{ path: '/dev/othello', element: <Suspense><OthelloLab /></Suspense> }] : []),
  ...(CheckersLab ? [{ path: '/dev/checkers', element: <Suspense><CheckersLab /></Suspense> }] : []),
  ...(ChessLab ? [{ path: '/dev/chess', element: <Suspense><ChessLab /></Suspense> }] : []),
  ...(VsLab ? [{ path: '/dev/vs', element: <Suspense><VsLab /></Suspense> }] : []),
  ...(OpsLab ? [{ path: '/dev/ops', element: <Suspense><OpsLab /></Suspense> }] : []),
  ...(SharePic ? [{ path: '/dev/sharepic', element: <Suspense><SharePic /></Suspense> }] : []),
  ...(WardrobeLab ? [{ path: '/dev/wardrobe', element: <Suspense><WardrobeLab /></Suspense> }] : []),
  ...(TowerMapLab ? [{ path: '/dev/towermap', element: <Suspense><TowerMapLab /></Suspense> }] : []),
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
    <main className="page lobby__main screen-in" style={{ paddingTop: '18vh' }}>
      <h1 className="lobby__title" style={{ fontSize: 'clamp(48px, 10vw, 88px)' }}>Wrong board</h1>
      <p>That page isn’t on the shelf.</p>
      <Link to="/" className="btn btn--primary">All games</Link>
    </main>
  )
}
