import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import { useEffect, useRef, useState } from 'react'
import { closeCamera, getCameraErrorMessage, openCamera } from '../camera/camera'
import { createGestureDetector, type Gestures } from '../gestures/detectGestures'
import { createStageRenderer } from '../render/createStageRenderer'
import { createHandTracker, type HandTracker } from '../tracking/handTracker'
import { createHandStabilizer } from '../tracking/stabilizeHands'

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
    if (!video || !canvas) return

    const stabilizeHands = createHandStabilizer()
    const detectGestures = createGestureDetector()

    let cancelled = false
    let stream: MediaStream | null = null
    let tracker: HandTracker | null = null
    let stage: ReturnType<typeof createStageRenderer> | null = null
    let gestures: Gestures = { hands: [], linked: false }
    let frameId = 0
    let lastVideoTime = -1
    let lastStatus: Status = 'loading'

    const resize = () => stage?.resize()

    const updateGestures = (result: HandLandmarkerResult, time: number) => {
      if (cancelled) return
      const hands = stabilizeHands(result, time)
      gestures = detectGestures(hands, video.videoWidth / video.videoHeight)

      // React only re-renders when the message changes, not on every frame.
      const nextStatus = hands.length > 0 ? 'tracking' : 'no-hands'
      if (nextStatus !== lastStatus) {
        lastStatus = nextStatus
        setStatus(nextStatus)
      }
    }

    const loop = () => {
      frameId = requestAnimationFrame(loop)
      if (!video.videoWidth) return

      // Hands update at camera speed, effects at screen speed.
      if (tracker && video.currentTime !== lastVideoTime) {
        lastVideoTime = video.currentTime
        tracker.detect(video)
      }
      stage?.render(gestures, performance.now())
    }

    async function start(videoElement: HTMLVideoElement, canvasElement: HTMLCanvasElement) {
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
        stage = createStageRenderer(canvasElement, videoElement)
        loop()

        const created = await createHandTracker(updateGestures)
        if (cancelled) {
          created.close()
          return
        }
        tracker = created
        setStatus('no-hands')
        lastStatus = 'no-hands'
      } catch (error) {
        console.error(error)
        if (!cancelled) onError('The effects could not load. Refresh the page and try again.')
      }
    }

    window.addEventListener('resize', resize)
    start(video, canvas)

    return () => {
      cancelled = true
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', resize)
      tracker?.close()
      stage?.dispose()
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
