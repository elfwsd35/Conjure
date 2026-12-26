export const compositeVertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`

// Puts the camera image and the effects together into the final picture.
export const compositeFragmentShader = /* glsl */ `
  // How much a burning fire changes the camera image. 0 turns each one off.
  #define HEAT_WAVES 0.15
  #define FIRELIGHT 0.35
  #define ROOM_DIMMING 0.35

  struct Light {
    vec2 position; // screen pixels
    float size;
    float power;
  };

  varying vec2 vUv;
  uniform sampler2D uVideo;
  uniform sampler2D uEffects;
  uniform vec2 uScreen;
  uniform vec2 uVideoScale; // crops the video like object-fit: cover
  uniform float uTime;
  uniform Light uLights[2];

  // Smaller and smaller copies of the effects image, added together: a glow.
  vec3 bloom(vec2 uv) {
    vec3 sum = vec3(0.0);
    for (int level = 2; level <= 6; level++) {
      float lod = float(level);
      vec2 offset = exp2(lod) / vec2(textureSize(uEffects, 0));
      vec3 blurred = textureLod(uEffects, uv, lod).rgb * 0.25;
      for (int i = 0; i < 8; i++) {
        float angle = float(i) * 0.7853982 + lod;
        vec2 tap = vec2(cos(angle), sin(angle)) * (i % 2 == 0 ? 0.75 : 1.4);
        blurred += textureLod(uEffects, uv + tap * offset, lod).rgb * 0.09375;
      }
      sum += blurred * (level < 4 ? 0.08 : 0.045);
    }
    return sum;
  }

  void main() {
    vec2 pixel = vUv * uScreen;

    // Hot air above the fire bends the image behind it.
    vec2 bend = vec2(0.0);
    vec3 firelight = vec3(0.0);
    for (int i = 0; i < 2; i++) {
      Light light = uLights[i];
      if (light.power < 0.01) continue;
      vec2 d = (pixel - light.position) / light.size;

      float hotAir = exp(-d.x * d.x * 4.0) * smoothstep(0.0, 0.9, d.y) * exp(-max(d.y - 1.0, 0.0) * 0.9);
      vec2 wave = vec2(sin(d.y * 11.0 - uTime * 9.0 + d.x * 4.0), cos(d.y * 8.0 - uTime * 7.0));
      bend += wave * hotAir * light.power * light.size * 0.022 * HEAT_WAVES;

      float flicker = 0.9 + 0.1 * sin(uTime * 7.3 + float(i) * 2.0) * sin(uTime * 4.1);
      firelight += vec3(1.0, 0.3, 0.06) * light.power * flicker * 4.2 / (1.0 + dot(d, d) * 3.0);
    }

    vec2 videoUv = ((pixel + bend) / uScreen - 0.5) * uVideoScale + 0.5;
    videoUv.x = 1.0 - videoUv.x; // mirror
    // Three.js does not convert video colors for custom shaders, so we do it here.
    vec3 video = sRGBTransferEOTF(texture2D(uVideo, videoUv)).rgb;

    // The camera looks normal until a fire burns. Then the room dims a little,
    // as if the camera adjusted to the bright flame.
    float dim = max(uLights[0].power, uLights[1].power);
    vec3 room = video * (1.0 - ROOM_DIMMING * dim);
    vec3 color = room + video * firelight * FIRELIGHT * 0.5;

    // Average four neighbors: smooths out the grain left by the fire shader.
    vec2 texel = 1.0 / vec2(textureSize(uEffects, 0));
    vec4 effects = vec4(0.0);
    for (int i = 0; i < 4; i++) {
      vec2 corner = vec2(i % 2 == 0 ? -1.0 : 1.0, i < 2 ? -1.0 : 1.0);
      effects += textureLod(uEffects, vUv + corner * 0.6 * texel, 0.0) * 0.25;
    }
    color *= 1.0 - effects.a;

    // Adds the light like film does: bright areas roll off instead of clipping.
    vec3 emitted = effects.rgb + bloom(vUv);
    color = 1.0 - (1.0 - clamp(color, 0.0, 1.0)) * exp(-emitted);

    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`
