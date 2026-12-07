import { Color } from 'three';

export const palette = {
  space: '#030607',
  deep: '#073D40',
  jade: '#168F90',
  aurora: '#48DCC1',
  ice: '#9AF5F0',
  white: '#E8FFFC',
} as const;

export function lightColors() {
  return {
    uDeep: { value: new Color(palette.deep) },
    uJade: { value: new Color(palette.jade) },
    uAurora: { value: new Color(palette.aurora) },
    uIce: { value: new Color(palette.ice) },
    uWhite: { value: new Color(palette.white) },
  };
}

export const art = {
  seed: 5122026,
  flow: {
    speed: 1,
    turbulence: 1,
    pathSamples: 40,
  },
  exposure: 0.94,
  bloom: {
    strength: 0.28,
    radius: 0.27,
    threshold: 0.79,
  },
  camera: {
    fieldOfView: 36,
    subjectHeight: 10.9,
    subjectWidth: 7.9,
    targetY: 0.67,
    homeAzimuth: 0.26,
    homePolar: 1.53,
    autoOrbitSpeed: 0.16,
  },
  crown: {
    y: 5.18,
  },
} as const;

export const quality = {
  high: { density: 1, depthCount: 640, pixelRatio: 1.65, bloom: 1 },
  medium: { density: 0.68, depthCount: 410, pixelRatio: 1.45, bloom: 0.68 },
  low: { density: 0.42, depthCount: 235, pixelRatio: 1.05, bloom: 0 },
} as const;

export type QualityName = keyof typeof quality;
export type QualitySettings = (typeof quality)[QualityName];
