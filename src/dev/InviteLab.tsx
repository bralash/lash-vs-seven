import { goOffline } from 'firebase/database'
import { useSearchParams } from 'react-router-dom'
import { ArrowLeft } from '../components/Icons'
import type { OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { gameBySlug } from '../games/registry'
import { db } from '../lib/firebase'
import { useAboveKeyboard } from '../lib/useAboveKeyboard'
import { InviteScreen, type Invite } from '../lobby/Lobby'

// Dev-only: what an invite link opens, with nobody real behind it (route: /dev/invite?game=ludo&show=join|rejoin|watch|full&from=Abena&host=queen&n=1).
// n is how many are already in the room. "I'm in" never gets an answer here, so it stays on Joining….
goOffline(db)

const LOOKS: OpsStyle[] = ['queen', 'bat', 'trotro']
const NAMES = ['Abena', 'Kofi', 'Kwabena-Junior']

export default function InviteLab() {
  useAboveKeyboard('.lb', 'form')
  const [params] = useSearchParams()
  const game = gameBySlug(params.get('game') ?? 'ludo')!
  const show = params.get('show') ?? 'join'
  const watch = show === 'watch' || show === 'full'
  const there = LOOKS.slice(0, Number(params.get('n') ?? (watch ? 2 : 1))).map((look, i) => ({ look, name: NAMES[i] }))
  there[0] = { look: (params.get('host') as OpsStyle | null) ?? there[0].look, name: params.get('from') ?? there[0].name }
  const invite: Invite = watch
    ? { state: 'bad', error: show === 'full' ? 'full' : 'started', watch: there[0].name, there }
    : { state: 'ok', hostName: there[0].name, rejoin: show === 'rejoin', there }
  return (
    <div className="page lobby home">
      <TopBar left={<button type="button" className="icon-btn" aria-label="All games"><ArrowLeft /></button>} />
      <InviteScreen game={game} code="GRKT" invite={invite} onJoined={() => {}} onWatch={() => {}} onDismiss={() => {}} />
    </div>
  )
}
