import {
  AdditiveBlending, BufferGeometry, Float32BufferAttribute, MathUtils, Points, ShaderMaterial, Vector2, Vector3,
} from 'three';
import { art, lightColors, type QualitySettings } from '../config/art';
import pathSampling from '../shaders/curve-atlas.glsl?raw';
import colors from '../shaders/palette.glsl?raw';
import vertexShader from '../shaders/points.vert.glsl?raw';
import fragmentShader from '../shaders/points.frag.glsl?raw';
import { seededRandom, type LightPath } from '../tree/paths';
import { createCurveAtlas } from './curve-atlas';

const kind = {
  dust: 0,
  flow: 1,
  depth: 2,
  spark: 3,
  crown: 4,
  crownFlow: 5,
  drift: 6,
} as const;

const axis = new Vector3(0, 1, 0);
const center = new Vector3(0, art.crown.y, 0);
const turn = Math.PI * 2;
type Traits = [number, number, number, number];

export function createStardust(paths: LightPath[], settings: QualitySettings) {
  const atlas = createCurveAtlas(paths.map(path => path.curve), art.flow.pathSamples);
  const random = seededRandom(art.seed + 71);
  const between = (min: number, max: number) => min + (max - min) * random();
  const positions: number[] = [];
  const lights: number[] = [];
  const motions: number[] = [];
  const kinds: number[] = [];
  const births: number[] = [];
  const point = new Vector3();
  const tangent = new Vector3();
  const lateral = new Vector3();
  const normal = new Vector3();

  function add(point: Vector3, type: number, size: number, power: number, motion: Traits, along = 0.5, crown = false) {
    const variation = random();
    const phase = random();
    positions.push(point.x, point.y, point.z);
    lights.push(size, variation, power, phase);
    motions.push(...motion);
    kinds.push(type);
    const elevation = MathUtils.clamp((point.y + 4.7) / 9.2, 0, 1);
    const birth = crown ? 0.11 + along * 0.34 + phase * 0.17
      : 0.14 + elevation * 0.37 + along * 0.20 + variation * 0.15;
    births.push(birth, crown ? 1 : 0);
  }

  paths.forEach((path, index) => {
    const crown = path.crown === true;
    const dustCount = Math.round(path.dust * settings.density);
    const flowCount = Math.round(path.flow * settings.density);
    for (let i = 0; i < dustCount; i++) {
      const t = Math.pow(random(), 0.83);
      path.curve.getPoint(t, point);
      path.curve.getTangent(t, tangent);
      lateral.crossVectors(tangent, axis).normalize();
      normal.crossVectors(tangent, lateral).normalize();
      const width = path.spread * (0.24 + 0.76 * Math.sqrt(1 - t));
      const angle = random() * turn;
      const radius = width * Math.pow(random(), 0.71);
      point.addScaledVector(lateral, Math.cos(angle) * radius);
      point.addScaledVector(normal, Math.sin(angle) * radius * 1.05);
      const brightness = path.brightness * between(0.30, 1.13);
      const size = (crown ? 0.013 : 0.018) + Math.pow(random(), 3.3) * 0.052;
      add(point, crown ? kind.crown : kind.dust, size, brightness, [0, 0, 0, width * 0.42], t, crown);
    }

    for (let i = 0; i < flowCount; i++) {
      const start = (i + random()) / flowCount;
      path.curve.getPoint(start, point);
      const direction = index % 7 === 0 ? -1 : 1;
      const speed = between(0.035, 0.135) * (crown ? 0.65 : 1);
      const size = (crown ? 0.016 : 0.024) + Math.pow(random(), 2.7) * 0.057;
      add(point, crown ? kind.crownFlow : kind.flow, size, path.brightness * between(0.60, 1.3),
        [index, start, direction * speed, path.spread * between(0.10, 0.64)], start, crown);
    }

    if (!crown && index % 5 === 0) {
      path.curve.getPoint(between(0.57, 0.98), point);
      add(point, kind.spark, between(0.044, 0.10), between(0.69, 1.30), [0.16, 0, 0, 0.044]);
    }

    if (!crown && index % 3 === 0) {
      for (let i = 0; i < Math.ceil(5 * settings.density); i++) {
        path.curve.getPoint(between(0.75, 1.0), point);
        add(point, kind.drift, between(0.018, 0.051), between(0.23, 0.65),
          [0, random(), between(0.024, 0.071), between(0.09, 0.31)]);
      }
    }
  });

  for (let index = 0; index < settings.depthCount; index++) {
    const angle = random() * turn;
    const radius = between(4.7, 27);
    point.set(Math.cos(angle) * radius, between(-14, 14), Math.sin(angle) * radius);
    const bokeh = Math.pow(random(), 4.0);
    add(point, kind.depth, between(0.018, 0.085) + bokeh * 0.13, between(0.07, 0.53),
      [0.38 + bokeh * 0.62, 0, 0, between(0.15, 0.47)]);
  }

  add(center, kind.spark, 0.68, 0.83, [0.34, 0, 0, 0.0], 1, true);
  add(center, kind.spark, 0.33, 2.8, [0.85, 0, 0, 0.0], 1, true);
  add(center, kind.spark, 0.090, 3.6, [0.0, 0, 0, 0.0], 1, true);
  for (let index = 0; index < 85; index++) {
    point.copy(center).add(new Vector3(between(-0.16, 0.16), between(-0.19, 0.19), between(-0.16, 0.16)));
    add(point, kind.crown, between(0.015, 0.039), between(0.43, 1.14), [0, 0, 0, 0.04], 0.77, true);
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aLight', new Float32BufferAttribute(lights, 4));
  geometry.setAttribute('aMotion', new Float32BufferAttribute(motions, 4));
  geometry.setAttribute('aKind', new Float32BufferAttribute(kinds, 1));
  geometry.setAttribute('aBirth', new Float32BufferAttribute(births, 2));
  const material = new ShaderMaterial({
    vertexShader: pathSampling + vertexShader,
    fragmentShader: colors + fragmentShader,
    uniforms: {
      ...lightColors(),
      uTime: { value: 0 },
      uPaths: { value: atlas },
      uPathSize: { value: new Vector2(art.flow.pathSamples, paths.length) },
      uFocalLength: { value: 1 },
      uFocalDepth: { value: 20 },
      uFocus: { value: 1 },
      uPixelRatio: { value: 1 },
      uFlowSpeed: { value: art.flow.speed },
      uTurbulence: { value: art.flow.turbulence },
      uAmbient: { value: 0.77 },
      uGrowth: { value: 1 },
      uCrown: { value: 1 },
      uWave: { value: new Vector2(-5.6, 0) },
      uStarPeak: { value: 0 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return { points, material, atlas, count: kinds.length };
}
