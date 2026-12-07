uniform float uTime;
uniform float uFlowSpeed;
uniform float uGrowth;
uniform float uCrown;
uniform vec2 uWave;
uniform float uStarPeak;
uniform float uAlpha;
varying vec4 vRibbon;
varying vec2 vRhythm;
varying float vHeight;

void main() {
  float u = vRibbon.x;
  float taper = smoothstep(0.0, 0.14, u) * (1.0 - smoothstep(0.69, 1.0, u));
  float phase = vRhythm.x * 6.2831853;
  float current = 0.5 + 0.5 * cos(u * (10.0 + 6.0 * vRhythm.x) - uTime * uFlowSpeed * 1.65 + phase);
  float light = 0.39 + 0.61 * pow(current, 2.6);
  float veil = pow(max(0.0, 1.0 - abs(vRibbon.y)), 1.55);
  float birth = 0.19 + clamp((vHeight + 4.7) / 9.2, 0.0, 1.0) * 0.32 + u * 0.24 + vRhythm.x * 0.10;
  birth = mix(birth, 0.11 + u * 0.43 + vRhythm.x * 0.18, vRhythm.y);
  float growth = smoothstep(0.0, 0.17, mix(uGrowth, uCrown, vRhythm.y) - birth);
  float wave = (vHeight - uWave.x) * 1.38;
  light += exp(-wave * wave) * uWave.y * 0.71 + uStarPeak * vRhythm.y * 0.52;
  float tint = mix(0.26 + u * 0.22 + current * 0.20 + vRhythm.x * 0.12,
    0.74 + current * 0.23, vRhythm.y);
  gl_FragColor = vec4(aquamarine(tint), veil * taper * light * vRibbon.w * growth * uAlpha);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
