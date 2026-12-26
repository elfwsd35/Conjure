import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import { videoToScreen } from './videoToScreen'

type Size = { width: number; height: number }

export type Palm = { x: number; y: number; size: number } // screen pixels

const WRIST = 0
const INDEX_KNUCKLE = 5
const MIDDLE_KNUCKLE = 9
const LITTLE_KNUCKLE = 17

export function getPalm(landmarks: NormalizedLandmark[], video: Size, screen: Size): Palm {
  const [wrist, index, middle, little] = [
    WRIST,
    INDEX_KNUCKLE,
    MIDDLE_KNUCKLE,
    LITTLE_KNUCKLE,
  ].map((i) => videoToScreen(landmarks[i], video, screen))

  const length = Math.hypot(middle.x - wrist.x, middle.y - wrist.y)
  const width = Math.hypot(little.x - index.x, little.y - index.y)

  return {
    x: (wrist.x + index.x + little.x) / 3,
    y: (wrist.y + index.y + little.y) / 3,
    size: Math.max(length, width * 1.3), // stays stable when the hand tilts
  }
}
