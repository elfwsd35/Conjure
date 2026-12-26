type Point = { x: number; y: number }
type Size = { width: number; height: number }

// Converts a landmark (0..1 inside the raw camera frame) to a pixel on the
// screen, where the video is mirrored and cropped by `object-fit: cover`.
export function videoToScreen(point: Point, video: Size, screen: Size): Point {
  const scale = Math.max(screen.width / video.width, screen.height / video.height)
  const fromCenterX = (point.x - 0.5) * video.width * scale
  const fromCenterY = (point.y - 0.5) * video.height * scale

  return {
    x: screen.width / 2 - fromCenterX, // minus = mirrored
    y: screen.height / 2 + fromCenterY,
  }
}