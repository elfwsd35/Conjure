import { HandLandmarker } from '@mediapipe/tasks-vision'
import type { Gestures } from '../gestures/detectGestures'
import type { HandPose } from '../gestures/handPose'
import { videoToScreen } from '../tracking/videoToScreen'

const MIDDLE_KNUCKLE = 9

const POSE_COLOR: Record<HandPose, string> = {
  open: '#ff7a3d',
  fist: '#7fd4ff',
  none: '#8d8f98',
}

const POSE_LABEL: Record<HandPose, string> = {
  open: 'Open palm',
  fist: 'Fist',
  none: '',
}

// Temporary debug view. The real effects replace it in the next steps.
export function drawHands(
  ctx: CanvasRenderingContext2D,
  { hands, linked }: Gestures,
  video: HTMLVideoElement,
) {
  const screen = { width: ctx.canvas.width, height: ctx.canvas.height }
  const frame = { width: video.videoWidth, height: video.videoHeight }

  ctx.clearRect(0, 0, screen.width, screen.height)
  ctx.font = '600 20px system-ui, sans-serif'
  ctx.textAlign = 'center'

  const handPoints = hands.map((hand) =>
    hand.landmarks.map((landmark) => videoToScreen(landmark, frame, screen)),
  )

  hands.forEach((hand, index) => {
    const points = handPoints[index]
    ctx.fillStyle = POSE_COLOR[hand.pose]
    ctx.strokeStyle = POSE_COLOR[hand.pose]
    ctx.lineWidth = 2

    ctx.beginPath()
    for (const { start, end } of HandLandmarker.HAND_CONNECTIONS) {
      ctx.moveTo(points[start].x, points[start].y)
      ctx.lineTo(points[end].x, points[end].y)
    }
    ctx.stroke()

    for (const { x, y } of points) {
      ctx.beginPath()
      ctx.arc(x, y, 5, 0, Math.PI * 2)
      ctx.fill()
    }

    const top = Math.min(...points.map((point) => point.y))
    ctx.fillText(POSE_LABEL[hand.pose], points[MIDDLE_KNUCKLE].x, Math.max(28, top - 20))
  })

  if (linked) {
    const [a, b] = handPoints.map((points) => points[MIDDLE_KNUCKLE])
    ctx.strokeStyle = '#ece9e4'
    ctx.lineWidth = 6
    ctx.beginPath()
    ctx.moveTo(a.x, a.y)
    ctx.lineTo(b.x, b.y)
    ctx.stroke()
  }
}