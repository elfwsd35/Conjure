import type { TrackedHand } from '../tracking/stabilizeHands'

const WRIST = 0
const INDEX_KNUCKLE = 5
const LITTLE_KNUCKLE = 17

// A palm held flat (0) still counts. Only a clearly turned hand is ruled out.
const HIDE_BELOW = -0.45
const SHOW_ABOVE = -0.2

export function isPalmVisible(hand: TrackedHand, wasVisible: boolean) {
  return getPalmFacing(hand) > (wasVisible ? HIDE_BELOW : SHOW_ABOVE)
}

// 1 = the palm faces the camera, 0 = seen from the side, -1 = back of the hand.
export function getPalmFacing({ worldLandmarks, leftness }: TrackedHand) {
  const wrist = worldLandmarks[WRIST]
  const index = worldLandmarks[INDEX_KNUCKLE]
  const little = worldLandmarks[LITTLE_KNUCKLE]

  const a = { x: index.x - wrist.x, y: index.y - wrist.y, z: index.z - wrist.z }
  const b = { x: little.x - wrist.x, y: little.y - wrist.y, z: little.z - wrist.z }

  // The cross product points straight out of the hand.
  const x = a.y * b.z - a.z * b.y
  const y = a.z * b.x - a.x * b.z
  const z = a.x * b.y - a.y * b.x
  const facing = z / (Math.hypot(x, y, z) || 1)

  // Left and right hands mirror each other, so the direction flips.
  return leftness > 0.5 ? facing : -facing
}
