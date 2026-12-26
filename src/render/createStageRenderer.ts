import * as THREE from 'three'
import { createFire } from '../effects/createFire'
import type { Gestures } from '../gestures/detectGestures'
import { getPalm } from '../tracking/palm'
import { compositeFragmentShader, compositeVertexShader } from './compositeShader'

const MAX_PIXEL_RATIO = 1.5
const EFFECTS_RESOLUTION = 0.5 // fire is soft, so half resolution looks the same

export function createStageRenderer(canvas: HTMLCanvasElement, video: HTMLVideoElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' })
  renderer.setClearColor(0x000000, 0)

  // Pass 1: effects only, on a transparent image that can store very bright values.
  // One unit is one screen pixel, with (0, 0) in the bottom left corner.
  const effectsScene = new THREE.Scene()
  const effectsCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1)
  const effectsTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter,
  })
  const fire = createFire()
  effectsScene.add(fire.object)

  // Pass 2: camera image + effects.
  const videoTexture = new THREE.VideoTexture(video)
  videoTexture.colorSpace = THREE.SRGBColorSpace
  const composite = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: compositeVertexShader,
      fragmentShader: compositeFragmentShader,
      depthTest: false,
      uniforms: {
        uVideo: { value: videoTexture },
        uEffects: { value: effectsTarget.texture },
        uScreen: { value: new THREE.Vector2() },
        uVideoScale: { value: new THREE.Vector2() },
        uTime: { value: 0 },
        uLights: { value: fire.lights },
      },
    }),
  )
  composite.frustumCulled = false
  const compositeScene = new THREE.Scene()
  compositeScene.add(composite)
  const { uniforms } = composite.material

  const screen = { width: 1, height: 1 }
  let lastTime = 0

  function resize() {
    screen.width = window.innerWidth
    screen.height = window.innerHeight
    const pixelRatio = Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO)
    renderer.setPixelRatio(pixelRatio)
    renderer.setSize(screen.width, screen.height, false)
    effectsTarget.setSize(
      Math.ceil(screen.width * pixelRatio * EFFECTS_RESOLUTION),
      Math.ceil(screen.height * pixelRatio * EFFECTS_RESOLUTION),
    )
    effectsCamera.right = screen.width
    effectsCamera.top = screen.height
    effectsCamera.updateProjectionMatrix()
    uniforms.uScreen.value.set(screen.width, screen.height)
  }

  function render(gestures: Gestures, now: number) {
    const time = now / 1000
    const delta = THREE.MathUtils.clamp(time - lastTime, 0.001, 0.05)
    lastTime = time

    const frame = { width: video.videoWidth, height: video.videoHeight }
    const scale = Math.max(screen.width / frame.width, screen.height / frame.height)
    uniforms.uVideoScale.value.set(
      screen.width / (frame.width * scale),
      screen.height / (frame.height * scale),
    )
    uniforms.uTime.value = time

    const burningPalms = gestures.hands
      .filter((hand) => hand.pose === 'open' && hand.palmVisible)
      .map((hand) => {
        const palm = getPalm(hand.landmarks, frame, screen)
        return { id: hand.id, x: palm.x, y: screen.height - palm.y, size: palm.size }
      })
    fire.update(burningPalms, time, delta)

    renderer.setRenderTarget(effectsTarget)
    renderer.render(effectsScene, effectsCamera)
    renderer.setRenderTarget(null)
    renderer.render(compositeScene, effectsCamera)
  }

  function dispose() {
    fire.dispose()
    effectsTarget.dispose()
    videoTexture.dispose()
    composite.geometry.dispose()
    composite.material.dispose()
    renderer.dispose()
  }

  resize()
  return { resize, render, dispose }
}
