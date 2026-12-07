uniform vec3 uDeep;
uniform vec3 uJade;
uniform vec3 uAurora;
uniform vec3 uIce;
uniform vec3 uWhite;

vec3 aquamarine(float light) {
  vec3 color = mix(uDeep, uJade, smoothstep(0.02, 0.36, light));
  color = mix(color, uAurora, smoothstep(0.24, 0.65, light));
  color = mix(color, uIce, smoothstep(0.52, 0.90, light));
  return mix(color, uWhite, smoothstep(0.82, 1.0, light));
}
