import type { NormalizedLandmark } from '@mediapipe/tasks-vision'
import type { TrackedHand } from '../tracking/stabilizeHands'
import { getHandPose, type HandPose } from './handPose'

export type HandState = TrackedHand & { pose: HandPose }

export type Gestures = {
  hands: HandState[]
  linked: boolean // two open hands met and are now joined, until one closes
}

const WRIST = 0
const MIDDLE_KNUCKLE = 9
const LINK_DISTANCE = 3 // measured in palm lengths

export function createGestureDetector() {
  let poses = new Map<number, HandPose>()
  let linked = false

  return function detect(trackedHands: TrackedHand[], aspectRatio: number): Gestures {
    const hands = trackedHands.map((hand) => ({
      ...hand,
      pose: getHandPose(hand.worldLandmarks, poses.get(hand.id) ?? 'none'),
    }))
    poses = new Map(hands.map((hand) => [hand.id, hand.pose]))

    const bothOpen = hands.length === 2 && hands.every((hand) => hand.pose === 'open')
    linked = bothOpen && (linked || areClose(hands[0], hands[1], aspectRatio))

    return { hands, linked }
  }
}

function areClose(a: TrackedHand, b: TrackedHand, aspectRatio: number) {
  const palmLength =
    (distance(a.landmarks[WRIST], a.landmarks[MIDDLE_KNUCKLE], aspectRatio) +
      distance(b.landmarks[WRIST], b.landmarks[MIDDLE_KNUCKLE], aspectRatio)) /
    2
  const gap = distance(a.landmarks[MIDDLE_KNUCKLE], b.landmarks[MIDDLE_KNUCKLE], aspectRatio)

  return gap < palmLength * LINK_DISTANCE
}

// x and y are both 0..1, but the frame is wider than it is tall.
function distance(a: NormalizedLandmark, b: NormalizedLandmark, aspectRatio: number) {
  return Math.hypot((a.x - b.x) * aspectRatio, a.y - b.y)
}