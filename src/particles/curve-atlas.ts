import { DataTexture, FloatType, NearestFilter, RGBAFormat, Vector3, type Curve } from 'three';

export function createCurveAtlas(curves: Curve<Vector3>[], width: number) {
  const data = new Float32Array(width * curves.length * 4);
  const point = new Vector3();
  curves.forEach((curve, row) => {
    for (let col = 0; col < width; col++) {
      curve.getPoint(col / (width - 1), point);
      const at = (row * width + col) * 4;
      data[at] = point.x;
      data[at + 1] = point.y;
      data[at + 2] = point.z;
    }
  });
  const atlas = new DataTexture(data, width, curves.length, RGBAFormat, FloatType);
  atlas.minFilter = NearestFilter;
  atlas.magFilter = NearestFilter;
  atlas.needsUpdate = true;
  return atlas;
}
