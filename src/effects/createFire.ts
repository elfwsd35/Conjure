import * as THREE from 'three'
import type { Palm } from '../tracking/palm'
import { createEmbers } from './createEmbers'
import { createNoiseTexture } from './createNoiseTexture'
import { fireballFragmentShader, fireballVertexShader } from './fireballShader'

export type BurningPalm = Palm & { id: number }

const MAX_FLAMES = 2
const EMBERS_PER_SECOND = 24
const BALL_RADIUS = 0.58 // both measured in palm lengths
const HOVER_HEIGHT = 0.55

export function createFire() {
  const group = new THREE.Group()
  const embers = createEmbers()
  const noise = createNoiseTexture()
  // The ball sits at (0, 0) with radius 1, with room for the flames above it.
  const geometry = new THREE.PlaneGeometry(4, 5)
  geometry.translate(0, 0.5, 0)

  const flames = Array.from({ length: MAX_FLAMES }, (_, index) => {
    const material = new THREE.ShaderMaterial({
      vertexShader: fireballVertexShader,
      fragmentShader: fireballFragmentShader,
      uniforms: {
        uNoise: { value: noise },
        uTime: { value: 0 },
        uPower: { value: 0 },
        uLean: { value: 0 },
      },
      premultipliedAlpha: true,
      depthTest: false,
      transparent: true,
    })
    const mesh = new THREE.Mesh(geometry, material)
    mesh.visible = false
    group.add(mesh)

    return { mesh, uniforms: material.uniforms, timeOffset: index * 40, handId: -1, size: 0 }
  })
  group.add(embers.object)

  // Read by the final pass, so the fire lights up the hand and the room.
  const lights = flames.map(() => ({ position: new THREE.Vector2(), size: 1, power: 0 }))

  // `y` grows upwards here, as in the Three.js scene.
  function update(palms: BurningPalm[], time: number, delta: number) {
    for (const palm of palms) {
      if (flames.some((flame) => flame.handId === palm.id)) continue
      const free = flames.find((flame) => !palms.some((other) => other.id === flame.handId))
      if (!free) continue

      free.handId = palm.id
      free.size = palm.size
      free.uniforms.uPower.value = 0
      free.mesh.position.set(palm.x, palm.y + palm.size * HOVER_HEIGHT, 0)
    }

    flames.forEach((flame, index) => {
      const { mesh, uniforms } = flame
      const palm = palms.find((candidate) => candidate.id === flame.handId)

      if (palm) {
        const follow = ease(22, delta)
        const step = (palm.x - mesh.position.x) * follow
        const lean = THREE.MathUtils.clamp((step / delta / palm.size) * 0.12, -0.9, 0.9)

        mesh.position.x += step
        mesh.position.y += (palm.y + palm.size * HOVER_HEIGHT - mesh.position.y) * follow
        flame.size += (palm.size - flame.size) * follow
        uniforms.uLean.value += (lean - uniforms.uLean.value) * ease(8, delta)

        if (Math.random() < EMBERS_PER_SECOND * delta) {
          embers.spawn(mesh.position.x, mesh.position.y, flame.size)
        }
      }

      // Lights up quickly, dies down a little slower.
      const target = palm ? 1 : 0
      uniforms.uPower.value += (target - uniforms.uPower.value) * ease(palm ? 7 : 5, delta)
      uniforms.uTime.value = time + flame.timeOffset
      mesh.scale.setScalar(flame.size * BALL_RADIUS * (0.4 + 0.6 * uniforms.uPower.value))
      mesh.visible = uniforms.uPower.value > 0.01
      if (!mesh.visible) flame.handId = -1

      lights[index].position.set(mesh.position.x, mesh.position.y)
      lights[index].size = Math.max(flame.size, 1)
      lights[index].power = uniforms.uPower.value
    })

    embers.update(delta)
  }

  function dispose() {
    geometry.dispose()
    flames.forEach(({ mesh }) => mesh.material.dispose())
    noise.dispose()
    embers.dispose()
  }

  return { object: group, lights, update, dispose }
}

// Same speed at 30 and 144 frames per second.
function ease(speed: number, delta: number) {
  return 1 - Math.exp(-speed * delta)
}
