import * as THREE from 'three'

const MAX_EMBERS = 160

type Ember = { x: number; y: number; vx: number; vy: number; age: number; life: number }

// Small glowing particles that fly up from the flames.
export function createEmbers() {
  const embers: Ember[] = []
  const positions = new Float32Array(MAX_EMBERS * 3)
  const colors = new Float32Array(MAX_EMBERS * 3)

  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))

  const material = new THREE.PointsMaterial({
    size: 2.5,
    map: createGlowTexture(),
    sizeAttenuation: false,
    vertexColors: true,
    blending: THREE.AdditiveBlending,
    depthTest: false,
    transparent: true,
  })

  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false

  function spawn(x: number, y: number, size: number) {
    if (embers.length >= MAX_EMBERS) return
    embers.push({
      x: x + (Math.random() - 0.5) * size * 0.9,
      y: y + Math.random() * size,
      vx: (Math.random() - 0.5) * size * 0.8,
      vy: size * (1.2 + Math.random() * 1.6),
      age: 0,
      life: 0.6 + Math.random() * 0.9,
    })
  }

  function update(delta: number) {
    for (let i = embers.length - 1; i >= 0; i--) {
      const ember = embers[i]
      ember.age += delta
      if (ember.age > ember.life) {
        embers.splice(i, 1)
        continue
      }
      ember.vx += Math.sin(ember.age * 9 + ember.life * 40) * 260 * delta
      ember.x += ember.vx * delta
      ember.y += ember.vy * delta
    }

    embers.forEach((ember, i) => {
      const brightness = 1 - ember.age / ember.life
      positions.set([ember.x, ember.y, 0], i * 3)
      colors.set([brightness * 14, brightness * 4.5, brightness * 0.8], i * 3)
    })
    geometry.setDrawRange(0, embers.length)
    geometry.attributes.position.needsUpdate = true
    geometry.attributes.color.needsUpdate = true
  }

  function dispose() {
    geometry.dispose()
    material.map?.dispose()
    material.dispose()
  }

  return { object: points, spawn, update, dispose }
}

function createGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const gradient = ctx.createRadialGradient(16, 16, 0, 16, 16, 16)
    gradient.addColorStop(0, 'white')
    gradient.addColorStop(0.3, 'rgb(255 255 255 / 0.7)')
    gradient.addColorStop(1, 'transparent')
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, 32, 32)
  }
  return new THREE.CanvasTexture(canvas)
}
