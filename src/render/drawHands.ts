import { HandLandmarker, type NormalizedLandmark } from '@mediapipe/tasks-vision'
import { videoToScreen } from '../tracking/videoToScreen'

export function drawHands(
  ctx: CanvasRenderingContext2D,
  hands: NormalizedLandmark[][],
  video: HTMLVideoElement,
) {
  const screen = { width: ctx.canvas.width, height: ctx.canvas.height }
  const frame = { width: video.videoWidth, height: video.videoHeight }

  ctx.clearRect(0, 0, screen.width, screen.height)
  ctx.strokeStyle = 'rgb(236 233 228 / 0.6)'
  ctx.fillStyle = '#ff7a3d'
  ctx.lineWidth = 2

  for (const hand of hands) {
    const points = hand.map((landmark) => videoToScreen(landmark, frame, screen))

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
  }
}