import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { art } from '../config/art';
import { setLens, type ViewFrame } from './framing';

export function createOrbit(surface: HTMLElement, reducedMotion: MediaQueryList) {
  const framing = art.camera;
  const camera = new PerspectiveCamera(framing.fieldOfView, 1, 0.18, 125);
  const target = new Vector3(0, framing.targetY, 0);
  const home = new Spherical(22, framing.homePolar, framing.homeAzimuth);
  camera.position.setFromSpherical(home).add(target);
  const controls = new OrbitControls(camera, surface);
  controls.target.copy(target);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.minPolarAngle = 0.91;
  controls.maxPolarAngle = 2.09;
  controls.rotateSpeed = 0.51;
  controls.zoomSpeed = 0.65;
  controls.update();
  controls.enabled = false;

  let pointerActive = false;
  let lastAction = -8000;
  controls.addEventListener('start', () => {
    pointerActive = true;
    controls.autoRotate = false;
  });
  controls.addEventListener('end', () => {
    pointerActive = false;
    lastAction = performance.now();
  });

  const current = new Spherical();
  const offset = new Vector3();

  function read() {
    return current.setFromVector3(offset.subVectors(camera.position, target));
  }

  function apply(view: Spherical) {
    controls.autoRotate = false;
    controls.enableDamping = false;
    controls.update();
    camera.position.setFromSpherical(view).add(target);
    controls.update();
    controls.enableDamping = true;
  }

  function reset() {
    if (!controls.enabled) return;
    lastAction = performance.now();
    apply(home);
  }

  function keydown(event: KeyboardEvent) {
    if (!controls.enabled) return;
    const view = read();
    switch (event.key) {
      case 'ArrowLeft': view.theta -= 0.16; break;
      case 'ArrowRight': view.theta += 0.16; break;
      case 'ArrowUp': view.phi -= 0.12; break;
      case 'ArrowDown': view.phi += 0.12; break;
      case '+':
      case '=': view.radius *= 0.91; break;
      case '-': view.radius *= 1.10; break;
      case 'Home': view.copy(home); break;
      default: return;
    }
    event.preventDefault();
    lastAction = performance.now();
    apply(view);
  }
  surface.addEventListener('keydown', keydown);

  function layout(width: number, height: number, frame: ViewFrame) {
    const view = read();
    const zoom = view.radius / home.radius;
    const compact = width <= 760 && height >= 520;
    home.setFromVector3(offset.subVectors(frame.eye, frame.focus));
    controls.minDistance = home.radius * (compact ? height < 690 ? 0.90 : 0.85 : 0.69);
    controls.maxDistance = home.radius * 1.64;
    if (controls.enabled) {
      setLens(camera, width, height, frame);
      view.radius = home.radius * zoom;
      apply(view);
    }
  }

  function setActive(active: boolean, width: number, height: number, frame: ViewFrame) {
    controls.enabled = active;
    controls.autoRotate = false;
    pointerActive = false;
    if (active) {
      setLens(camera, width, height, frame);
      reset();
    }
  }

  function update(delta: number, now: number) {
    const idle = MathUtils.clamp((now - lastAction - 3800) / 1300, 0, 1);
    controls.autoRotate = !reducedMotion.matches && !pointerActive && idle > 0;
    controls.autoRotateSpeed = framing.autoOrbitSpeed * idle * idle;
    controls.dampingFactor = 1 - Math.exp(-5.4 * Math.max(delta, 1 / 120));
    controls.update(delta);
  }

  return {
    camera,
    reset,
    layout,
    setActive,
    update,
    distance: () => camera.position.distanceTo(target),
    dispose() {
      surface.removeEventListener('keydown', keydown);
      controls.dispose();
    },
  };
}
