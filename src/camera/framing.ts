import { MathUtils, PerspectiveCamera, Spherical, Vector3 } from 'three';
import { art } from '../config/art';

export interface ViewFrame {
  eye: Vector3;
  focus: Vector3;
  fov: number;
  shiftX: number;
  shiftY: number;
  velocity?: Vector3;
}

export function viewingFrame(width: number, height: number): ViewFrame {
  const framing = art.camera;
  const portrait = width <= 760 && height >= 520;
  const short = portrait && height < 690;
  const aspect = width / height;
  const halfFov = Math.tan(MathUtils.degToRad(framing.fieldOfView / 2));
  const fitHeight = framing.subjectHeight / (2 * halfFov * (short ? 0.48 : portrait ? 0.55 : 0.77));
  const fitWidth = framing.subjectWidth / (2 * halfFov * aspect * (portrait ? 0.83 : 0.46));
  const radius = Math.max(fitHeight, fitWidth);
  const focus = new Vector3(0, framing.targetY, 0);
  const eye = new Vector3().setFromSpherical(new Spherical(radius, framing.homePolar, framing.homeAzimuth)).add(focus);
  return {
    eye, focus, fov: framing.fieldOfView,
    shiftX: portrait ? 0 : -0.174,
    shiftY: short ? 0.135 : portrait ? 0.112 : 0.015,
  };
}

export function setLens(camera: PerspectiveCamera, width: number, height: number, frame: ViewFrame) {
  const x = width * frame.shiftX;
  const y = height * frame.shiftY;
  if (camera.view?.fullWidth === width && camera.view.fullHeight === height
    && camera.view.offsetX === x && camera.view.offsetY === y && camera.fov === frame.fov) return;
  camera.fov = frame.fov;
  camera.setViewOffset(width, height, x, y, width, height);
}
