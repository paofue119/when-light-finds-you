import type { Curve, Vector3 } from 'three';

export interface LightPath {
  curve: Curve<Vector3>;
  spread: number;
  dust: number;
  flow: number;
  brightness: number;
  filament: number;
  phase: number;
  crown?: true;
}

export function seededRandom(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}
