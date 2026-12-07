import { gsap } from 'gsap';
import { MathUtils, Spherical, Vector3 } from 'three';
import { art } from '../config/art';
import type { ViewFrame } from '../camera/framing';

export const duration = 40;
export const shots = [
  { start: 0, end: 4, title: 'Awakening' },
  { start: 4, end: 10, title: 'The Journey' },
  { start: 10, end: 16, title: 'Convergence' },
  { start: 16, end: 23, title: 'The Creation' },
  { start: 23, end: 27, title: 'The Star' },
  { start: 27, end: 34, title: 'The Revelation' },
  { start: 34, end: 40, title: 'For You' },
] as const;

export interface FilmLight {
  ambient: number;
  guide: number;
  flight: number;
  convergence: number;
  growth: number;
  crown: number;
  wave: number;
  waveY: number;
  starPeak: number;
  focus: number;
  exposure: number;
}

export const openingLight: FilmLight = {
  ambient: 0.28, guide: 0.75, flight: 0.025, convergence: 0, growth: 0, crown: 0,
  wave: 0, waveY: art.crown.y, starPeak: 0, focus: 0.9, exposure: 0.91,
};
export const viewingLight: FilmLight = {
  ambient: 0.77, guide: 0, flight: 0, convergence: 0, growth: 1, crown: 1,
  wave: 0, waveY: -5.6, starPeak: 0, focus: 0.94, exposure: 1,
};

export interface Dedication {
  wish: number;
  to: number;
  name: number;
  from: number;
}

type VectorTuple = [number, number, number];
type CameraMark = [time: number, eye: VectorTuple, focus: VectorTuple, fov: number];

const marks: CameraMark[] = [
  [0, [2.84, 1.00, 52.5], [1.66, 1.50, 41.7], 38],
  [2.2, [2.78, 1.03, 50.4], [1.61, 1.54, 40.2], 38],
  [4, [2.52, 1.31, 47.1], [1.19, 1.75, 36.7], 39],
  [5.85, [1.16, 1.95, 37.9], [-1.16, 1.53, 28.4], 45],
  [7.88, [-1.55, 1.50, 25.8], [-3.21, 0.02, 17.2], 48],
  [10, [-3.42, 0.03, 14.55], [-0.27, -1.08, 4.64], 45],
  [12.85, [-5.43, -0.46, 10.7], [0.62, -0.83, 2.7], 42],
  [16, [-5.45, -1.33, 6.44], [-0.72, -1.74, 0.37], 39],
  [18.8, [-4.44, -0.31, 4.79], [-0.45, -1.11, 0.38], 37],
  [21, [-3.37, 1.85, 4.28], [-0.21, 1.12, 0.05], 36],
  [23, [-2.22, 3.86, 3.87], [-0.06, 4.1, 0.05], 34],
  [24.65, [-1.48, 4.77, 3.24], [0, 5.12, 0.02], 31],
  [26, [-0.91, 5.40, 3.01], [0, 5.15, 0.00], 31],
  [27, [-0.07, 5.51, 3.76], [0, 4.88, 0.00], 34],
];

function vector(values: VectorTuple) {
  return new Vector3(...values);
}

type RailPoint = {
  time: number;
  channels: number[];
  slopes: number[];
};

// Monotone tangents keep the rail continuous when the dolly changes speed.
function buildRail(marks: CameraMark[]) {
  const rail: RailPoint[] = marks.map(([time, eye, focus, fov]) => (
    { time, channels: [...eye, ...focus, fov], slopes: [] }
  ));
  for (let index = 0; index < rail.length; index++) {
    const point = rail[index];
    const prior = rail[index - 1];
    const next = rail[index + 1];
    point.slopes = point.channels.map((value, dimension) => {
      if (!prior || !next) return 0;
      const incoming = (value - prior.channels[dimension]) / (point.time - prior.time);
      const outgoing = (next.channels[dimension] - value) / (next.time - point.time);
      return incoming * outgoing <= 0 ? 0 : 2 * incoming * outgoing / (incoming + outgoing);
    });
  }
  return rail;
}

function interpolate(rail: RailPoint[], time: number) {
  let index = 0;
  while (index < rail.length - 2 && time > rail[index + 1].time) index++;
  const start = rail[index];
  const end = rail[index + 1];
  const length = end.time - start.time;
  const a = MathUtils.clamp((time - start.time) / length, 0, 1);
  const a2 = a * a;
  const a3 = a2 * a;
  return start.channels.map((value, channel) =>
    (2 * a3 - 3 * a2 + 1) * value
      + (a3 - 2 * a2 + a) * length * start.slopes[channel]
      + (-2 * a3 + 3 * a2) * end.channels[channel]
      + (a3 - a2) * length * end.slopes[channel]);
}

export function openingFrame(width: number, height: number): ViewFrame {
  const [, eye, focus, fov] = marks[0];
  return {
    eye: vector(eye), focus: vector(focus), fov, shiftX: 0,
    shiftY: width / height < 1 ? 0.235 : 0.205,
  };
}

export function createFilm() {
  const light: FilmLight = { ...openingLight };
  const text: Dedication = { wish: 0, to: 0, name: 0, from: 0 };
  const timeline = gsap.timeline({ paused: true, defaults: { ease: 'sine.inOut' } });
  for (const shot of shots) timeline.addLabel(shot.title, shot.start);
  timeline
    .to(light, { guide: 1.05, ambient: 0.38, exposure: 0.98, focus: 0.15, duration: 3.95 }, 0)
    .to(light, { flight: 1, ambient: 0.63, duration: 1.8 }, 3.15)
    .to(light, { guide: 0.62, focus: 0.6, duration: 2.85 }, 4.0)
    .to(light, { guide: 0, duration: 2.75 }, 8.7)
    .to(light, { flight: 0, duration: 3.15 }, 8.8)
    .to(light, { convergence: 1, exposure: 0.93, duration: 2.25 }, 8.95)
    .to(light, { focus: 0.88, duration: 2.55 }, 12.3)
    .to(light, { growth: 1, duration: 7.35, ease: 'none' }, 15.6)
    .to(light, { convergence: 0, duration: 5.75 }, 15.0)
    .to(light, { crown: 1, duration: 2.62 }, 22.8)
    .to(light, { starPeak: 0.9, duration: 0.56 }, 24.95)
    .to(light, { starPeak: 0, duration: 2.65 }, 25.51)
    .to(light, { wave: 0.9, duration: 0.35 }, 25.55)
    .to(light, { waveY: -5.6, duration: 2.28, ease: 'none' }, 25.62)
    .to(light, { wave: 0, duration: 0.53 }, 27.5)
    .to(light, { ambient: 0.77, focus: 0.94, exposure: 1, duration: 6.4 }, 27.2)
    .to(text, { wish: 1, duration: 1.8 }, 34.0)
    .to(text, { to: 1, duration: 1.35 }, 35.05)
    .to(text, { name: 1, duration: 1.95 }, 35.7)
    .to(text, { from: 1, duration: 1.65 }, 37.45)
    .to(text, { from: 1, duration: 0.9 }, 39.10);

  let finalWidth = 0;
  let finalHeight = 0;
  let rail = buildRail(marks);
  const velocity = new Vector3();
  const frame: ViewFrame = { eye: new Vector3(), focus: new Vector3(), fov: 38, shiftX: 0, shiftY: 0, velocity };

  function camera(time: number, width: number, height: number, finalView: ViewFrame) {
    if (width !== finalWidth || height !== finalHeight) {
      finalWidth = width;
      finalHeight = height;
      const distance = finalView.eye.distanceTo(finalView.focus);
      function retreat(ratio: number, phi: number, theta: number, y: number): VectorTuple {
        const at = new Vector3().setFromSpherical(new Spherical(distance * ratio, phi, theta));
        at.y += y;
        return at.toArray();
      }
      rail = buildRail([
        ...marks,
        [29.45, retreat(0.53, 1.34, 0.49, 2.3), [0, 2.32, 0], 37],
        [31.9, retreat(0.96, 1.44, 0.65, 1.04), [0, 0.91, 0], 36.8],
        [34, retreat(1.0, 1.50, 0.42, art.camera.targetY), finalView.focus.toArray(), finalView.fov],
        [38, finalView.eye.toArray(), finalView.focus.toArray(), finalView.fov],
        [40, finalView.eye.toArray(), finalView.focus.toArray(), finalView.fov],
      ]);
    }
    const [x, y, z, tx, ty, tz, fov] = interpolate(rail, time);
    const [nx, ny, nz] = interpolate(rail, Math.min(duration, time + 0.025));
    velocity.set(nx - x, ny - y, nz - z).multiplyScalar(40).clampLength(0, 12);
    const reveal = MathUtils.smoothstep(time, 28.3, 34);
    const aspect = width / height;
    const initialHeight = aspect < 1 ? 0.235 : 0.205;
    const settle = 1 - MathUtils.smoothstep(time, 0, 3.85);
    const closeup = (MathUtils.smoothstep(time, 3.6, 5.2) - MathUtils.smoothstep(time, 27.1, 31.0));
    const star = MathUtils.smoothstep(time, 22.9, 24.3) - MathUtils.smoothstep(time, 27.15, 28.7);
    const baseFov = fov + closeup * MathUtils.clamp((0.62 - aspect) * 27, 0, 8);
    const starFov = MathUtils.radToDeg(2 * Math.atan(Math.tan(MathUtils.degToRad(13.9)) / aspect));
    frame.eye.set(x, y, z);
    frame.focus.set(tx, ty, tz);
    frame.fov = MathUtils.lerp(baseFov, Math.max(starFov, baseFov), star);
    frame.shiftX = finalView.shiftX * reveal;
    frame.shiftY = initialHeight * settle + finalView.shiftY * reveal;
    return frame;
  }

  return {
    light, text, camera,
    sample(time: number) { timeline.time(MathUtils.clamp(time, 0, duration), true); },
    dispose() { timeline.kill(); },
  };
}
