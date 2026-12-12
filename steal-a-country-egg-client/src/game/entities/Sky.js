// A clear blue sky all round, with soft white clouds standing still in it. In a storm (uStorm) thick
// dark clouds roll in and cover it, and lightning (uFlash) lights them up.

import * as THREE from 'three';

const fragment = /* glsl */ `
  varying vec3 vDir;
  uniform float uTime;
  uniform float uFog;      // 0 = clear, 1 = thick mist
  uniform vec3 uFogColor;
  uniform float uStorm;    // 0 = clear, 1 = dark storm clouds everywhere
  uniform float uFlash;    // lightning, 0..1
  uniform float uVoid;     // the final stage: 0 = normal sky, 1 = a dark sky full of purple storm clouds
  uniform float uNight;    // 0 = day, 1 = night: black and empty
  uniform float uSunset;   // 0 = none, 1 = a full sunset / sunrise glow
  uniform vec3 uSunDir;    // where the low sun is

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) {
    float v = 0.0, a = 0.5;
    for (int i = 0; i < 5; i++) { v += a * noise(p); p *= 2.05; a *= 0.5; }
    return v;
  }

  void main() {
    vec3 dir = normalize(vDir);
    float up = clamp(dir.y, 0.0, 1.0);
    vec3 horizon = vec3(0.72, 0.87, 1.0);
    vec3 zenith = vec3(0.20, 0.50, 0.92);
    vec3 color = mix(horizon, zenith, pow(up, 0.55));
    color = mix(color, mix(vec3(0.34, 0.36, 0.42), vec3(0.16, 0.17, 0.21), pow(up, 0.6)), uStorm);
    color = mix(color, mix(vec3(0.16, 0.08, 0.24), vec3(0.04, 0.02, 0.08), pow(up, 0.6)), uVoid);
    // sunset / sunrise: a burning orange horizon (brightest under the sun), pink above it and a deep
    // violet overhead
    vec3 sd = normalize(uSunDir);
    vec2 hz = normalize(dir.xz + vec2(1e-4)), sz = normalize(sd.xz + vec2(1e-4));
    float toward = pow(max(dot(hz, sz), 0.0), 3.0);
    vec3 sset = mix(vec3(1.0, 0.56, 0.24), vec3(0.98, 0.38, 0.5), smoothstep(0.02, 0.28, up));
    sset = mix(sset, vec3(0.24, 0.16, 0.46), smoothstep(0.22, 0.8, up));
    sset += vec3(1.0, 0.5, 0.12) * toward * (1.0 - smoothstep(0.0, 0.4, up)) * 0.75;
    color = mix(color, sset, uSunset);
    // night: deep blue, lighter at the horizon
    color = mix(color, mix(vec3(0.12, 0.16, 0.34), vec3(0.02, 0.03, 0.10), pow(up, 0.5)), uNight);

    if (dir.y > 0.01) {
      float churn = max(uStorm, uVoid);
      vec2 uv = dir.xz / (dir.y + 0.18) * 1.5 + vec2(uTime * 0.03 * churn, uTime * 0.01 * uVoid);
      float n = fbm(uv);
      float cloud = smoothstep(0.52 - 0.4 * churn, 0.78 - 0.3 * churn, n);
      // storm clouds: dark grey, with darker billows where they are thickest
      vec3 cloudColor = mix(vec3(1.0), mix(vec3(0.30, 0.31, 0.36), vec3(0.14, 0.14, 0.18), smoothstep(0.4, 0.8, n)), uStorm);
      // the final stage's clouds: dark, with deep purple billows and a violet glow at their edges
      vec3 voidCloud = mix(vec3(0.24, 0.12, 0.36), vec3(0.07, 0.03, 0.12), smoothstep(0.4, 0.8, n));
      voidCloud += vec3(0.35, 0.12, 0.55) * pow(1.0 - abs(n - 0.55) * 4.0, 3.0) * 0.35;
      cloudColor = mix(cloudColor, voidCloud, uVoid);
      cloudColor = mix(cloudColor, cloudColor * 0.2 + vec3(0.04, 0.05, 0.12), uNight); // moonlit clouds
      // at sunset the clouds catch the light: gold and orange underneath, rose and lilac higher up
      vec3 lit = mix(vec3(1.0, 0.66, 0.38), vec3(0.86, 0.5, 0.72), smoothstep(0.0, 0.5, up));
      cloudColor = mix(cloudColor, lit * (0.75 + 0.5 * toward), uSunset * 0.9);
      // night: little square stars that twinkle, and a big glowing moon over the track
      if (uNight > 0.0) {
        vec3 cell = floor(dir * 240.0);
        float h = fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
        float tw = 0.55 + 0.45 * sin(uTime * 2.3 + h * 90.0);
        color += vec3(1.0, 0.97, 0.9) * step(0.9965, h) * tw * smoothstep(0.04, 0.25, dir.y) * uNight;
        vec3 moonDir = normalize(vec3(-0.35, 0.5, -0.8));
        float md = dot(dir, moonDir);
        float disc = smoothstep(0.9975, 0.9979, md);
        float bite = smoothstep(0.9975, 0.9979, dot(dir, normalize(moonDir + vec3(0.03, 0.02, 0.0))));
        color += uNight * (vec3(1.0, 0.96, 0.82) * disc * (1.0 - bite * 0.85) + vec3(0.45, 0.55, 0.9) * pow(max(md, 0.0), 90.0) * 0.5);
      }
      color = mix(color, cloudColor, cloud * smoothstep(0.01, 0.14, dir.y));
    }
    // the big low sun of a sunset / sunrise, and its glow
    float sdot = dot(dir, sd);
    color += uSunset * (vec3(1.0, 0.86, 0.55) * smoothstep(0.9975, 0.9982, sdot) + vec3(1.0, 0.55, 0.2) * pow(max(sdot, 0.0), 40.0) * 0.7 + vec3(1.0, 0.4, 0.2) * pow(max(sdot, 0.0), 6.0) * 0.18);
    // night: the sky goes black, with nothing in it
    color = mix(color, vec3(0.0), uNight);
    color += uFlash * mix(vec3(0.55, 0.6, 0.75), vec3(0.6, 0.35, 0.9), uVoid) * (0.4 + 0.6 * up); // purple lightning in the final stage
    // the mist: a band of fog colour along the horizon, thicker when the fog is thicker,
    // so the fogged-out world melts into the sky instead of ending in a hard line
    float band = 1.0 - smoothstep(-0.02, 0.06 + 0.3 * uFog, dir.y);
    color = mix(color, uFogColor, band * uFog);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

export class Sky {
  constructor() {
    this.material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      uniforms: { uTime: { value: 0 }, uFog: { value: 0 }, uFogColor: { value: new THREE.Color() }, uStorm: { value: 0 }, uFlash: { value: 0 }, uVoid: { value: 0 }, uNight: { value: 0 }, uSunset: { value: 0 }, uSunDir: { value: new THREE.Vector3(-0.55, 0.1, -0.83) } },
      // z = w pins the dome to the far plane, so it never gets clipped when the
      // quality tier shortens camera.far below the sphere radius (that showed as black sky).
      vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }',
      fragmentShader: fragment,
    });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(2600, 32, 20), this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -10;
  }

  setFog(color, amount) {
    this.material.uniforms.uFogColor.value.copy(color);
    this.material.uniforms.uFog.value = amount;
  }

  setNight(k) {
    this.material.uniforms.uNight.value = k;
  }

  setSunset(k, dir) {
    this.material.uniforms.uSunset.value = k;
    if (dir) this.material.uniforms.uSunDir.value.copy(dir);
  }

  setVoid(k) {
    this.material.uniforms.uVoid.value = k;
  }

  setStorm(storm, flash) {
    this.material.uniforms.uStorm.value = storm;
    this.material.uniforms.uFlash.value = flash;
  }

  update(dt, cameraPosition) {
    this.material.uniforms.uTime.value += dt;
    this.mesh.position.copy(cameraPosition);
  }
}
