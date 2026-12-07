uniform sampler2D uPaths;
uniform vec2 uPathSize;

vec3 pathPoint(float path, float progress) {
  float station = clamp(progress, 0.0, 1.0) * (uPathSize.x - 1.0);
  float row = (path + 0.5) / uPathSize.y;
  vec3 p = texture2D(uPaths, vec2((floor(station) + 0.5) / uPathSize.x, row)).xyz;
  vec3 q = texture2D(uPaths, vec2((ceil(station) + 0.5) / uPathSize.x, row)).xyz;
  return mix(p, q, fract(station));
}
