attribute vec4 aLight;
attribute vec4 aMotion;
attribute float aKind;
attribute vec2 aBirth;

uniform float uTime;
uniform float uFocalLength;
uniform float uFocalDepth;
uniform float uPixelRatio;
uniform float uFlowSpeed;
uniform float uTurbulence;
uniform float uAmbient;
uniform float uGrowth;
uniform float uCrown;
uniform vec2 uWave;
uniform float uStarPeak;
uniform float uFocus;

varying vec4 vLight;
varying vec2 vOptics;

const float TAU = 6.28318530718;

// Each component is independent of its own axis, so the field has zero divergence.
vec3 curlField(vec3 p, float t) {
  vec3 swell = sin(p.yzx * vec3(1.43, 1.14, 1.62) + t * vec3(0.59, -0.48, 0.36));
  vec3 eddies = cos(p.zxy * vec3(2.81, 2.32, 2.49) + t * vec3(-0.31, 0.38, 0.42));
  return 0.72 * swell + 0.28 * eddies;
}

vec3 attraction(vec3 anchor, float progress, float phase, float crown) {
  float remaining = 1.0 - progress;
  float angle = phase + remaining * (2.1 + aLight.y * 2.4);
  float radius = remaining * remaining * mix(4.4 + aLight.y * 2.1, 1.72, crown);
  vec3 inlet = vec3(cos(angle) * radius,
    sin(angle * 0.83 + aLight.y) * radius * 0.46,
    sin(angle) * radius + remaining * mix(2.8, 0.53, crown));
  vec3 eddy = curlField(anchor * 0.59, phase + progress * 2.8);
  return anchor + inlet + eddy * (sin(progress * TAU * 1.45) * remaining * mix(0.85, 0.28, crown));
}

void main() {
  float time = uTime * uFlowSpeed;
  float phase = aLight.w * TAU;
  float breath = 0.5 + 0.5 * sin(time * (0.55 + aLight.y * 1.1) + phase);
  float life = 0.66 + 0.34 * breath;
  float speed = 0.17 + aLight.y * 0.34;
  float energy = aLight.z;
  float flare = 0.0;
  vec3 p = position;
  float assembly = mix(uGrowth, uCrown, aBirth.y);
  if (aKind != 2.0 && assembly < 0.006) {
    vLight = vec4(0.0);
    vOptics = vec2(0.0);
    gl_PointSize = 1.0;
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }

  if (aKind == 1.0 || aKind == 5.0) {
    float t = fract(aMotion.y + time * aMotion.z);
    p = pathPoint(aMotion.x, t);
    float phaseAlong = phase + t * 7.0 - time * (0.48 + aLight.y * 0.49);
    p += aMotion.w * vec3(sin(phaseAlong), cos(phaseAlong * 0.82), sin(phaseAlong * 0.63 + 2.0));
    life *= smoothstep(0.0, 0.11, t) * (1.0 - smoothstep(0.84, 1.0, t));
    speed = clamp(abs(aMotion.z) * 6.5, 0.0, 1.0);
  } else {
    vec3 drift = curlField(p + phase * 0.18, time) * aMotion.w * uTurbulence;
    if (aKind == 6.0) {
      float orbit = fract(aMotion.y + time * aMotion.z);
      float excursion = sin(orbit * 3.14159265);
      drift += normalize(vec3(p.x + 0.01, -1.4, p.z)) * excursion * aMotion.w * 4.6;
      life *= smoothstep(0.0, 0.19, orbit) * (1.0 - smoothstep(0.78, 1.0, orbit));
    }
    p += drift;
  }

  if (aKind != 2.0 && assembly < 0.999) {
    float progress = smoothstep(max(0.02, aBirth.x - 0.22), min(0.99, aBirth.x + 0.17), assembly);
    float enter = smoothstep(max(0.002, aBirth.x - 0.38), aBirth.x - 0.07, assembly);
    p = attraction(p, progress, phase, aBirth.y);
    life *= enter * mix(0.29, 1.0, progress);
    energy *= mix(0.59, 1.0, progress);
  }

  float waveDistance = (p.y - uWave.x) * 1.32;
  float wave = exp(-waveDistance * waveDistance) * uWave.y * (1.0 - aBirth.y);
  if (aKind != 2.0) energy += wave * (0.14 + energy * 0.48) + aBirth.y * uStarPeak * energy * 0.41;
  float height = clamp((p.y + 4.7) / 10.6, 0.0, 1.0);
  float radial = clamp(length(p.xz) * 0.24, 0.0, 1.0);
  float weave = sin(dot(p, vec3(0.63, 0.81, 0.46)) - time * 0.11)
    * cos(dot(p, vec3(-0.57, 0.37, 0.63)) + phase * 0.13);
  float tint = 0.075 + aLight.y * 0.27 + height * 0.10 + radial * 0.07
    + energy * 0.28 + speed * 0.12 + breath * 0.075 + weave * 0.13 + wave * 0.115;

  vec4 view = modelViewMatrix * vec4(p, 1.0);
  float depth = -view.z;
  float blur = 0.0;
  float diameter = aLight.x;
  if (aKind == 2.0) {
    blur = smoothstep(2.4, 12.0, abs(depth - uFocalDepth)) * aMotion.x * uFocus;
    diameter *= 1.0 + blur * 1.5;
    energy *= (1.0 - blur * 0.58) * uAmbient / 0.77;
    tint *= 0.8;
  } else if (aKind == 3.0) {
    flare = aMotion.x * (0.75 + 0.25 * breath);
    tint += 0.10;
  } else if (aKind == 4.0 || aKind == 5.0) {
    tint = 0.60 + aLight.y * 0.28 + breath * 0.09;
  }
  if (aKind != 2.0 && uFocalDepth < 10.0) {
    blur = smoothstep(0.48, 4.6, abs(depth - uFocalDepth)) * uFocus * mix(0.66, 0.17, aBirth.y)
      * (1.0 - smoothstep(6.0, 10.0, uFocalDepth));
    diameter *= 1.0 + blur * 0.57;
    energy *= 1.0 - blur * 0.36;
  }

  gl_PointSize = clamp(diameter * uFocalLength / max(0.7, depth) + 0.8, 1.0, uPixelRatio * 56.0);
  gl_Position = projectionMatrix * view;
  vLight = vec4(clamp(tint, 0.0, 1.0), energy, life, flare);
  vOptics = vec2(blur, aLight.y);
}
