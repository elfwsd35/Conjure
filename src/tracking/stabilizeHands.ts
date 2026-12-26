import type {
  HandLandmarkerResult,
  Landmark,
  NormalizedLandmark,
} from '@mediapipe/tasks-vision'

export type TrackedHand = {
  id: number
  landmarks: NormalizedLandmark[] // 0..1 inside the camera frame, for drawing
  worldLandmarks: Landmark[] // real-world meters, for measuring fingers
  leftness: number // 0 = surely a right hand, 1 = surely a left hand
  lastSeen: number
}

const WRIST = 0
const MAX_JUMP = 0.25 // farther than this between two frames = a different hand
const KEEP_LOST_HAND_MS = 150
const MIN_FOLLOW = 0.35 // slow movement: heavy smoothing
const FOLLOW_GAIN = 20 // fast movement: follow the hand right away
const LEFTNESS_FOLLOW = 0.06 // a hand never switches sides, so trust history

export function createHandStabilizer() {
  let tracked: TrackedHand[] = []
  let nextId = 1

  return function stabilize(result: HandLandmarkerResult, now: number): TrackedHand[] {
    const unmatched = [...tracked]

    const seen = result.landmarks.map((landmarks, index): TrackedHand => {
      const previous = takeClosest(unmatched, landmarks[WRIST])
      const leftness = result.handedness[index][0].categoryName === 'Left' ? 1 : 0

      return {
        id: previous?.id ?? nextId++,
        landmarks: previous ? smooth(previous.landmarks, landmarks) : landmarks,
        worldLandmarks: result.worldLandmarks[index],
        leftness: previous
          ? previous.leftness + (leftness - previous.leftness) * LEFTNESS_FOLLOW
          : leftness,
        lastSeen: now,
      }
    })

    // Detection can miss a frame or two. Keep the hand so effects do not blink.
    const justLost = unmatched.filter((hand) => now - hand.lastSeen < KEEP_LOST_HAND_MS)

    tracked = [...seen, ...justLost].slice(0, 2)
    return tracked
  }
}

function takeClosest(hands: TrackedHand[], wrist: NormalizedLandmark) {
  let closestIndex = -1
  let closestDistance = MAX_JUMP

  hands.forEach((hand, index) => {
    const previousWrist = hand.landmarks[WRIST]
    const distance = Math.hypot(previousWrist.x - wrist.x, previousWrist.y - wrist.y)
    if (distance < closestDistance) {
      closestDistance = distance
      closestIndex = index
    }
  })

  return closestIndex === -1 ? undefined : hands.splice(closestIndex, 1)[0]
}

function smooth(previous: NormalizedLandmark[], next: NormalizedLandmark[]) {
  return next.map((point, index) => {
    const from = previous[index]
    const moved = Math.hypot(point.x - from.x, point.y - from.y)
    const follow = Math.min(1, MIN_FOLLOW + moved * FOLLOW_GAIN)

    return {
      ...point,
      x: from.x + (point.x - from.x) * follow,
      y: from.y + (point.y - from.y) * follow,
    }
  })
}
