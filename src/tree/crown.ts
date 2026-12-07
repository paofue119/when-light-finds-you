import { CubicBezierCurve3, Vector3 } from 'three';
import { art } from '../config/art';
import { seededRandom, type LightPath } from './paths';

export function createCrown(): LightPath[] {
  const random = seededRandom(art.seed + 37);
  const paths: LightPath[] = [];
  const center = new Vector3(0, art.crown.y, 0);
  const top = center.clone().add(new Vector3(0, 0.78, 0));
  const bottom = center.clone().add(new Vector3(0, -0.66, 0));

  function facet(start: Vector3, end: Vector3, bow: Vector3, brightness: number, spine = false) {
    paths.push({
      curve: new CubicBezierCurve3(
        start,
        start.clone().lerp(end, 0.29).add(bow),
        start.clone().lerp(end, 0.71).add(bow),
        end,
      ),
      spread: spine ? 0.024 : 0.013,
      dust: spine ? 48 : 23,
      flow: spine ? 29 : 15,
      brightness,
      filament: spine ? 0.56 : 0.29,
      phase: random(),
      crown: true,
    });
  }

  for (let index = 0; index < 6; index++) {
    const angle = index * Math.PI / 3 + 0.04;
    const radial = new Vector3(Math.cos(angle), 0, Math.sin(angle));
    const shoulder = center.clone().addScaledVector(radial, 0.15);
    const upper = shoulder.clone().add(new Vector3(0, 0.15, 0));
    const lower = shoulder.clone().add(new Vector3(0, -0.14, 0));
    const ray = center.clone().addScaledVector(radial, index % 3 === 0 ? 0.72 : 0.49);
    ray.y += index % 2 ? 0.025 : -0.017;
    const bow = radial.clone().multiplyScalar(-0.016);
    facet(top, upper, bow, 0.76);
    facet(upper, ray, bow, 0.88);
    facet(ray, lower, bow, 0.84);
    facet(lower, bottom, bow, 0.71);
    facet(center, ray, new Vector3(0, 0.012, 0), 0.96, true);
  }
  facet(bottom, top, new Vector3(0.014, 0, 0), 1, true);
  return paths;
}
