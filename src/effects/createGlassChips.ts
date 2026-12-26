import * as THREE from 'three'

const CHIP_COUNT = 34
const GRAVITY = 1500 // pixels per second squared
const LIFE = 1.6 // seconds

type Chip = {
  position: THREE.Vector3
  velocity: THREE.Vector2
  spin: THREE.Vector3
  size: number
}

// Small splinters that jump out of the glass and fall down.
export function createGlassChips() {
  const geometry = new THREE.BufferGeometry()
  const corners = new Float32Array([-0.5, -0.4, 0, 0.6, -0.2, 0, -0.1, 0.7, 0])
  geometry.setAttribute('position', new THREE.BufferAttribute(corners, 3))

  const material = new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    depthTest: false,
    side: THREE.DoubleSide,
    transparent: true,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, CHIP_COUNT)
  mesh.frustumCulled = false

  const pose = new THREE.Object3D()
  const color = new THREE.Color()
  let chips: Chip[] = []
  let age = LIFE

  function burst(x: number, y: number, unit: number) {
    age = 0
    chips = Array.from({ length: CHIP_COUNT }, () => {
      const angle = Math.random() * Math.PI * 2
      const speed = unit * (0.15 + Math.random() ** 2 * 1.1)
      return {
        position: new THREE.Vector3(x + Math.cos(angle) * unit * 0.03, y + Math.sin(angle) * unit * 0.03, 0),
        velocity: new THREE.Vector2(Math.cos(angle) * speed, Math.sin(angle) * speed + unit * 0.25),
        spin: new THREE.Vector3(Math.random(), Math.random(), Math.random()).multiplyScalar(14),
        size: unit * (0.004 + Math.random() ** 3 * 0.026),
      }
    })
  }

  function update(delta: number) {
    age += delta
    mesh.visible = age < LIFE
    if (!mesh.visible) return

    chips.forEach((chip, index) => {
      chip.velocity.y -= GRAVITY * delta
      chip.position.x += chip.velocity.x * delta
      chip.position.y += chip.velocity.y * delta

      pose.position.copy(chip.position)
      pose.rotation.set(chip.spin.x * age, chip.spin.y * age, chip.spin.z * age)
      pose.scale.setScalar(chip.size)
      pose.updateMatrix()
      mesh.setMatrixAt(index, pose.matrix)

      // A chip flashes only when it faces the light. Small, so it stays gentle.
      const facing = Math.abs(Math.cos(chip.spin.x * age) * Math.cos(chip.spin.y * age))
      const brightness = (0.08 + 0.75 * facing ** 8) * (1 - age / LIFE)
      mesh.setColorAt(index, color.setRGB(brightness * 0.85, brightness * 0.95, brightness))
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  function dispose() {
    geometry.dispose()
    material.dispose()
    mesh.dispose()
  }

  burst(0, 0, 0) // fills every slot, so the first real burst has nothing to set up
  update(0)
  return { object: mesh, burst, update, dispose }
}
