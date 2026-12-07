import { ACESFilmicToneMapping, Color, MathUtils, Scene, Vector3, WebGLRenderer } from 'three';
import { setLens, viewingFrame, type ViewFrame } from '../camera/framing';
import { createOrbit } from '../camera/orbit';
import { type FilmLight } from '../cinematic/film';
import { art, palette, quality, type QualityName } from '../config/art';
import { createFilaments } from '../particles/filaments';
import { createStardust } from '../particles/stardust';
import { createVoyage } from '../particles/voyage';
import { createLightPipeline } from '../postprocessing/light';
import { createBranches } from '../tree/branches';
import { createCrown } from '../tree/crown';

export type GraphicsState = 'live' | 'restoring' | 'still';

function selectQuality(): { preset: QualityName; fixed: boolean } {
  const choice = new URLSearchParams(location.search).get('quality');
  if (choice === 'high' || choice === 'medium' || choice === 'low') return { preset: choice, fixed: true };
  const memory = (navigator as Navigator & { deviceMemory?: number }).deviceMemory;
  const constrained = (navigator.hardwareConcurrency > 0 && navigator.hardwareConcurrency <= 4)
    || (memory !== undefined && memory <= 4);
  const compact = matchMedia('(pointer: coarse), (max-width: 760px)').matches;
  const preset: QualityName = constrained ? 'low' : compact ? 'medium' : 'high';
  return { preset, fixed: false };
}

interface RenderFrame {
  at: number;
  delta: number;
  clock: number;
  light: FilmLight;
  view: ViewFrame;
  interactive: boolean;
}

export function createInstallation(surface: HTMLElement, canvas: HTMLCanvasElement, reducedMotion: MediaQueryList,
  onState: (state: GraphicsState) => void) {
  const context = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    depth: true,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!context) return null;

  const renderer = new WebGLRenderer({ canvas, context, alpha: false, antialias: false });
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = art.exposure;
  const scene = new Scene();
  scene.background = new Color(palette.space);
  const orbit = createOrbit(surface, reducedMotion);
  const pipeline = createLightPipeline(renderer, scene, orbit.camera);
  const paths = [...createBranches(), ...createCrown()];
  const filaments = createFilaments(paths);
  const chosen = selectQuality();
  let preset = chosen.preset;
  let dust = createStardust(paths, quality[preset]);
  let voyage = createVoyage(quality[preset]);
  scene.add(dust.points, filaments, voyage.points, voyage.silk);

  let sampleCount = 0;
  let sampleTime = 0;
  let slowSamples = 0;
  let contextLost = false;
  let ratio = 0;
  let width = 0;
  let height = 0;
  let finalView = viewingFrame(1, 1);
  let interactive = false;
  const lead = new Vector3();

  function resize() {
    width = Math.max(1, surface.clientWidth);
    height = Math.max(1, surface.clientHeight);
    const settings = quality[preset];
    ratio = Math.min(window.devicePixelRatio || 1, settings.pixelRatio);
    finalView = viewingFrame(width, height);
    orbit.layout(width, height, finalView);
    pipeline.resize(width, height, ratio, settings);
    dust.material.uniforms.uPixelRatio.value = ratio;
    voyage.material.uniforms.uPixelRatio.value = ratio;
    voyage.material.uniforms.uAspect.value = width / height;
    surface.dataset.quality = preset;
    surface.dataset.particles = String(dust.count);
  }

  function disposeParticles() {
    for (const object of [dust.points, voyage.points, voyage.silk]) {
      object.removeFromParent();
      object.geometry.dispose();
      object.material.dispose();
    }
    dust.atlas.dispose();
    voyage.atlas.dispose();
  }

  function trackFrames(seconds: number) {
    if (chosen.fixed || preset === 'low' || seconds <= 0 || seconds > 0.5) return;
    sampleTime += seconds;
    sampleCount++;
    if (sampleCount < 85) return;
    const fps = sampleCount / sampleTime;
    slowSamples = fps < (preset === 'high' ? 38 : 27) ? slowSamples + 1 : 0;
    sampleCount = 0;
    sampleTime = 0;
    if (slowSamples < 2) return;
    slowSamples = 0;
    preset = preset === 'high' ? 'medium' : 'low';
    disposeParticles();
    dust = createStardust(paths, quality[preset]);
    voyage = createVoyage(quality[preset]);
    scene.add(dust.points, voyage.points, voyage.silk);
    resize();
  }

  function layout() {
    if (surface.clientWidth !== width || surface.clientHeight !== height
      || Math.min(window.devicePixelRatio || 1, quality[preset].pixelRatio) !== ratio) resize();
    return { width, height, finalView };
  }

  function render(frame: RenderFrame) {
    if (contextLost) return;
    trackFrames(frame.delta);
    const { light, clock, view, at } = frame;
    const delta = Math.min(frame.delta, 0.05);
    if (interactive !== frame.interactive) {
      interactive = frame.interactive;
      orbit.setActive(interactive, width, height, finalView);
    }
    if (interactive) {
      orbit.update(delta, at);
    } else {
      orbit.camera.position.copy(view.eye);
      orbit.camera.lookAt(view.focus);
      setLens(orbit.camera, width, height, view);
    }

    const camera = orbit.camera;
    const focus = interactive ? orbit.distance() : view.eye.distanceTo(view.focus);
    const focalLength = height * ratio / (2 * Math.tan(MathUtils.degToRad(camera.fov / 2)));
    const grain = dust.material.uniforms;
    grain.uTime.value = clock;
    grain.uFocalDepth.value = focus;
    grain.uFocalLength.value = focalLength;
    grain.uFocus.value = light.focus;
    grain.uAmbient.value = light.ambient;
    grain.uGrowth.value = light.growth;
    grain.uCrown.value = light.crown;
    grain.uWave.value.set(light.waveY, light.wave);
    grain.uStarPeak.value = light.starPeak;

    const hair = filaments.material.uniforms;
    filaments.visible = light.growth > 0.08 || light.crown > 0.05;
    hair.uTime.value = clock;
    hair.uGrowth.value = light.growth;
    hair.uCrown.value = light.crown;
    hair.uWave.value.set(light.waveY, light.wave);
    hair.uStarPeak.value = light.starPeak;

    const transit = voyage.material.uniforms;
    voyage.points.visible = Math.max(light.guide, light.flight, light.convergence) > 0.002;
    voyage.silk.visible = light.convergence > 0.01;
    if (voyage.points.visible) {
      lead.copy(view.focus);
      lead.x += Math.sin(clock * 0.63) * 0.039;
      lead.y += Math.sin(clock * 0.83) * 0.037;
      transit.uTime.value = clock;
      transit.uCues.value.set(light.guide, light.flight, light.convergence, light.focus);
      transit.uGuide.value.copy(lead);
      if (view.velocity) transit.uVelocity.value.copy(view.velocity);
      else transit.uVelocity.value.set(0, 0, 0);
      transit.uFocalDepth.value = focus;
      transit.uFocalLength.value = focalLength;
      voyage.silk.material.uniforms.uTime.value = clock;
      voyage.silk.material.uniforms.uAlpha.value = light.convergence * 0.79;
    }
    renderer.toneMappingExposure = art.exposure * light.exposure;
    pipeline.render(delta);
  }

  function lose(event: Event) {
    event.preventDefault();
    contextLost = true;
    onState('restoring');
  }

  function restore() {
    contextLost = false;
    sampleCount = 0;
    sampleTime = 0;
    slowSamples = 0;
    resize();
    onState('live');
  }

  resize();
  renderer.compile(scene, orbit.camera);
  canvas.addEventListener('webglcontextlost', lose);
  canvas.addEventListener('webglcontextrestored', restore);
  return {
    layout, render, reset: orbit.reset,
    dispose() {
      canvas.removeEventListener('webglcontextlost', lose);
      canvas.removeEventListener('webglcontextrestored', restore);
      orbit.dispose();
      pipeline.dispose();
      disposeParticles();
      filaments.geometry.dispose();
      filaments.material.dispose();
      renderer.dispose();
    },
  };
}
