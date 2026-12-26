import type { HandLandmarkerResult } from '@mediapipe/tasks-vision'
import type { WorkerReply, WorkerRequest } from './handWorker'

const FRAME_WIDTH = 640 // plenty for finding hands, and cheaper to send

type ResultHandler = (result: HandLandmarkerResult, time: number) => void

export type HandTracker = Awaited<ReturnType<typeof createHandTracker>>

// Hand detection runs in a worker, so a slow detection never freezes the picture.
export async function createHandTracker(onResult: ResultHandler) {
  const worker = new Worker(new URL('./handWorker.ts', import.meta.url), { type: 'module' })
  let busy = false
  let closed = false

  await new Promise<void>((resolve, reject) => {
    worker.onerror = (event) => reject(new Error(event.message || 'The hand worker crashed'))
    worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
      if (data.type === 'ready') resolve()
      if (data.type === 'failed') reject(new Error(data.reason))
    }
  }).catch((error) => {
    worker.terminate()
    throw error
  })

  worker.onmessage = ({ data }: MessageEvent<WorkerReply>) => {
    if (data.type !== 'result') return
    busy = false
    onResult(data.result, data.time)
  }

  // Sends one frame at a time and skips the ones that arrive in between.
  async function detect(video: HTMLVideoElement) {
    if (busy || closed) return
    busy = true

    try {
      const time = performance.now()
      const frame = await createImageBitmap(video, {
        resizeWidth: FRAME_WIDTH,
        resizeHeight: Math.round((FRAME_WIDTH * video.videoHeight) / video.videoWidth),
      })
      const request: WorkerRequest = { frame, time }
      worker.postMessage(request, [frame])
    } catch {
      busy = false // the video had no picture yet, try again with the next frame
    }
  }

  function close() {
    closed = true
    worker.terminate()
  }

  return { detect, close }
}
