export const RAY_COUNT = 19
export const HAIRLINE_COUNT = 46

// Runs once per hit. Works out which piece of glass every pixel belongs to and
// how far it is from the nearest crack.
export const shardMapFragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform vec2 uScreen;
  uniform vec2 uImpact;    // screen pixels
  uniform float uSmallest; // size of the crushed center, in pixels
  uniform float uRays[${RAY_COUNT}]; // angles of the long cracks
  uniform vec4 uHairlines[${HAIRLINE_COUNT}]; // start x, y and end x, y from the impact

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
  }

  // Straight pieces with small kinks, like real cracks.
  float kinks(float x, float id) {
    float cell = floor(x);
    return mix(hash(vec2(cell, id)), hash(vec2(cell + 1.0, id)), x - cell) - 0.5;
  }

  vec2 direction(float angle) {
    return vec2(cos(angle), sin(angle));
  }

  void main() {
    vec2 d = vUv * uScreen - uImpact;
    float radius = length(d);

    // Long cracks run outwards. Find the one on each side of this pixel.
    float left = 1e9;
    float right = 1e9;
    int leftRay = 0;
    int rightRay = 0;
    for (int i = 0; i < ${RAY_COUNT}; i++) {
      vec2 ray = direction(uRays[i]);
      float along = dot(d, ray);
      if (along < 0.0) continue;
      float id = float(i);
      float bend = kinks(along / 70.0, id) * min(along * 0.09, 13.0) + kinks(along / 17.0, id + 40.0) * min(along * 0.05, 2.6);
      float side = d.y * ray.x - d.x * ray.y + bend;
      if (side >= 0.0 && side < left) { left = side; leftRay = i; }
      if (side < 0.0 && -side < right) { right = -side; rightRay = i; }
    }

    vec2 leftDirection = direction(uRays[leftRay]);
    vec2 rightDirection = direction(uRays[rightRay]);
    float sector = float(leftRay);
    float edge = min(left, right);
    vec2 normal = left < right
      ? vec2(leftDirection.y, -leftDirection.x)
      : vec2(-rightDirection.y, rightDirection.x);

    // Short cracks connect two neighbors, closer together near the impact.
    float middle = atan(leftDirection.y + rightDirection.y, leftDirection.x + rightDirection.x);
    float piece = 0.0;
    for (int k = 0; k < 14; k++) {
      vec2 key = vec2(sector + 3.0, float(k) + 11.0);
      if (hash(key + 0.7) < 0.22) continue;
      vec2 across = direction(middle + (hash(key + 5.3) - 0.5) * 0.85);
      float along = dot(d, across);
      float sideways = dot(d, vec2(-across.y, across.x));
      float position = uSmallest * (exp((float(k) + hash(key) * 0.95 + 0.1) * 0.42) - 1.0);
      float gap = along + kinks(sideways / 24.0, key.x * 13.0 + key.y) * 3.0 - position;
      if (gap > 0.0) piece = float(k) + 1.0;
      if (abs(gap) < edge) {
        edge = abs(gap);
        normal = gap > 0.0 ? -across : across;
      }
    }

    // Hairlines end somewhere inside a piece without breaking it off.
    float hairline = 0.0;
    for (int i = 0; i < ${HAIRLINE_COUNT}; i++) {
      vec2 start = uHairlines[i].xy;
      vec2 path = uHairlines[i].zw - start;
      float along = clamp(dot(d - start, path) / dot(path, path), 0.0, 1.0);
      float pixels = along * length(path);
      vec2 aside = normalize(vec2(-path.y, path.x));
      vec2 onLine = start + path * along + aside * kinks(pixels / 21.0, float(i) + 90.0) * 5.0;
      float thin = 1.0 - smoothstep(0.2, 1.1, distance(d, onLine));
      hairline = max(hairline, thin * (1.0 - along * 0.85));
    }

    gl_FragColor = vec4(atan(normal.y, normal.x), edge, sector * 16.0 + piece, hairline);
  }
`

export const crackedGlassFragmentShader = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uPicture; // camera image with all other effects
  uniform sampler2D uShardMap;
  uniform vec2 uScreen;
  uniform vec2 uImpact;
  uniform float uSmallest;
  uniform float uReach; // how far the cracks have spread, in pixels
  uniform vec2 uShake;

  vec3 hash3(float n) {
    return fract(sin(vec3(n, n + 1.7, n + 4.1) * 12.9898) * 43758.5453);
  }

  void main() {
    vec2 pixel = vUv * uScreen;
    vec2 fromImpact = pixel - uImpact;
    float distance = length(fromImpact);

    vec4 map = texture2D(uShardMap, vUv);
    vec2 normal = vec2(cos(map.x), sin(map.x));
    float edge = map.y;
    vec3 random = hash3(map.z + 3.0);
    vec3 random2 = hash3(map.z + 91.0);

    // Pieces break one after another, not along a perfect circle.
    float reach = uReach * (0.8 + 0.4 * random2.x);
    float broken = 1.0 - smoothstep(reach * 0.9, reach + 1.0, distance);
    float near = exp(-distance / (0.3 * uScreen.y));

    // Each piece is tilted, and its cut edge bends the light even more.
    vec2 tilt = random.xy - 0.5;
    float bevel = exp(-edge / mix(1.5, 3.6, near * random.z));
    vec2 shift = tilt * mix(12.0, 62.0, near) + normal * bevel * 16.0;
    vec2 uv = (pixel + uShake + shift * broken) / uScreen;

    // Glass splits white light into colors, most of all at the edges.
    vec2 split = (tilt * 4.0 * near + normal * bevel * 5.0) * broken / uScreen;
    vec3 original = texture2D(uPicture, uv).rgb;
    vec3 color = vec3(texture2D(uPicture, uv + split).r, original.g, texture2D(uPicture, uv - split).b);

    // Tilted glass passes a little less light and carries a faint, moving sheen.
    float sheen = 0.5 + 0.5 * sin(dot(normalize(tilt + 0.001), fromImpact) / uScreen.y * 9.0 + random.z * 6.28);
    color *= mix(0.74, 1.06, random2.y) * mix(1.0, 0.9 + 0.2 * sheen, near);
    color += vec3(0.6, 0.72, 0.85) * sheen * sheen * random2.z * mix(0.006, 0.05, near);

    // Cut edges glitter in some places and nearly vanish in others.
    float lit = 0.5 + 0.5 * dot(normal, normalize(vec2(-0.45, 0.9)));
    float along = dot(pixel, vec2(normal.y, -normal.x));
    float glint = 0.5 + 0.5 * sin(along * 0.043 + random.x * 30.0) * sin(along * 0.0171 + random.y * 30.0);
    glint = mix(0.12, 1.0, glint * glint) * mix(0.55, 1.0, near);
    color *= 1.0 - bevel * 0.5 * (1.0 - lit);
    color += vec3(0.82, 0.94, 1.0) * bevel * lit * glint * 1.35;

    // The crack itself is a hair-thin dark gap next to the bright edge.
    float gap = 1.0 - smoothstep(0.1, mix(0.6, 1.2, near), edge);
    color *= 1.0 - gap * 0.75;
    color += vec3(0.8, 0.92, 1.0) * map.w * (0.16 + 0.3 * glint);

    // Around the impact the glass is crushed to white powder.
    float powder = exp(-distance / (uSmallest * 1.9));
    float grain = hash3(floor(pixel.x * 0.6) + floor(pixel.y * 0.6) * 57.0).x;
    color = mix(color, vec3(0.62, 0.7, 0.76) * (0.35 + 0.65 * random.z) * (0.75 + 0.5 * grain), powder * 0.8);
    float hole = smoothstep(uSmallest * (0.35 + 0.5 * random2.x) + 1.0, uSmallest * (0.35 + 0.5 * random2.x), distance);
    color = mix(color, vec3(0.004), hole);

    gl_FragColor = vec4(mix(original, color, broken), 1.0);
    #include <colorspace_fragment>
  }
`
