varying vec4 vLight;
varying vec2 vOptics;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  float r2 = dot(p, p);
  float edge = 1.0 - smoothstep(0.48, 1.0, r2);
  float core = exp(-r2 * mix(13.0, 4.5, vOptics.x));
  float aura = exp(-r2 * 3.8) * mix(0.21, 0.09, vOptics.x);
  float light = (core + aura) * edge;
  if (vLight.w > 0.01) {
    vec2 axis = abs(p);
    float ray = exp(-axis.x * 39.0 - axis.y * 2.9)
      + exp(-axis.y * 39.0 - axis.x * 4.1);
    light += ray * edge * vLight.w * 0.63;
  }

  vec3 color = aquamarine(vLight.x);
  float icyCore = core * smoothstep(0.59, 0.95, vLight.x) * 0.57;
  color = mix(color, uWhite, icyCore);
  gl_FragColor = vec4(color * vLight.y, light * vLight.z);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
