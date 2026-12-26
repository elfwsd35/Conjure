import type { Landmark } from '@mediapipe/tasks-vision'

export type HandPose = 'open' | 'fist' | 'none'

const WRIST = 0

// Middle joint and tip of the index, middle, ring and little finger.
const FINGERS = [
  { joint: 6, tip: 8 },
  { joint: 10, tip: 12 },
  { joint: 14, tip: 16 },
  { joint: 18, tip: 20 },
]

// It is harder to enter a pose than to stay in it, so it does not flicker.
const OPEN = { enter: 1.2, exit: 1.1 }
const FIST = { enter: 1.0, exit: 1.15 }

export function getHandPose(landmarks: Landmark[], previous: HandPose): HandPose {
  const stretch = FINGERS.map(({ joint, tip }) => {
    const wrist = landmarks[WRIST]
    return distance(landmarks[tip], wrist) / distance(landmarks[joint], wrist)
  })
  const mostCurled = Math.min(...stretch)
  const mostStretched = Math.max(...stretch)

  if (mostCurled > (previous === 'open' ? OPEN.exit : OPEN.enter)) return 'open'
  if (mostStretched < (previous === 'fist' ? FIST.exit : FIST.enter)) return 'fist'
  return 'none'
}

function distance(a: Landmark, b: Landmark) {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}