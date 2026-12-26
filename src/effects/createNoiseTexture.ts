import * as THREE from 'three'

const SIZE = 64

// A small block of 3D noise that repeats without seams. Reading it from memory
// is much cheaper for the graphics card than computing noise for every pixel.
export function createNoiseTexture() {
  const values = new Float32Array(SIZE ** 3)
  addNoise(values, 4, 0.5)
  addNoise(values, 8, 0.3)
  addNoise(values, 16, 0.2)

  const data = new Uint8Array(values.length)
  values.forEach((value, i) => {
    const contrast = (value - 0.5) * 1.9 + 0.5
    data[i] = Math.max(0, Math.min(1, contrast)) * 255
  })

  const texture = new THREE.Data3DTexture(data, SIZE, SIZE, SIZE)
  texture.format = THREE.RedFormat
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.wrapS = texture.wrapT = texture.wrapR = THREE.RepeatWrapping
  texture.unpackAlignment = 1
  texture.needsUpdate = true
  return texture
}

// Random values on a coarse grid, blended smoothly in between.
function addNoise(target: Float32Array, cells: number, strength: number) {
  const grid = Float32Array.from({ length: cells ** 3 }, Math.random)
  const at = (x: number, y: number, z: number) =>
    grid[(x % cells) + (y % cells) * cells + (z % cells) * cells * cells]

  const steps = Array.from({ length: SIZE }, (_, i) => {
    const position = (i / SIZE) * cells
    const cell = Math.floor(position)
    const f = position - cell
    return { cell, blend: f * f * (3 - 2 * f) }
  })

  let index = 0
  for (const { cell: z, blend: fz } of steps) {
    for (const { cell: y, blend: fy } of steps) {
      for (const { cell: x, blend: fx } of steps) {
        const row = (dy: number, dz: number) => {
          const start = at(x, y + dy, z + dz)
          return start + (at(x + 1, y + dy, z + dz) - start) * fx
        }
        const near = row(0, 0) + (row(1, 0) - row(0, 0)) * fy
        const far = row(0, 1) + (row(1, 1) - row(0, 1)) * fy
        target[index++] += (near + (far - near) * fz) * strength
      }
    }
  }
}
