attribute vec3 aTangent;
attribute vec4 aRibbon;
attribute vec2 aRhythm;

uniform float uTime;
varying vec4 vRibbon;
varying vec2 vRhythm;
varying float vHeight;

void main() {
  float u = aRibbon.x;
  vec3 at = position;
  float tremor = sin(u * 5.0 + aRhythm.x * 6.2831853 - uTime * 0.59);
  at.y += tremor * sin(u * 3.14159265) * (1.0 - aRhythm.y) * 0.021;
  vec4 view = modelViewMatrix * vec4(at, 1.0);
  vec2 tangent = (mat3(modelViewMatrix) * aTangent).xy;
  vec2 perpendicular = vec2(-tangent.y, tangent.x) / max(length(tangent), 0.0001);
  view.xy += perpendicular * aRibbon.y * aRibbon.z;
  gl_Position = projectionMatrix * view;
  vRibbon = aRibbon;
  vRhythm = aRhythm;
  vHeight = at.y;
}
