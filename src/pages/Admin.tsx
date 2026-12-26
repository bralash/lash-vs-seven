import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import { usePageColour } from '../lib/pageColour'
import { Note, Wait } from '../lobby/parts'
import type { Raw } from './admin/data'
import { ADMIN_EMAIL, adminAuth, give, listen } from './admin/db'
import { AdminView } from './admin/View'
import '../styles/homepage.css'
import '../styles/admin.css'

/*
 * /admin: how the site is doing, live, and gifts for players. Only ADMIN_EMAIL gets in: the database
 * rules let that Google account (and nobody else) read every wallet and room (admin/db.ts).
 */
export function AdminPage() {
  const [user, setUser] = useState<User | null | undefined>(undefined)
  const [raw, setRaw] = useState<Raw | null>(null)
  const [line, setLine] = useState(false)
  const [err, setErr] = useState('')
  usePageColour('#fffaec')

  useEffect(() => onAuthStateChanged(adminAuth, setUser), [])
  const ok = !!user && user.email === ADMIN_EMAIL && user.emailVerified
  useEffect(() => {
    if (!ok) return
    setErr('')
    const stop = listen(setRaw, setLine, setErr)
    return () => {
      stop()
      setRaw(null)
    }
  }, [ok])

  const signInGoogle = () => {
    setErr('')
    const p = new GoogleAuthProvider()
    p.setCustomParameters({ prompt: 'select_account' })
    signInWithPopup(adminAuth, p).catch((e) => {
      if (e?.code === 'auth/popup-blocked' || e?.code === 'auth/operation-not-supported-in-this-environment') signInWithRedirect(adminAuth, p)
      else if (e?.code === 'auth/operation-not-allowed') setErr('Google sign-in is off. Turn it on in the Firebase console: Authentication → Sign-in method → Google.')
      else if (e?.code !== 'auth/popup-closed-by-user' && e?.code !== 'auth/cancelled-popup-request') setErr(e?.message ?? 'Sign-in failed')
    })
  }

  return (
    <div className="page home">
      <TopBar
        left={<><Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link><h1 className="soft-title">Admin</h1></>}
        right={ok && raw && <span className={`ad-live${line ? '' : ' ad-live--off'}`}>{line ? 'Live' : 'Offline'}</span>}
      />
      <div className="ad">
        {user === undefined ? (
          <Wait>Checking who you are…</Wait>
        ) : !user ? (
          <Note title="Staff only" mood="smug" look="queen" actions={<button type="button" className="soft-go" onClick={signInGoogle}>Sign in with Google</button>}>
            Sign in with the admin account to see how the games are doing.
          </Note>
        ) : !ok ? (
          <Note title="Not this one" mood="sulk" look="queen" actions={<button type="button" className="soft-go" onClick={() => signOut(adminAuth)}>Use another account</button>}>
            {user.email} can’t see the admin page.
          </Note>
        ) : raw ? (
          <main><AdminView raw={raw} give={give} /></main>
        ) : !err && (
          <Wait>Fetching everybody…</Wait>
        )}
        {err && <p className="ad-err" role="alert">{err}</p>}
        {ok && <p className="ad-out"><button type="button" className="lb-soft" onClick={() => signOut(adminAuth)}>Sign out</button></p>}
      </div>
    </div>
  )
}
