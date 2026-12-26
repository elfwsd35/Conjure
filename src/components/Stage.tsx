import type { HandLandmarker } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import { closeCamera, getCameraErrorMessage, openCamera } from '../camera/camera'
import { drawHands } from '../render/drawHands'
import { createHandTracker } from '../tracking/handTracker'

type StageProps = {
  onError: (message: string) => void
}

type Status = 'loading' | 'no-hands' | 'tracking'

const STATUS_TEXT: Record<Status, string> = {
  loading: 'Getting ready...',
  'no-hands': 'Show your hands to the camera',
  tracking: '',
}

export default function Stage({ onError }: StageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [status, setStatus] = useState<Status>('loading')

  useEffect(() => {
    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!video || !canvas || !ctx) return

    let cancelled = false
    let stream: MediaStream | null = null
    let tracker: HandLandmarker | null = null
    let frameId = 0
    let lastVideoTime = -1
    let lastStatus: Status = 'loading'

    const resize = () => {
      canvas.width = window.innerWidth
      canvas.height = window.innerHeight
    }

    const loop = () => {
      frameId = requestAnimationFrame(loop)

      // The screen refreshes more often than the camera: skip repeated frames.
      if (!tracker || !video.videoWidth || video.currentTime === lastVideoTime) return
      lastVideoTime = video.currentTime

      const { landmarks } = tracker.detectForVideo(video, performance.now())
      drawHands(ctx, landmarks, video)

      // React only re-renders when the message changes, not on every frame.
      const nextStatus = landmarks.length > 0 ? 'tracking' : 'no-hands'
      if (nextStatus !== lastStatus) {
        lastStatus = nextStatus
        setStatus(nextStatus)
      }
    }

    async function start(videoElement: HTMLVideoElement) {
      try {
        const opened = await openCamera()

        // The component may be gone by the time the user answers the prompt.
        if (cancelled) {
          closeCamera(opened)
          return
        }

        stream = opened
        videoElement.srcObject = opened
      } catch (error) {
        if (!cancelled) onError(getCameraErrorMessage(error))
        return
      }

      try {
        const created = await createHandTracker()

        if (cancelled) {
          created.close()
          return
        }

        tracker = created
        loop()
      } catch (error) {
        console.error(error)
        if (!cancelled) onError('Hand tracking could not load. Refresh the page and try again.')
      }
    }

    resize()
    window.addEventListener('resize', resize)
    start(video)

    return () => {
      cancelled = true
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      tracker?.close()
      if (stream) closeCamera(stream)
    }
  }, [onError])

  return (
    <main className="stage">
      <video ref={videoRef} className="stage-video" autoPlay muted playsInline />
      <canvas ref={canvasRef} className="stage-canvas" />
      <p className="stage-status" role="status">
        {STATUS_TEXT[status]}
      </p>
    </main>
  )
}