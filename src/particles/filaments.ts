import { AdditiveBlending, BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector2, Vector3 } from 'three';
import { art, lightColors } from '../config/art';
import colors from '../shaders/palette.glsl?raw';
import vertexShader from '../shaders/filaments.vert.glsl?raw';
import fragmentShader from '../shaders/filaments.frag.glsl?raw';
import type { LightPath } from '../tree/paths';

export function createFilaments(paths: LightPath[], widthScale = 1) {
  const positions: number[] = [];
  const tangents: number[] = [];
  const ribbons: number[] = [];
  const rhythms: number[] = [];
  const indices: number[] = [];
  const point = new Vector3();
  const tangent = new Vector3();

  for (const path of paths) {
    if (path.filament < 0.058) continue;
    const segments = Math.max(10, Math.ceil(path.curve.getLength() * 9));
    const first = positions.length / 3;
    for (let index = 0; index <= segments; index++) {
      const t = index / segments;
      path.curve.getPoint(t, point);
      path.curve.getTangent(t, tangent);
      const width = widthScale * (path.crown ? 0.025 : 0.020 + path.filament * 0.036)
        * (0.52 + 0.48 * Math.sin(t * Math.PI));
      for (const side of [-1, 1]) {
        positions.push(point.x, point.y, point.z);
        tangents.push(tangent.x, tangent.y, tangent.z);
        ribbons.push(t, side, width, path.filament);
        rhythms.push(path.phase, path.crown ? 1 : 0);
      }
      if (index > 0) {
        const vertex = first + index * 2;
        indices.push(vertex - 2, vertex - 1, vertex, vertex, vertex - 1, vertex + 1);
      }
    }
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('aTangent', new Float32BufferAttribute(tangents, 3));
  geometry.setAttribute('aRibbon', new Float32BufferAttribute(ribbons, 4));
  geometry.setAttribute('aRhythm', new Float32BufferAttribute(rhythms, 2));
  geometry.setIndex(indices);
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader: colors + fragmentShader,
    uniforms: {
      ...lightColors(),
      uTime: { value: 0 },
      uFlowSpeed: { value: art.flow.speed },
      uGrowth: { value: 1 },
      uCrown: { value: 1 },
      uWave: { value: new Vector2(-5.6, 0) },
      uStarPeak: { value: 0 },
      uAlpha: { value: 1 },
    },
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    forceSinglePass: true,
  });
  return new Mesh(geometry, material);
}
