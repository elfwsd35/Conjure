export function openCamera(): Promise<MediaStream> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return Promise.reject(new DOMException('No camera API', 'NotSupportedError'))
  }

  return navigator.mediaDevices.getUserMedia({
    audio: false,
    video: {
      facingMode: 'user',
      width: { ideal: 1280 },
      height: { ideal: 720 },
    },
  })
}

export function closeCamera(stream: MediaStream) {
  stream.getTracks().forEach((track) => track.stop())
}

export function getCameraErrorMessage(error: unknown): string {
  const name = error instanceof DOMException ? error.name : ''

  switch (name) {
    case 'NotAllowedError':
      return 'Camera access is blocked. Allow it in your browser settings, then try again.'
    case 'NotFoundError':
      return 'No camera found. Connect one, then try again.'
    case 'NotReadableError':
      return 'Your camera is busy. Close other apps that use it, then try again.'
    case 'NotSupportedError':
      return 'This browser cannot open the camera. Try a recent version of Chrome, Edge or Safari.'
    default:
      return 'The camera could not start. Please try again.'
  }
}