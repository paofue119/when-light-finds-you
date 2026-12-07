varying vec4 vLight;
varying vec4 vOptics;

void main() {
  vec2 p = (gl_PointCoord - 0.5) * 2.0;
  p.y *= -1.0;
  vec2 stroke = vec2(dot(p, vOptics.xy), dot(p, vec2(-vOptics.y, vOptics.x)));
  stroke.y *= vOptics.z;
  float r2 = dot(stroke, stroke);
  float falloff = 1.0 - smoothstep(0.42, 1.0, r2);
  float core = exp(-r2 * mix(15.0, 5.4, vOptics.w));
  float aura = exp(-r2 * 3.3) * 0.19;
  vec2 a = abs(p);
  float rays = exp(-a.x * 37.0 - a.y * 3.0) + exp(-a.y * 41.0 - a.x * 4.14);
  float flare = rays * vLight.w * (1.0 - smoothstep(0.58, 1.0, length(p))) * 0.51;
  vec3 color = aquamarine(vLight.x);
  color = mix(color, uWhite, vLight.w * core * 0.85);
  gl_FragColor = vec4(color * vLight.y, ((core + aura) * falloff + flare) * vLight.z);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
