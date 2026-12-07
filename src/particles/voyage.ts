import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute,
  Points, ShaderMaterial, Vector2, Vector3, Vector4,
} from 'three';
import { art, lightColors, type QualitySettings } from '../config/art';
import pathSampling from '../shaders/curve-atlas.glsl?raw';
import colors from '../shaders/palette.glsl?raw';
import vertexShader from '../shaders/voyage.vert.glsl?raw';
import fragmentShader from '../shaders/voyage.frag.glsl?raw';
import { seededRandom } from '../tree/paths';
import { createCurveAtlas } from './curve-atlas';
import { createFilaments } from './filaments';

const turn = Math.PI * 2;
const curve = (stations: number[][]) => new CatmullRomCurve3(stations.map(point => new Vector3(...point)));

const passage = curve([[3.0, 1.3, 65], [2.1, 1.45, 42], [-1.45, 1.0, 26], [-3.8, 0.15, 14], [0.5, -0.8, 3.5]]);
const channels = [
  [[-14, 3.3, 13.9], [-6.6, 1.85, 9.3], [-5.8, -1.8, 6.75], [-1.75, -1.15, 3.8], [2.64, 0.31, 1.6], [0.32, -0.18, -0.85]],
  [[11.9, 4.45, 13.5], [5.25, 3.72, 9.55], [3.75, 1.42, 6.35], [-1.45, -0.14, 3.55], [-1.42, 0.22, 1.22], [0.2, 1.07, -0.60]],
  [[6.1, -7.35, 12.3], [1.89, -4.07, 9.3], [1.98, -2.81, 6.9], [3, -2.05, 3.84], [-0.52, -2.31, 0.4], [-0.55, -1.60, -1.4]],
  [[-9.75, 6.4, 7.6], [-5.95, 3.38, 7.6], [-3.64, 2.5, 5.6], [0.25, 2.35, 2.45], [2.30, 1.48, 0.14], [0.3, 2.0, -1.1]],
  [[-11.55, -3.45, 3.81], [-5.25, -3.70, 6.05], [-1.52, -2.82, 5.43], [1.78, -3.19, 2.26], [3.9, -2.30, 0.4], [0.70, -1.82, -1.6]],
].map(curve);

export function createVoyage(settings: QualitySettings) {
  const random = seededRandom(art.seed + 911);
  const between = (min: number, max: number) => min + (max - min) * random();
  const orbitPaths = [passage, ...channels];
  const atlas = createCurveAtlas(orbitPaths, art.flow.pathSamples);
  const positions: number[] = [];
  const lights: number[] = [];
  const trajectories: number[] = [];
  const kinds: number[] = [];
  const flightCount = Math.round(6900 * settings.density);
  const convergingCount = Math.round(7300 * settings.density);

  function add(type: number, point: number[], diameter: number, energy: number, trajectory: number[]) {
    kinds.push(type);
    positions.push(...point);
    lights.push(diameter, energy, random(), random());
    trajectories.push(...trajectory);
  }

  for (let index = 0; index < flightCount; index++) {
    const t = (index + random()) / flightCount;
    const radius = 0.46 + Math.pow(random(), 0.74) * 15.2;
    const size = 0.018 + Math.pow(random(), 2.7) * 0.125;
    add(0, [0, 0, 0], size, between(0.12, 0.85), [t, radius, between(0, turn), between(0.014, 0.057)]);
  }

  for (let index = 0; index < convergingCount; index++) {
    const row = index % channels.length + 1;
    const spread = Math.pow(random(), 2.0);
    const size = 0.014 + Math.pow(random(), 2.5) * 0.091;
    add(1, [0, 0, 0], size, between(0.22, 1.07), [random(), row, spread, between(0.035, 0.120)]);
  }

  for (let index = 0; index < 460; index++) {
    const radius = 0.38 + Math.pow(random(), 0.73) * 9.6;
    const angle = between(0, turn);
    const point = [
      1.65 + radius * Math.cos(angle), 1.48 + radius * Math.sin(angle) * 0.77, between(32, 52),
    ];
    const diameter = 0.020 + Math.pow(random(), 3.4) * 0.13;
    add(2, point, diameter, between(0.17, 0.68), [0, 0, 0, 0]);
  }

  for (let ray = 0; ray < 6; ray++) {
    const angle = ray * turn / 6;
    const x = Math.cos(angle) * 0.118;
    const z = Math.sin(angle) * 0.109;
    const facet = [
      new Vector3(0, 0.172, 0), new Vector3(x * 0.21, 0.033, z * 0.21),
      new Vector3(x, 0, z), new Vector3(x * 0.19, -0.027, z * 0.19), new Vector3(0, -0.142, 0),
    ];
    for (let edge = 1; edge < facet.length; edge++) {
      for (let index = 0; index < 15; index++) {
        const point = facet[edge - 1].clone().lerp(facet[edge], (index + random()) / 15);
        point.x += between(-0.003, 0.003);
        point.y += between(-0.004, 0.004);
        add(3, point.toArray(), between(0.008, 0.021), between(0.42, 0.86), [0, 0, 0, 0]);
      }
    }
  }
  add(4, [0, 0, 0], 0.48, 0.94, [0, 0, 0, 0]);
  add(4, [0, 0, 0], 0.195, 2.50, [0, 0, 0, 0]);
  add(3, [0, 0, 0], 0.038, 3.2, [0, 0, 0, 0]);

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aLight', new Float32BufferAttribute(lights, 4));
  geometry.setAttribute('aTrajectory', new Float32BufferAttribute(trajectories, 4));
  geometry.setAttribute('aKind', new Float32BufferAttribute(kinds, 1));
  const material = new ShaderMaterial({
    vertexShader: pathSampling + vertexShader,
    fragmentShader: colors + fragmentShader,
    uniforms: {
      ...lightColors(),
      uPaths: { value: atlas },
      uPathSize: { value: new Vector2(art.flow.pathSamples, orbitPaths.length) },
      uTime: { value: 0 },
      uCues: { value: new Vector4() },
      uGuide: { value: new Vector3() },
      uFocalLength: { value: 1 },
      uFocalDepth: { value: 1 },
      uPixelRatio: { value: 1 },
      uAspect: { value: 1 },
      uVelocity: { value: new Vector3() },
      uStreaks: { value: settings.density > 0.5 ? 1 : 0.66 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;

  const woven = channels.flatMap((base, row) => Array.from({ length: 4 }, (_, layer) => {
    const phase = random();
    const path = new CatmullRomCurve3(Array.from({ length: 22 }, (_, index) => {
      const t = index / 21;
      const twist = Math.sin(t * Math.PI) * (0.19 + layer * 0.092);
      const point = base.getPoint(t);
      const tangent = base.getTangent(t);
      const side = new Vector3(tangent.z, 0, -tangent.x).normalize();
      point.y += twist * Math.cos(t * turn * 0.77 + phase * turn + row * 0.6);
      return point.addScaledVector(side, twist * Math.sin(t * turn * 1.02 + phase * turn));
    }));
    return { curve: path, phase, filament: between(0.21, 0.42), spread: 0, dust: 0, flow: 0, brightness: 1 };
  }));
  const silk = createFilaments(woven, 1.33);
  silk.frustumCulled = false;

  return { points, material, silk, atlas };
}
