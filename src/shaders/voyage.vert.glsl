attribute vec4 aLight;
attribute vec4 aTrajectory;
attribute float aKind;

uniform float uTime;
uniform vec4 uCues;
uniform vec3 uGuide;
uniform float uFocalLength;
uniform float uFocalDepth;
uniform float uPixelRatio;
uniform float uAspect;
uniform vec3 uVelocity;
uniform float uStreaks;

varying vec4 vLight;
varying vec4 vOptics;

const float TAU = 6.2831853;

void main() {
  vec3 p = position;
  vec3 velocity = vec3(0.0);
  float phase = aLight.w * TAU;
  float flicker = 0.77 + 0.23 * sin(uTime * (0.51 + aLight.z) + phase);
  float energy = aLight.y;
  float size = aLight.x;
  float alpha = 1.0;
  float color = 0.31 + aLight.z * 0.32;
  float flare = 0.0;
  float defocus = 0.0;
  float streak = 0.0;

  if (aKind == 0.0) {
    if (uCues.y < 0.009) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      return;
    }
    float flow = fract(aTrajectory.x + uTime * aTrajectory.w * 0.65);
    p = pathPoint(0.0, flow);
    float angle = aTrajectory.z + sin(flow * 6.4 - uTime * 0.21 + phase) * 0.41;
    float width = aTrajectory.y * (0.79 + 0.21 * cos(flow * 10.0 + phase));
    p += vec3(cos(angle) * width, sin(angle) * width * 0.86, 0.0);
    p.xy += vec2(sin(uTime * 0.65 + phase), cos(uTime * 0.47 + phase)) * 0.10;
    velocity = vec3(0.0, 0.0, -1.82);
    alpha = uCues.y * smoothstep(0.0, 0.07, flow) * (1.0 - smoothstep(0.86, 1.0, flow));
    color += uCues.y * (0.082 + aLight.y * 0.12);
    size *= mix(0.68, 1.18, uCues.y);
    streak = 0.78 * uStreaks * uCues.y;
  } else if (aKind == 1.0) {
    if (uCues.z < 0.004) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      gl_PointSize = 1.0;
      return;
    }
    float flow = fract(aTrajectory.x + uTime * aTrajectory.w);
    float row = aTrajectory.y;
    p = pathPoint(row, flow);
    vec3 tangent = pathPoint(row, min(1.0, flow + 0.018)) - pathPoint(row, max(0.0, flow - 0.018));
    vec3 side = normalize(vec3(-tangent.z, 0.0001, tangent.x));
    float fold = 6.5 * flow - uTime * 0.37 + aTrajectory.z * 2.7 + row * 1.31;
    float width = aTrajectory.z * (0.24 + sin(flow * 3.14159265) * 0.86);
    p += side * (width * sin(fold) + 0.086 * sin(phase + flow * 10.8));
    p.y += width * cos(fold) * 0.63 + sin(phase + uTime * 0.72) * 0.06;
    velocity = normalize(tangent) * aTrajectory.w * 16.0;
    alpha = uCues.z * smoothstep(0.0, 0.08, flow) * (1.0 - smoothstep(0.83, 1.0, flow));
    color += 0.12 + cos(fold) * 0.072 + aTrajectory.w * 0.5;
    streak = 0.40 * uStreaks;
  } else if (aKind == 2.0) {
    p += vec3(cos(uTime * 0.47 + phase), sin(uTime * 0.36 + phase), cos(uTime * 0.55 + phase)) * 0.16;
    alpha = uCues.x * 0.73;
    color *= 0.86;
  } else {
    p += uGuide;
    color = mix(0.68, 0.96, aLight.z);
    alpha = uCues.x;
    flare = aKind == 4.0 ? 0.86 : 0.0;
  }

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  float depth = -view.z;
  vec4 clip = projectionMatrix * view;
  if (aKind <= 2.0) {
    float separation = abs(depth - uFocalDepth);
    defocus = smoothstep(2.0, 15.2, separation) * (0.34 + aLight.z * 0.47) * uCues.w;
    size *= 1.0 + 1.65 * defocus;
    energy *= 1.0 - defocus * 0.57;
  } else {
    defocus = uCues.w * 0.49;
    size *= 1.0 + 0.45 * defocus;
  }

  vec2 axis = vec2(1.0, 0.0);
  float elongation = 1.0;
  if (streak > 0.02 && depth > 0.65) {
    vec4 back = projectionMatrix * modelViewMatrix * vec4(p - (velocity - uVelocity) * 0.065, 1.0);
    vec2 slip = (clip.xy / clip.w - back.xy / max(0.2, back.w)) * vec2(uAspect, 1.0);
    elongation += clamp(length(slip) * 40.0, 0.0, 5.2) * streak;
    axis = normalize(slip + vec2(0.00008, 0.0));
  }
  gl_Position = clip;
  gl_PointSize = clamp((size * uFocalLength / max(0.45, depth) + 0.84) * elongation,
    1.0, uPixelRatio * 56.0);
  vOptics = vec4(axis, elongation, defocus);
  vLight = vec4(color, energy, alpha * flicker, flare);
}
