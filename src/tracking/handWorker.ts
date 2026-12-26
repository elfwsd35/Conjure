import { HandLandmarker, type HandLandmarkerResult } from '@mediapipe/tasks-vision'
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.js?url'
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_module_internal.wasm?url'

export type WorkerRequest = { frame: ImageBitmap; time: number }

export type WorkerReply =
  | { type: 'ready' }
  | { type: 'failed'; reason: string }
  | { type: 'result'; result: HandLandmarkerResult; time: number }

const reply = (message: WorkerReply) => self.postMessage(message)

function createLandmarker(delegate: 'GPU' | 'CPU') {
  return HandLandmarker.createFromOptions(
    { wasmLoaderPath, wasmBinaryPath },
    {
      baseOptions: { modelAssetPath: '/models/hand_landmarker.task', delegate },
      runningMode: 'VIDEO',
      numHands: 2,
    },
  )
}

async function start() {
  const landmarker = await createLandmarker('GPU').catch(() => createLandmarker('CPU'))

  // The first detection is by far the slowest, so do it on an empty picture.
  landmarker.detectForVideo(new ImageData(64, 64), performance.now())

  self.onmessage = ({ data }: MessageEvent<WorkerRequest>) => {
    const result = landmarker.detectForVideo(data.frame, performance.now())
    data.frame.close()
    reply({ type: 'result', result, time: data.time })
  }
  reply({ type: 'ready' })
}

start().catch((error) => reply({ type: 'failed', reason: String(error) }))
