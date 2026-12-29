import { onValue, ref } from 'firebase/database'
import { useEffect, useState } from 'react'
import { db } from '../lib/firebase'
import { roomPath, type Room } from '../lobby/rooms'
import { looksFor, wearsFor } from './looks'
import type { FaceOf } from './Reactions'

export type RoomFace = FaceOf & { seat: number }

/** Everyone's character in an online room, as on their score cards. */
export function useRoomFaces(game: string, code: string) {
  const [faces, setFaces] = useState<Record<string, RoomFace>>({})
  useEffect(() => {
    // just the players and when the room was made (the random looks are seeded by it), not every move
    let players: Room['players'] | null = null
    let createdAt: number | null = null
    const update = () => {
      if (!players || createdAt === null) return
      const room = { game, code, createdAt, players } as Room
      const looks = looksFor(room)
      const wears = wearsFor(room)
      setFaces(Object.fromEntries(Object.entries(looks).map(([id, look]) => [id, { look, wear: wears[id], seat: room.players?.[id]?.seat ?? 0 }])))
    }
    const offP = onValue(ref(db, `${roomPath(game, code)}/players`), (s) => ((players = s.val()), update()))
    const offC = onValue(ref(db, `${roomPath(game, code)}/createdAt`), (s) => ((createdAt = s.val()), update()))
    return () => (offP(), offC())
  }, [game, code])
  return faces
}
