// Night lights. While the world is built, every lamp, lantern and torch registers where its light is
// (addLamp), the Starting Place registers a round light round each of its pieces (addLightRing) and
// searchlights at the spawn (addSearchlights). When night falls (setNight, 0 = day .. 1 = night):
//  - the lamps and lanterns just show their coloured glass: no halo, no pool of light, nothing that
//    glares and hides the world from the player;
//  - a few real point lights follow the player, on the Starting Place's rings of light and the spawn;
//  - each piece in the Starting Place stands in a ring of light: a glowing curtain rising from the
//    ring on the ground and fading upward, with sparks drifting up inside it;
//  - at the spawn a pillar of golden light rises into the black sky and searchlight beams sweep round
//    it.
// By day all of it is hidden (the point lights stay in the scene at zero, so nothing recompiles at
// the change).

import * as THREE from 'three';

const LAMPS = [];
const RINGS = [];
const SPOTS = [];

// A lamp's light at (x, y, z). r: how far its pool reaches on the ground; size: its halo's size.
export function addLamp(x, y, z, color = '#ffc860', { r = 13, size = 1, ground = 0 } = {}) {
  LAMPS.push({ x, y, z, color: new THREE.Color(color), r, size, ground });
}

// A round light standing round a piece in the Starting Place.
export function addLightRing(x, z, r, color, { h = 18, inner = color } = {}) {
  RINGS.push({ x, z, r, color: new THREE.Color(color), inner: new THREE.Color(inner), h });
}

// Searchlights sweeping round a spot, and a pillar of light rising from it.
export function addSearchlights(x, z, { r = 9, colors = ['#ffe14a', '#ff5ad8', '#4ad8ff', '#7aff5a'] } = {}) {
  SPOTS.push({ x, z, r, colors: colors.map((c) => new THREE.Color(c)) });
}

let soft = null;
function softTexture() {
  if (soft) return soft;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.25, 'rgba(255,255,255,0.65)');
  grd.addColorStop(0.6, 'rgba(255,255,255,0.18)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  soft = new THREE.CanvasTexture(c);
  soft.colorSpace = THREE.SRGBColorSpace;
  return soft;
}

const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

// halos (and sparks): round soft dots of light, each its own size and colour, flickering
const HALO_VERT = /* glsl */ `
  attribute float size;
  attribute vec3 tint;
  attribute float rise;      // > 0: a spark that drifts up this far and starts again
  uniform float uTime, uScale, uK, uFar, uMaxPx;
  varying vec3 vC;
  varying float vA;
  void main() {
    vec3 p = position;
    float a = 1.0;
    if (rise > 0.0) {
      float ph = fract(uTime * 0.18 + fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453));
      p.y += ph * rise;
      a = sin(ph * 3.14159);
    }
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float fl = 0.86 + 0.14 * sin(uTime * 6.0 + position.x * 1.7 + position.z * 0.9) * sin(uTime * 2.3 + position.z);
    gl_PointSize = min(size * uScale * fl / max(1.0, -mv.z), uMaxPx); // never a screen-filling blob close up
    vC = tint;
    vA = uK * a * fl * (1.0 - smoothstep(uFar * 0.55, uFar, -mv.z)) * (0.35 + 0.65 * smoothstep(4.0, 26.0, -mv.z));
  }
`;
const HALO_FRAG = /* glsl */ `
  varying vec3 vC;
  varying float vA;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = pow(max(0.0, 1.0 - r), 2.4) + 0.6 * pow(max(0.0, 1.0 - r * 2.6), 2.0);
    gl_FragColor = vec4(vC * a * vA, 1.0);
    #include <colorspace_fragment>
  }
`;

// a curtain of light: brightest at the foot, fading upward, brighter at its edges, with soft streaks
const CURTAIN_VERT = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vN = normalize(mat3(modelMatrix) * normal);
    vV = normalize(cameraPosition - wp.xyz);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;
const CURTAIN_FRAG = /* glsl */ `
  uniform vec3 uColor, uColor2;
  uniform float uK, uI, uTime, uPower, uStreaks;
  varying vec2 vUv;
  varying vec3 vN, vV;
  void main() {
    float fade = pow(1.0 - vUv.y, uPower);
    float edge = 0.35 + 0.65 * pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 1.4);
    float streak = 0.72 + 0.28 * sin(vUv.x * 6.2831 * uStreaks + uTime * 1.6) * sin(vUv.x * 6.2831 * 7.0 - uTime * 0.9);
    vec3 c = mix(uColor2, uColor, vUv.y * 1.4);
    gl_FragColor = vec4(c * fade * edge * streak * uK * uI, 1.0);
    #include <colorspace_fragment>
  }
`;

export class NightLights {
  // lights: how many real point lights follow the player (fewer on weak devices)
  constructor(scene, { lights = 4 } = {}) {
    this.scene = scene;
    this.k = 0;
    this.time = 0;
    this.root = new THREE.Group();
    this.root.visible = false;
    scene.add(this.root);
    this.curtains = [];
    this.beams = [];

    // ---- halos round the lamps, and sparks rising in the rings
    const pos = [], tint = [], size = [], rise = [];
    const dot = (x, y, z, c, s, r = 0, k = 1) => { pos.push(x, y, z); tint.push(c.r * k, c.g * k, c.b * k); size.push(s); rise.push(r); };
    // (the lamps and lanterns get no halo: their coloured glass shows, but nothing glares in the player's eyes)
    for (const g of RINGS) {
      const n = Math.max(10, Math.round(g.r * 1.4));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + Math.sin(i * 7.1) * 0.2;
        const rr = g.r * (0.92 + 0.1 * Math.sin(i * 3.7));
        dot(g.x + Math.cos(a) * rr, 0.6 + (i % 3), g.z + Math.sin(a) * rr, i % 2 ? g.color : g.inner, 7, g.h * (0.7 + 0.3 * Math.sin(i * 1.3)), 1.4);
      }
    }
    for (const s of SPOTS) {
      for (let i = 0; i < 60; i++) {
        const a = i * 2.39996, rr = s.r * Math.sqrt((i + 0.5) / 60);
        dot(s.x + Math.cos(a) * rr, 0.5, s.z + Math.sin(a) * rr, s.colors[i % s.colors.length], 9, 70 + (i % 7) * 8, 1.6);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(tint, 3));
    geo.setAttribute('size', new THREE.Float32BufferAttribute(size, 1));
    geo.setAttribute('rise', new THREE.Float32BufferAttribute(rise, 1));
    this.haloMat = new THREE.ShaderMaterial({
      vertexShader: HALO_VERT, fragmentShader: HALO_FRAG, ...additive,
      uniforms: { uTime: { value: 0 }, uScale: { value: 600 }, uK: { value: 0 }, uFar: { value: 900 }, uMaxPx: { value: 90 } },
    });
    const halos = new THREE.Points(geo, this.haloMat);
    halos.frustumCulled = false;
    halos.renderOrder = 5;
    this.root.add(halos);

    // ---- pools of light on the ground under the lamps and inside the rings
    const pools = [...RINGS.map((g) => ({ x: g.x, y: 0, z: g.z, r: g.r * 1.3, c: g.inner, k: 0.22 })),
      ...SPOTS.map((s) => ({ x: s.x, y: 0, z: s.z, r: s.r * 3.2, c: s.colors[0], k: 0.6 }))];
    if (pools.length) {
      const poolGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
      this.poolMat = new THREE.MeshBasicMaterial({ map: softTexture(), ...additive, opacity: 0, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
      const inst = new THREE.InstancedMesh(poolGeo, this.poolMat, pools.length);
      const m = new THREE.Matrix4(), c = new THREE.Color();
      pools.forEach((p, i) => {
        m.makeScale(p.r * 2, 1, p.r * 2).setPosition(p.x, p.y + 0.22, p.z);
        inst.setMatrixAt(i, m);
        inst.setColorAt(i, c.copy(p.c).multiplyScalar(p.k));
      });
      inst.frustumCulled = false;
      inst.renderOrder = 3;
      this.root.add(inst);
    }

    // ---- the round curtains of light in the Starting Place
    const curtain = (r0, r1, h, c1, c2, power, streaks, strength = 0.8) => {
      const mat = new THREE.ShaderMaterial({
        vertexShader: CURTAIN_VERT, fragmentShader: CURTAIN_FRAG, ...additive, side: THREE.DoubleSide,
        uniforms: { uColor: { value: c1 }, uColor2: { value: c2 }, uK: { value: 0 }, uI: { value: strength }, uTime: { value: 0 }, uPower: { value: power }, uStreaks: { value: streaks } },
      });
      this.curtains.push(mat);
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, h, 64, 1, true).translate(0, h / 2, 0), mat);
      mesh.renderOrder = 4;
      return mesh;
    };
    for (const g of RINGS) {
      const m = curtain(g.r, g.r * 1.06, g.h, g.color, g.inner, 1.7, Math.max(6, Math.round(g.r / 2)));
      m.position.set(g.x, 0.1, g.z);
      this.root.add(m);
    }

    // ---- the spawn: a golden pillar rising into the sky, and searchlights sweeping round it
    for (const s of SPOTS) {
      const pillar = curtain(s.r, s.r * 1.5, 260, s.colors[0], new THREE.Color('#ffd86a'), 1.4, 10, 0.32);
      pillar.position.set(s.x, 0, s.z);
      this.root.add(pillar);
      const core = curtain(s.r * 0.3, s.r * 0.45, 320, new THREE.Color('#fff4c8'), new THREE.Color('#fff0b0'), 1.0, 4, 0.22);
      core.position.set(s.x, 0, s.z);
      this.root.add(core);
      const hub = new THREE.Group();
      hub.position.set(s.x, 1, s.z);
      s.colors.forEach((c, i) => {
        const arm = new THREE.Group();
        arm.rotation.y = (i / s.colors.length) * Math.PI * 2;
        const beam = curtain(1.4, 11, 420, c, c, 1.3, 3, 0.45);
        beam.rotation.z = 0.32 + (i % 2) * 0.12; // leaning out
        beam.position.x = s.r * 0.6;
        arm.add(beam);
        hub.add(arm);
      });
      this.root.add(hub);
      this.beams.push({ hub, speed: 0.22 });
    }

    // ---- the real lights that follow the player
    this.lights = [];
    for (let i = 0; i < lights; i++) {
      const l = new THREE.PointLight('#ffc860', 0, 30, 1.6);
      l.castShadow = false;
      this.scene.add(l);
      this.lights.push(l);
    }
    this.sources = [
      ...RINGS.map((g) => ({ x: g.x, y: 8, z: g.z, color: g.inner, reach: g.r * 2.4, power: 60 })),
      ...SPOTS.map((s) => ({ x: s.x, y: 10, z: s.z, color: s.colors[0], reach: 60, power: 140 })),
    ];
    this.pickT = 0;
    this.picked = [];
  }

  setNight(k) {
    this.k = k;
    this.root.visible = k > 0.01;
  }

  update(dt, camera, renderer, player) {
    this.time += dt;
    const k = this.k;
    if (!this.root.visible) { for (const l of this.lights) l.intensity = 0; return; }
    const h = renderer.getDrawingBufferSize(TMP).y;
    this.haloMat.uniforms.uScale.value = h / (2 * Math.tan((camera.fov * Math.PI) / 360));
    this.haloMat.uniforms.uTime.value = this.time;
    this.haloMat.uniforms.uK.value = k;
    this.haloMat.uniforms.uFar.value = camera.far * 0.8;
    if (this.poolMat) this.poolMat.opacity = k;
    this.haloMat.uniforms.uMaxPx.value = h * 0.065;
    for (const m of this.curtains) { m.uniforms.uK.value = k; m.uniforms.uTime.value = this.time; }
    for (const b of this.beams) b.hub.rotation.y += dt * b.speed;

    // every so often, put the real lights on the lamps nearest the player
    this.pickT -= dt;
    if (player && this.pickT <= 0) {
      this.pickT = 0.3;
      const d2 = (s) => (s.x - player.x) ** 2 + (s.z - player.z) ** 2;
      this.picked = this.sources.filter((s) => d2(s) < 200 * 200).sort((a, b) => d2(a) - d2(b)).slice(0, this.lights.length);
    }
    this.lights.forEach((l, i) => {
      const s = this.picked[i];
      if (!s) { l.intensity = 0; return; }
      l.position.set(s.x, s.y, s.z);
      l.color.copy(s.color);
      l.distance = s.reach;
      const fl = 0.92 + 0.08 * Math.sin(this.time * 7 + i * 2.1);
      // the nearest ones at full strength, the furthest of the picked ones softer (no popping)
      l.intensity = s.power * k * fl * (1 - (i / this.lights.length) * 0.4);
    });
  }
}
const TMP = new THREE.Vector2();
