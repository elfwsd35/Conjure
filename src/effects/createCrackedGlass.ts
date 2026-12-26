import * as THREE from 'three'
import type { HandState } from '../gestures/detectGestures'
import {
  crackedGlassFragmentShader,
  HAIRLINE_COUNT,
  RAY_COUNT,
  shardMapFragmentShader,
} from './crackedGlassShader'
import { createGlassChips } from './createGlassChips'

type Size = { width: number; height: number }
type Fist = { id: HandState['id']; x: number; y: number }

const HOLD_TO_BREAK = 0.08 // seconds, so a passing misread hand does nothing
const SPREAD_TIME = 0.3
const STAY_AT_LEAST = 1.1
const REPAIR_TIME = 0.7
const SHAKE_PIXELS = 10
const CRUSHED_CENTER = 0.02 // relative to the shorter side of the screen

// Shatters a finished picture as if it were behind a pane of glass.
export function createCrackedGlass(vertexShader: string, picture: THREE.Texture) {
  const shardMap = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    depthBuffer: false,
    minFilter: THREE.NearestFilter,
    magFilter: THREE.NearestFilter,
  })

  // Both shaders look at the same impact, so they share these values.
  const shared = {
    uScreen: { value: new THREE.Vector2() },
    uImpact: { value: new THREE.Vector2() },
    uSmallest: { value: 1 },
  }
  const rays = Array.from({ length: RAY_COUNT }, () => 0)
  const hairlines = Array.from({ length: HAIRLINE_COUNT }, () => new THREE.Vector4(0, 0, 1, 1))
  const mapMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: shardMapFragmentShader,
    depthTest: false,
    uniforms: { ...shared, uRays: { value: rays }, uHairlines: { value: hairlines } },
  })
  const glassMaterial = new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader: crackedGlassFragmentShader,
    depthTest: false,
    uniforms: {
      ...shared,
      uPicture: { value: picture },
      uShardMap: { value: shardMap.texture },
      uReach: { value: 0 },
      uShake: { value: new THREE.Vector2() },
    },
  })
  const { uReach, uShake } = glassMaterial.uniforms

  const geometry = new THREE.PlaneGeometry(2, 2)
  const mesh = new THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>(geometry, glassMaterial)
  mesh.frustumCulled = false
  const scene = new THREE.Scene()
  scene.add(mesh)
  const camera = new THREE.Camera()

  // The chips fly in front of the glass, measured in screen pixels.
  const chips = createGlassChips()
  const chipScene = new THREE.Scene()
  chipScene.add(chips.object)
  const chipCamera = new THREE.OrthographicCamera(0, 1, 1, 0, -100, 100)

  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let heldFor = new Map<number, number>() // fist id -> seconds
  let brokenAt = -Infinity
  let repair = 1 // 0 = fully broken, 1 = whole again
  let farthest = 0
  let mapIsOld = true

  function resize({ width, height }: Size, pixelRatio: number) {
    shardMap.setSize(width * pixelRatio, height * pixelRatio)
    shared.uScreen.value.set(width, height)
    chipCamera.right = width
    chipCamera.top = height
    chipCamera.updateProjectionMatrix()
    mapIsOld = true
  }

  function hit({ x, y }: Fist, time: number) {
    const { x: width, y: height } = shared.uScreen.value
    const unit = Math.min(width, height)
    farthest = Math.hypot(Math.max(x, width - x), Math.max(y, height - y)) * 1.3
    shared.uImpact.value.set(x, y)
    shared.uSmallest.value = unit * CRUSHED_CENTER

    const turn = Math.random()
    rays.forEach((_, index) => {
      rays[index] = ((index + turn + Math.random() * 0.8) / RAY_COUNT) * Math.PI * 2
    })
    for (const hairline of hairlines) {
      const angle = Math.random() * Math.PI * 2
      const start = unit * (0.02 + Math.random() ** 1.6 * 0.2)
      const direction = angle + (Math.random() - 0.5) * 1.3
      const length = start * (0.5 + Math.random() * 0.9)
      const startX = Math.cos(angle) * start
      const startY = Math.sin(angle) * start
      hairline.set(
        startX,
        startY,
        startX + Math.cos(direction) * length,
        startY + Math.sin(direction) * length,
      )
    }
    chips.burst(x, y, unit)

    mapIsOld = true
    brokenAt = time
    repair = 0
  }

  function update(fists: Fist[], time: number, delta: number) {
    const nextHeld = new Map<number, number>()
    for (const fist of fists) {
      const before = heldFor.get(fist.id) ?? 0
      nextHeld.set(fist.id, before + delta)
      if (before < HOLD_TO_BREAK && before + delta >= HOLD_TO_BREAK) hit(fist, time)
    }
    heldFor = nextHeld

    chips.update(delta)

    const age = time - brokenAt
    if (fists.length === 0 && age > STAY_AT_LEAST) {
      repair = Math.min(1, repair + delta / REPAIR_TIME)
    }

    const spread = 1 - (1 - Math.min(age / SPREAD_TIME, 1)) ** 3
    uReach.value = farthest * spread * (1 - repair) ** 2

    const shake = calm ? 0 : SHAKE_PIXELS * Math.exp(-age * 11)
    uShake.value.set(Math.sin(age * 71) * shake, Math.cos(age * 57) * shake)
  }

  function draw(renderer: THREE.WebGLRenderer, material: THREE.ShaderMaterial, target: THREE.WebGLRenderTarget | null) {
    mesh.material = material
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
  }

  function render(renderer: THREE.WebGLRenderer) {
    if (mapIsOld) draw(renderer, mapMaterial, shardMap)
    mapIsOld = false
    draw(renderer, glassMaterial, null)

    renderer.autoClear = false
    renderer.render(chipScene, chipCamera)
    renderer.autoClear = true
  }

  function dispose() {
    shardMap.dispose()
    chips.dispose()
    geometry.dispose()
    mapMaterial.dispose()
    glassMaterial.dispose()
  }

  return { resize, update, render, dispose, isBroken: () => repair < 1 }
}
