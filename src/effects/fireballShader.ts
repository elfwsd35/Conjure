export const fireballVertexShader = /* glsl */ `
  varying vec2 vPosition;

  void main() {
    vPosition = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

// The fire is a cloud of glowing gas. For every pixel we walk through that
// cloud from front to back and add up the light it gives off.
export const fireballFragmentShader = /* glsl */ `
  #define STEPS 36
  #define DEPTH 1.5

  varying vec2 vPosition; // (0, 0) is the center of the ball, its radius is about 1
  uniform mediump sampler3D uNoise;
  uniform float uTime;
  uniform float uPower; // 0 = off, 1 = fully lit
  uniform float uLean;  // bends the tail when the hand moves

  void main() {
    float height = max(vPosition.y, 0.0);
    float stepSize = 2.0 * DEPTH / float(STEPS);

    // A different start depth per pixel hides the steps.
    float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));

    vec3 light = vec3(0.0);
    float visible = 1.0; // how much still shines through

    for (int i = 0; i < STEPS; i++) {
      vec3 p = vec3(vPosition, DEPTH - (float(i) + jitter) * stepSize);
      p.x += uLean * height * height * 0.3;

      // Slow, large swirls push the fast, small ones around.
      float large = texture(uNoise, p * vec3(0.17, 0.12, 0.17) + vec3(0.0, -uTime * 0.21, uTime * 0.03)).r;
      vec3 swirl = p * vec3(0.42, 0.27, 0.42) + large * 0.42;
      float small = texture(uNoise, swirl + vec3(0.3, -uTime * 0.62, uTime * 0.05)).r;

      // A ball below, stretched into a narrowing tail above.
      float narrowing = 1.0 + height * 0.42;
      float r = length(vec3(p.xz * narrowing, p.y > 0.0 ? p.y * 0.4 : p.y));
      float turbulence = (large - 0.5) * 0.9 + (small - 0.5) * 0.85;
      float density = 0.98 - r + turbulence * (0.42 + height * 0.52);
      density -= smoothstep(1.7, 2.9, p.y); // burn out before the edge of the plane
      if (density <= 0.0) continue;

      // Bright veins where the small swirls meet, darker gas in between.
      float vein = pow(1.0 - abs(small * 2.0 - 1.0), 4.0);
      float heat = smoothstep(0.0, 0.75, density) * (0.3 + 0.95 * vein);
      heat *= 1.0 - 0.18 * height;

      vec3 glow = vec3(1.0, 0.13, 0.012) * heat * 7.0;
      glow += vec3(1.0, 0.42, 0.07) * heat * heat * heat * 17.0;

      // Clean blue burn only underneath, where the gas is thin.
      float under = smoothstep(0.0, -1.0, p.y) * (1.0 - smoothstep(0.0, 0.3, density));
      glow = mix(glow, vec3(0.04, 0.2, 1.0) * 2.0, under * 0.85);

      float blocked = 1.0 - exp(-smoothstep(0.0, 0.5, density) * 5.0 * stepSize);
      light += visible * blocked * glow;
      visible *= 1.0 - blocked;
      if (visible < 0.02) break;
    }

    gl_FragColor = vec4(light, 1.0 - visible) * uPower;
  }
`
