import { useEffect, useRef } from 'react'
import { closeCamera, openCamera } from '../camera/camera'

type StageProps = {
  onError: (error: unknown) => void
}

export default function Stage({ onError }: StageProps) {
  const videoRef = useRef<HTMLVideoElement>(null)

  useEffect(() => {
    let cancelled = false
    let stream: MediaStream | null = null

    async function start() {
      try {
        const opened = await openCamera()

        // The component may be gone by the time the user answers the prompt.
        if (cancelled) {
          closeCamera(opened)
          return
        }

        stream = opened
        if (videoRef.current) videoRef.current.srcObject = opened
      } catch (error) {
        if (!cancelled) onError(error)
      }
    }

    start()

    return () => {
      cancelled = true
      if (stream) closeCamera(stream)
    }
  }, [onError])

  return (
    <main className="stage">
      <video ref={videoRef} className="stage-video" autoPlay muted playsInline />
    </main>
  )
}