/*
 * The eight places Mini Golf is played in. How each looks in 3D is board3d/themes.ts; this is what the rest of the
 * game needs to know, so it doesn't have to fetch the 3D code. Its two holes are in holes.ts.
 */

export interface Place {
  id: string
  name: string
  /** the colour of the phone's own bar while you're there */
  sky: string
  /** the grass on the flat course, in stripes */
  mown: [string, string]
}
export const PLACES: Place[] = [
  { id: 'garden', name: 'Garden', sky: '#4f9a5c', mown: ['#5cc673', '#4db865'] },
  { id: 'beach', name: 'Beach', sky: '#58c3d4', mown: ['#7ed07a', '#6cc26b'] },
  { id: 'harmattan', name: 'Harmattan', sky: '#d99a5e', mown: ['#b9bb57', '#a9ac4a'] },
  { id: 'night', name: 'Night market', sky: '#2c2146', mown: ['#2fa07a', '#288e6c'] },
  { id: 'station', name: 'Station', sky: '#cda077', mown: ['#78c66a', '#69b85d'] },
  { id: 'forest', name: 'Rainforest', sky: '#4a8f5c', mown: ['#6cc95e', '#5cbb52'] },
  { id: 'stadium', name: 'Stadium', sky: '#cf6d55', mown: ['#4fbf5f', '#41ae52'] },
  { id: 'snow', name: 'Snow day', sky: '#dcebf7', mown: ['#7cc9a0', '#6dbb92'] },
]
export const placeById = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0]
