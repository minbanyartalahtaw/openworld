import * as THREE from 'three'

// Same view and colors as the prototype (game.ts and tokens.ts), so Phase 2 starts from here.
const view = { fov: 19, yaw: Math.PI / 4, pitch: 0.74, distance: 58 }
const colors = {
  sky: '#8fcbe8', grass: '#a5d63f', plaster: '#fff0cf', roof: '#f0503f',
  sun: '#ffd3a0', dome: '#e4e3ff', earth: '#c9b98a'
}

function buildHouse(): THREE.Group {
  const walls = new THREE.Mesh(
    new THREE.BoxGeometry(4, 3, 4),
    new THREE.MeshStandardMaterial({ color: colors.plaster })
  )
  walls.position.y = 1.5
  const roof = new THREE.Mesh(
    new THREE.ConeGeometry(3.6, 2.4, 4),
    new THREE.MeshStandardMaterial({ color: colors.roof, flatShading: true })
  )
  roof.position.y = 4.2
  roof.rotation.y = Math.PI / 4
  return new THREE.Group().add(walls, roof)
}

/** Starts the scene. `onFrame` runs after every rendered frame. */
export function startScene(canvas: HTMLCanvasElement, onFrame?: () => void): void {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(colors.sky)

  const camera = new THREE.PerspectiveCamera(view.fov, 1, 8, 700)
  const flat = Math.cos(view.pitch) * view.distance
  camera.position.set(Math.sin(view.yaw) * flat, Math.sin(view.pitch) * view.distance, Math.cos(view.yaw) * flat)
  camera.lookAt(0, 1.5, 0)

  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(400, 400),
    new THREE.MeshStandardMaterial({ color: colors.grass })
  )
  grass.rotation.x = -Math.PI / 2
  const house = buildHouse()
  const sun = new THREE.DirectionalLight(colors.sun, 2.6)
  sun.position.set(-25, 24, 14)
  scene.add(grass, house, sun, new THREE.HemisphereLight(colors.dome, colors.earth, 2.2))

  const timer = new THREE.Timer()
  const render = (now: number): void => {
    timer.update(now)
    // The cap stops the house from jumping after a pause.
    house.rotation.y += Math.min(timer.getDelta(), 0.1) * 0.5
    renderer.render(scene, camera)
    onFrame?.()
  }

  const resize = (): void => {
    const { innerWidth: width, innerHeight: height } = window
    if (width === 0 || height === 0) return
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(width, height, false)
    camera.aspect = width / height
    camera.updateProjectionMatrix()
  }
  new ResizeObserver(resize).observe(canvas.parentElement ?? canvas)
  resize()

  const runWhenVisible = (): void => {
    void renderer.setAnimationLoop(document.hidden ? null : render)
  }
  document.addEventListener('visibilitychange', runWhenVisible)
  runWhenVisible()

  window.addEventListener('beforeunload', () => {
    void renderer.setAnimationLoop(null)
    scene.traverse((item) => {
      if (!(item instanceof THREE.Mesh)) return
      const mesh = item as THREE.Mesh<THREE.BufferGeometry, THREE.Material>
      mesh.geometry.dispose()
      mesh.material.dispose()
    })
    renderer.dispose()
  })
}
