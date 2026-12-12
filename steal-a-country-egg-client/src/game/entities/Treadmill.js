// The treadmill in front of every frame (outside it, beside the way in): stand on its belt and you run, gaining Strength every second. It has
// 6 levels (5 upgrades, from its own "Upgrade Treadmill" board by the gate); each level it grows
// bigger, takes on a new mix of colours, gains much more Strength a second, and gets more lamp posts
// round it. A ring of dark smoke swirls round it with lightning crackling inside in its colours (with
// a gap at the back where you step on), and a big screen on its console shows its level and what it
// gives.
//
// new Treadmill(scene, physics, plot) -> setLevel(n), update(dt, t, running), onBelt(x, z), facing

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { plotToWorld, formatMoney } from '../../shared/gameData.js';
import { glowTexture } from '../util/realistic.js';

export const MILL_MAX = 6;
// Strength a second on the belt at each level (the last levels are what the far stages need)
export const MILL_RATE = [0, 20, 400, 8_000, 150_000, 3_000_000, 60_000_000];
// the price of going from level n to n + 1 (index n)
export const MILL_PRICES = [0, 5_000, 150_000, 5_000_000, 150_000_000, 5_000_000_000];
// where it stands in the plot (plot units): out in front of the frame, off to the side of the way in
// (clear of the upgrade boards and their lamps), running away from the frame
const AT = { x: 40, z: -46 };
const DECK_H = 0.9; // a step up (you walk straight onto it)

// each level's mixed colours: frame, belt trim, glow, glow 2, smoke tint
const LOOKS = [
  null,
  { frame: ['#3a3e4a', '#5a5e6a'], trim: '#5ae04a', glow: ['#5ae04a', '#ffd23a'], smoke: '#2a2a32', bolt: ['#9aff6a', '#ffe14a'] },
  { frame: ['#1a3a8a', '#2a5ac8'], trim: '#5ac8ff', glow: ['#5ac8ff', '#ffffff', '#3a8af0'], smoke: '#1a2238', bolt: ['#5ae8ff', '#ffffff'] },
  { frame: ['#4a1a7a', '#7a2ab8'], trim: '#ff8ad8', glow: ['#d06af0', '#ff8ad8', '#5ae0ff'], smoke: '#241430', bolt: ['#ff6ad8', '#b06aff', '#5ae8ff'] },
  { frame: ['#5a1010', '#c8281e'], trim: '#ffc21a', glow: ['#ff8a1a', '#ffe14a', '#ff3a1a'], smoke: '#2a1410', bolt: ['#ff8a1a', '#ffe14a', '#ff3a3a'] },
  { frame: ['#2a2a3a', '#ff4a8a'], trim: '#ffd23a', glow: ['#ff4a8a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff'], smoke: '#1a1424', bolt: ['#ff4a8a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff'] },
  { frame: ['#0a0a1a', '#3a2ab0'], trim: '#5affe8', glow: ['#5affe8', '#ff5af0', '#ffd23a', '#ffffff'], smoke: '#0c0818', bolt: ['#5affe8', '#ff5af0', '#ffd23a', '#ffffff'] },
];
const GLOW_MAT = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
const ADD = { transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false };

// the belt: dark rubber with slats and fine grip grain
function beltTexture() {
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 256;
  const g = cv.getContext('2d');
  g.fillStyle = '#16161b'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 900; i++) {
    const v = 20 + Math.floor(Math.random() * 22);
    g.fillStyle = `rgb(${v},${v},${v + 4})`;
    g.fillRect(Math.random() * 64, Math.random() * 256, 1, 1);
  }
  for (let y = 0; y < 256; y += 16) {
    g.fillStyle = '#08080b'; g.fillRect(0, y, 64, 3);
    g.fillStyle = '#34343f'; g.fillRect(0, y + 3, 64, 1);
  }
  g.fillStyle = '#2a2a34'; g.fillRect(0, 0, 4, 256); g.fillRect(60, 0, 4, 256);
  const t = new THREE.CanvasTexture(cv);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

// a soft, lumpy cloud of smoke (many overlapping puffs), made once
let SMOKE_TEX = null;
function smokeTexture() {
  if (SMOKE_TEX) return SMOKE_TEX;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * 18;
    const x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, r = 16 + rnd() * 24;
    const v = Math.floor(190 + rnd() * 65);
    const gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${v},${v},${v},0.34)`);
    gr.addColorStop(0.6, `rgba(${v},${v},${v},0.14)`);
    gr.addColorStop(1, `rgba(${v},${v},${v},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  }
  SMOKE_TEX = new THREE.CanvasTexture(cv);
  SMOKE_TEX.colorSpace = THREE.SRGBColorSpace;
  return SMOKE_TEX;
}

// ---- lightning: each bolt is one mesh of crossed, soft-edged ribbons (two per segment)
const BOLT_SEGS = 26;
function boltMesh(mat) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(BOLT_SEGS * 8 * 3), uv = new Float32Array(BOLT_SEGS * 8 * 2), idx = [];
  for (let i = 0; i < BOLT_SEGS * 2; i++) {
    const o = i * 4;
    uv.set([0, 0.5, 1, 0.5, 0, 0.5, 1, 0.5], o * 2);
    idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
  }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.setDrawRange(0, 0);
  const m = new THREE.Mesh(g, mat);
  m.frustumCulled = false;
  m.visible = false;
  m.renderOrder = 6;
  return m;
}
const _d = new THREE.Vector3(), _u = new THREE.Vector3(), _v = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// segs: [x0, y0, z0, x1, y1, z1, width scale]
function writeBolt(mesh, segs, w) {
  const attr = mesh.geometry.attributes.position, pos = attr.array;
  let n = 0;
  for (const sg of segs) {
    if (n >= BOLT_SEGS) break;
    _d.set(sg[3] - sg[0], sg[4] - sg[1], sg[5] - sg[2]).normalize();
    _u.crossVectors(_d, UP);
    if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0);
    _u.normalize();
    _v.crossVectors(_d, _u).normalize();
    const ww = w * sg[6];
    for (let q = 0; q < 2; q++) {
      const p = q ? _v : _u, o = (n * 2 + q) * 12;
      pos[o] = sg[0] - p.x * ww; pos[o + 1] = sg[1] - p.y * ww; pos[o + 2] = sg[2] - p.z * ww;
      pos[o + 3] = sg[0] + p.x * ww; pos[o + 4] = sg[1] + p.y * ww; pos[o + 5] = sg[2] + p.z * ww;
      pos[o + 6] = sg[3] - p.x * ww; pos[o + 7] = sg[4] - p.y * ww; pos[o + 8] = sg[5] - p.z * ww;
      pos[o + 9] = sg[3] + p.x * ww; pos[o + 10] = sg[4] + p.y * ww; pos[o + 11] = sg[5] + p.z * ww;
    }
    n++;
  }
  attr.needsUpdate = true;
  mesh.geometry.setDrawRange(0, n * 12);
}
// a jagged path from a to b in n steps (pushed onto out), wildest in the middle
function jag(a, b, n, amp, out, w0, w1) {
  let px = a[0], py = a[1], pz = a[2];
  for (let i = 1; i <= n; i++) {
    const t = i / n, e = i === n ? 0 : amp * Math.sin(Math.PI * t);
    const x = a[0] + (b[0] - a[0]) * t + (Math.random() - 0.5) * 2 * e;
    const y = a[1] + (b[1] - a[1]) * t + (Math.random() - 0.5) * 1.2 * e;
    const z = a[2] + (b[2] - a[2]) * t + (Math.random() - 0.5) * 2 * e;
    out.push([px, py, pz, x, y, z, w0 + (w1 - w0) * t]);
    px = x; py = y; pz = z;
  }
  return out;
}

// ---- the whirling wall of smoke: an open ring of swirling black smoke and grey ash (with a gap at
// the back end, where you step on), drawn with noise that turns round and climbs as it goes
const VORTEX_VERT = /* glsl */`
  varying vec3 vPos; varying float vH;
  void main() { vPos = position; vH = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const VORTEX_FRAG = /* glsl */`
  uniform float uTime, uSpeed, uOp, uGap, uSeed;
  uniform vec3 uA, uB, uLit, uEdge;
  varying vec3 vPos; varying float vH;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y);
  }
  float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
  void main() {
    const float GAP = -1.5707963;
    float a = atan(vPos.z, vPos.x);
    float rel = mod(a - GAP, 6.2831853);            // 0 .. 2pi round from the gap (the seam hides in the gap)
    float d = min(rel, 6.2831853 - rel);
    float open = smoothstep(uGap, uGap + 0.45, d);
    float t = uTime * uSpeed;
    vec2 p = vec2(rel * 1.6 - t * 1.4 + vH * 2.2, vH * 2.6 - t * 0.7 + uSeed);
    vec2 q = vec2(fbm(p + uSeed), fbm(p * 1.3 - 3.0));
    float n = fbm(p + q * 1.6);
    float dens = smoothstep(0.24, 0.6, n);
    float fade = smoothstep(0.0, 0.1, vH) * (1.0 - smoothstep(0.45, 1.0, vH));
    float alpha = dens * fade * open * uOp;
    if (alpha < 0.01) discard;
    vec3 col = mix(uA, uB, smoothstep(0.45, 0.95, q.x + 0.25 * vH));
    col += uLit * dens * (0.5 + q.y);
    // the higher levels: glowing embers burning along the curling edges of the smoke
    col += uEdge * smoothstep(0.2, 0.34, n) * (1.0 - smoothstep(0.34, 0.5, n)) * (0.6 + q.y);
    gl_FragColor = vec4(col, alpha);
  }`;

export class Treadmill {
  constructor(scene, physics, plot) {
    this.scene = scene;
    this.physics = physics;
    this.plot = plot;
    this.root = new THREE.Group();
    const c = plotToWorld(plot, AT.x, AT.z);
    this.center = c;
    // the belt runs along the plot's local +x (toward the gate): that is the way you face on it
    const a = plotToWorld(plot, AT.x + 1, AT.z);
    this.dir = { x: a.x - c.x, z: a.z - c.z };
    const n = Math.hypot(this.dir.x, this.dir.z) || 1;
    this.dir.x /= n; this.dir.z /= n;
    this.facing = Math.atan2(this.dir.x, this.dir.z);
    this.root.position.set(c.x, 0, c.z);
    this.root.rotation.y = this.facing; // local +z = the running direction
    scene.add(this.root);
    this.level = 0;
    this.floor = 0;
    this.phys = [];
    this.t = Math.random() * 10;
    this.boltT = 1;
    this.screenKey = '';
    this.running = false;
  }

  // the height of the ground it stands on (it is outside the frame, so it stays on the plaza floor)
  setFloor(h) { this.floor = h; this.root.position.y = h; this.rebuildPhysics(); }

  get size() { const s = 1 + (this.level - 1) * 0.14; return { s, L: 18 * s, W: 8 * s }; }

  setLevel(level) {
    level = Math.max(1, Math.min(MILL_MAX, Math.floor(level) || 1));
    if (level === this.level) return;
    this.level = level;
    for (const o of [...this.root.children]) { this.root.remove(o); o.traverse?.((m) => { m.geometry?.dispose(); }); }
    const look = LOOKS[level];
    const { s, L, W } = this.size;
    const v = new Voxels(), glow = new Voxels();
    const [f1, f2] = look.frame;
    const dark = '#141419', rubber = '#1c1c22';
    const side = W / 2 + 0.75 * s; // the middle of the side platforms
    const hits = [], arcs = [];

    // ---- the chassis: a heavy base on chunky feet, wide side platforms with grip strips
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * (W / 2 + 0.9 * s), 0, sz * (L / 2 - 0.4 * s), 1.6 * s, 0.3, 1.6 * s, dark);
    v.box(0, 0.25, 0, W + 3 * s, DECK_H - 0.35, L + 2 * s, f1);
    for (const sx of [-1, 1]) {
      v.box(sx * side, DECK_H - 0.1, 0, 1.5 * s, 0.35 * s, L + 1.6 * s, f2);
      v.box(sx * side, DECK_H - 0.1 + 0.35 * s, 0, 1.1 * s, 0.07, L + 1.0 * s, rubber);
      // the glowing strip down each skirt, and the vents above it
      glow.box(sx * (W / 2 + 1.52 * s), 0.3, 0, 0.08, 0.2 * s, L + 1.7 * s, look.glow[0]);
      for (let z = -L / 2 + 2 * s; z < L / 2 - 1.5 * s; z += 2.2 * s) v.box(sx * (W / 2 + 1.52 * s), 0.55, z, 0.06, 0.16, 1.3 * s, dark);
      // the end caps at the back, in the trim colour
      v.box(sx * side, 0.1, -L / 2 - 0.7 * s, 1.5 * s, DECK_H + 0.2 * s, 0.9 * s, look.trim);
    }

    // ---- the motor hood at the front: a big rounded-off block with vents and a glowing badge
    const zH = L / 2 + 2.2 * s, hoodH = DECK_H + 1.4 * s;
    v.box(0, 0, zH, W + 3 * s, hoodH, 4 * s, f2);
    v.box(0, hoodH, zH + 0.3 * s, W + 2 * s, 0.5 * s, 3.2 * s, f1);
    v.box(0, hoodH + 0.5 * s, zH + 0.5 * s, W + 0.6 * s, 0.25 * s, 2.2 * s, f2);
    for (const sx of [-1, 1]) for (let k = 0; k < 4; k++) v.box(sx * (W / 2 + 1.51 * s), 0.4 + k * 0.32 * s, zH, 0.06, 0.14 * s, 2.8 * s, dark);
    glow.box(0, hoodH * 0.45, zH + 2 * s + 0.02, W * 0.7, 0.3 * s, 0.08, look.glow[0]);
    glow.box(0, hoodH * 0.45 - 0.5 * s, zH + 2 * s + 0.02, W * 0.4, 0.18 * s, 0.08, look.glow[1 % look.glow.length]);

    // ---- the console: two thick uprights, a front handlebar with buttons, side rails with foam grips
    const ch = 9 * s, zC = L / 2 + 2.6 * s;
    for (const sx of [-1, 1]) {
      v.box(sx * W * 0.42, hoodH, zC, 1.1 * s, ch - hoodH + DECK_H, 1.1 * s, f1);
      glow.box(sx * W * 0.42, hoodH + 0.6 * s, zC - 0.57 * s, 0.25 * s, ch - hoodH - 1.4 * s, 0.06, look.glow[(1 + (sx > 0 ? 1 : 0)) % look.glow.length]);
    }
    const barY = DECK_H + 4.2 * s;
    v.box(0, barY, zC - 0.2 * s, W * 0.84 + 1.1 * s, 0.55 * s, 0.7 * s, f2);
    for (let k = 0; k < 4; k++) glow.box((k - 1.5) * 0.9 * s, barY + 0.55 * s, zC - 0.2 * s, 0.5 * s, 0.14 * s, 0.4 * s, look.glow[k % look.glow.length]);
    for (const sx of [-1, 1]) {
      const x = sx * (W / 2 + 0.6 * s);
      v.box(x, DECK_H + 0.25 * s, L * 0.12, 0.45 * s, barY - DECK_H - 0.25 * s, 0.45 * s, f2);
      v.box(x, barY, (L * 0.12 + zC) / 2, 0.5 * s, 0.5 * s, zC - L * 0.12, look.trim);
      v.box(x, barY - 0.08 * s, L * 0.3, 0.7 * s, 0.66 * s, L * 0.16, rubber);
      v.box((x + sx * W * 0.42) / 2, barY, zC - 0.2 * s, Math.abs(x - sx * W * 0.42) + 0.5 * s, 0.5 * s, 0.5 * s, look.trim);
      hits.push([x, barY + 0.5 * s, L * 0.12]);
    }
    v.box(0, DECK_H + ch, zC, W * 1.1, 1.2 * s, 1.6 * s, f2);
    v.box(0, DECK_H + ch + 1.2 * s, zC, W * 0.8, 0.5 * s, 1.2 * s, f1);
    glow.box(0, DECK_H + ch + 1.7 * s, zC, W * 0.8, 0.22 * s, 1.22 * s, look.glow[1 % look.glow.length]);
    hits.push([0, DECK_H + ch + 1.9 * s, zC], [-W * 0.42, DECK_H + ch, zC], [W * 0.42, DECK_H + ch, zC]);
    arcs.push(
      [[-W / 2 - 0.6 * s, barY + 0.3 * s, L * 0.12], [W / 2 + 0.6 * s, barY + 0.3 * s, L * 0.12]], // across the belt between the rails
      [[-W * 0.42, DECK_H + ch, zC], [W * 0.42, DECK_H + ch, zC]], // across the console
      [[-side, DECK_H + 0.4 * s, -L / 2], [-side, DECK_H + 0.4 * s, L / 2]], // crawling down each side
      [[side, DECK_H + 0.4 * s, -L / 2], [side, DECK_H + 0.4 * s, L / 2]],
      [[-W / 2 - 0.6 * s, barY, L * 0.12], [-side, DECK_H + 0.4 * s, -L / 2]],
      [[W / 2 + 0.6 * s, barY, L * 0.12], [side, DECK_H + 0.4 * s, -L / 2]],
    );
    for (let k = 0; k < 3; k++) hits.push([(Math.random() - 0.5) * W * 0.6, DECK_H, (k - 1) * L * 0.3]);

    // ---- lamp posts round it: more with every level, and sturdier too (thicker, taller, a bigger
    // lantern), dressed in the treadmill's own colours: a stepped base, a pole striped in its two frame
    // colours, a collar and arm in its trim, the lantern in its glow colours (a glowing strip up the
    // pole from level 3)
    const posts = 2 + level * 2;
    const up = (level - 1) / (MILL_MAX - 1);
    const pt = (0.5 + 0.55 * up) * s, ph = (7 + 2.2 * up) * s, lamp = (1.0 + 0.6 * up) * s;
    for (let i = 0; i < posts; i++) {
      const sd = i % 2 ? 1 : -1;
      const k = Math.floor(i / 2) / Math.max(1, Math.ceil(posts / 2) - 1);
      const x = sd * (W / 2 + 5 * s), z = -L / 2 + k * L;
      const gc = look.glow[i % look.glow.length];
      // the base: two steps, a trim band between
      v.box(x, 0, z, pt * 3, 0.45 * s, pt * 3, f1);
      v.box(x, 0.45 * s, z, pt * 3.05, 0.14 * s, pt * 3.05, look.trim);
      v.box(x, 0.59 * s, z, pt * 2.2, 0.5 * s, pt * 2.2, f2);
      // the pole, in bands of its two colours
      const y0 = 1.09 * s, bands = 4, bh = (ph - y0) / bands;
      for (let n = 0; n < bands; n++) v.box(x, y0 + n * bh, z, pt, bh + 0.01, pt, n % 2 ? f1 : f2);
      if (level >= 3) for (const fz of [-1, 1]) glow.box(x, y0 + 0.3 * s, z + fz * (pt / 2 + 0.03), pt * 0.3, ph - y0 - 0.8 * s, 0.06, gc);
      // the collar and the arm reaching in over the belt side
      v.box(x, ph - 0.1 * s, z, pt * 1.6, 0.35 * s, pt * 1.6, look.trim);
      v.box(x - sd * 0.7 * s, ph + 0.15 * s, z, 1.6 * s + pt, 0.32 * s * (1 + up), 0.32 * s * (1 + up), look.trim);
      // the lantern hanging from it: a cap, the glowing light, a little base, a glowing tip on top
      const lx = x - sd * 1.35 * s;
      v.box(lx, ph + 0.15 * s + 0.32 * s * (1 + up), z, lamp * 1.35, 0.28 * s, lamp * 1.35, f1);
      glow.box(lx, ph + 0.15 * s - lamp, z, lamp, lamp, lamp, gc);
      v.box(lx, ph + 0.15 * s - lamp - 0.2 * s, z, lamp * 1.15, 0.2 * s, lamp * 1.15, f1);
      glow.box(lx, ph + 0.15 * s + 0.6 * s * (1 + up), z, 0.3 * s, 0.4 * s, 0.3 * s, look.glow[(i + 1) % look.glow.length]);
      hits.push([lx, ph + 0.9 * s, z]);
    }
    this.root.add(v.mesh({ flat: true }));
    this.root.add(glow.mesh({ flat: true, castShadow: false, material: GLOW_MAT() }));
    this.hits = hits;
    this.arcs = arcs;

    // ---- steel rollers at both ends of the belt
    const steel = new THREE.MeshStandardMaterial({ color: '#a8aeb8', metalness: 0.85, roughness: 0.28 });
    for (const z of [-L / 2, L / 2]) {
      const r = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, W + 0.3 * s, 20), steel);
      r.rotation.z = Math.PI / 2;
      r.position.set(0, DECK_H - 0.45, z);
      r.castShadow = true;
      this.root.add(r);
    }

    // ---- the moving belt
    this.beltTex = this.beltTex || beltTexture();
    this.beltTex.repeat.set(1, L / 4);
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(W, L), new THREE.MeshStandardMaterial({ map: this.beltTex, roughness: 0.85 }));
    belt.rotation.x = -Math.PI / 2;
    belt.position.y = DECK_H - 0.05;
    belt.receiveShadow = true;
    this.root.add(belt);

    // ---- the screen, facing back down the belt (at the runner)
    this.screenCv = this.screenCv || Object.assign(document.createElement('canvas'), { width: 512, height: 256 });
    this.screenTex = this.screenTex || new THREE.CanvasTexture(this.screenCv);
    this.screenTex.colorSpace = THREE.SRGBColorSpace;
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.95, W * 0.475), new THREE.MeshBasicMaterial({ map: this.screenTex, toneMapped: false, side: THREE.DoubleSide }));
    scr.position.set(0, DECK_H + ch - W * 0.26, zC - 0.85 * s);
    scr.rotation.y = Math.PI;
    this.root.add(scr);
    this.screenKey = '';

    // ---- the smoke: a whirlwind of black smoke and grey ash spiralling up round it, wider at the top
    this.smoke = [];
    this.smokeStep = -1;
    const R = Math.max(L, W) * 0.55 + 5 * s;
    const shades = ['#0a0a0c', '#5e5e62', '#1a1a1d', '#8a8a8e', '#2e2e32', '#0e0e10', '#6e6c6a'];
    // (up: 0 at level 1 .. 1 fully upgraded, set with the lamp posts above)
    const N = 32 + level * 4; // more smoke with every level
    for (let i = 0; i < N; i++) {
      const ash = i % 4 === 3; // small pale flakes of ash in among the smoke
      // from level 3 the flakes are glowing embers in its colours
      const c = new THREE.Color(ash ? (level >= 3 ? look.glow[i % look.glow.length] : '#b0aeaa') : shades[i % shades.length]);
      if (!ash) c.lerp(new THREE.Color(look.smoke), 0.35 * up);
      const sz = (ash ? 1.6 + Math.random() * 1.4 : 7 + Math.random() * 5) * s;
      const op = ash ? 0.8 : c.getHSL({}).l < 0.15 ? 0.9 : 0.75;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: ash ? glowTexture() : smokeTexture(), color: c, transparent: true, opacity: op, depthWrite: false, rotation: Math.random() * 6.28 }));
      sp.scale.setScalar(sz);
      sp.renderOrder = 2;
      this.root.add(sp);
      this.smoke.push({
        sp, a0: Math.random() * Math.PI * 2, h0: i / N, sz, op, ash,
        r: R * (0.85 + Math.random() * 0.25), rise: 0.09 + Math.random() * 0.05,
        speed: 0.9 + Math.random() * 0.5, spin: (Math.random() - 0.5) * 1.2,
        base: c.clone(), lit: 0, litC: new THREE.Color(),
      });
    }
    this.smokeTop = 16 * s * (1 + 0.6 * up);
    // the whirling smoke wall, growing with every upgrade: taller, faster, denser, tinted in the
    // level's colours, a 4th layer from level 4, and glowing embers along its edges from level 3
    this.vortex = [];
    this.lit = new THREE.Color(0, 0, 0);
    const layers = [[0.82, 10, 1.25, 1, 0], [1.0, 13, 1.0, 0.95, 3.7], [1.16, 8, 0.8, 0.85, 8.1]];
    if (level >= 4) layers.push([1.32, 6 + level, 0.65, 0.7, 12.3]);
    const smokeDark = new THREE.Color('#050506').lerp(new THREE.Color(look.smoke), up);
    const ashC = new THREE.Color('#77767a').lerp(new THREE.Color(look.glow[0]), 0.45 * up);
    const edge = level >= 3 ? new THREE.Color(look.glow[1 % look.glow.length]).multiplyScalar(0.35 + 0.65 * up) : new THREE.Color(0, 0, 0);
    for (const [rk, hk, speed, op, seed] of layers) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: VORTEX_VERT, fragmentShader: VORTEX_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uSpeed: { value: speed * (1 + 0.5 * up) }, uOp: { value: Math.min(1, op + 0.1 * up) }, uGap: { value: 0.42 }, uSeed: { value: seed },
          uA: { value: smokeDark }, uB: { value: ashC }, uLit: { value: this.lit }, uEdge: { value: edge } },
      });
      const r = R * rk, h = hk * s * (1 + 0.6 * up);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.08, r, h, 72, 1, true).translate(0, h / 2, 0), mat);
      m.renderOrder = 1;
      this.root.add(m);
      this.vortex.push(m);
    }
    this.R = R;

    // ---- the lightning: bolts that strike down out of the smoke onto it, and arcs that crackle through it
    this.bolts = [];
    for (let b = 0; b < 3; b++) {
      const col = new THREE.Color(look.bolt[b % look.bolt.length]);
      const glowM = new THREE.MeshBasicMaterial({ map: glowTexture(), color: col, ...ADD, side: THREE.DoubleSide, opacity: 0 });
      const coreM = new THREE.MeshBasicMaterial({ map: glowTexture(), color: col.clone().lerp(new THREE.Color('#ffffff'), 0.75), ...ADD, side: THREE.DoubleSide, opacity: 0 });
      const g1 = boltMesh(glowM), g2 = boltMesh(coreM);
      const fa = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, ...ADD, opacity: 0 }));
      const fb = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: col, ...ADD, opacity: 0 }));
      fa.scale.setScalar(9 * s); fb.scale.setScalar(20 * s);
      this.root.add(g1, g2, fa, fb);
      this.bolts.push({ glow: g1, core: g2, fa, fb, col, t: 0, life: 0, a: null, b: null, kind: 'strike', re: false });
    }
    this.root.position.y = this.floor;
    this.rebuildPhysics();
  }

  // a fresh jagged path for a bolt between its two ends (with forks for strikes)
  shapeBolt(b) {
    const s = this.size.s, segs = [];
    if (b.kind === 'strike') {
      jag(b.a, b.b, 12, 2.4 * s, segs, 1, 0.55);
      for (let k = 0; k < 2; k++) {
        const src = segs[3 + Math.floor(Math.random() * 6)];
        const st = [src[3], src[4], src[5]];
        const en = [st[0] + (Math.random() - 0.5) * 9 * s, Math.max(0.4, st[1] - (2 + Math.random() * 4) * s), st[2] + (Math.random() - 0.5) * 9 * s];
        jag(st, en, 5, 1 * s, segs, 0.5, 0.12);
      }
    } else {
      jag(b.a, b.b, 11, 1.2 * s, segs, 0.75, 0.75);
      const src = segs[2 + Math.floor(Math.random() * 7)];
      const st = [src[3], src[4], src[5]];
      jag(st, [st[0] + (Math.random() - 0.5) * 4 * s, st[1] + (Math.random() - 0.3) * 3 * s, st[2] + (Math.random() - 0.5) * 4 * s], 4, 0.6 * s, segs, 0.45, 0.1);
    }
    writeBolt(b.glow, segs, 1.3 * s);
    writeBolt(b.core, segs, 0.26 * s);
  }

  // the deck you stand on
  rebuildPhysics() {
    if (!this.physics || !this.level) return;
    this.physics.remove?.(this.phys);
    const { L, W, s } = this.size;
    const c = this.center;
    const hx = Math.abs(this.dir.x) > 0.5 ? (L + 2 * s) / 2 : (W + 3 * s) / 2;
    const hz = Math.abs(this.dir.x) > 0.5 ? (W + 3 * s) / 2 : (L + 2 * s) / 2;
    this.phys = [this.physics.addSurface(c.x - hx, c.x + hx, c.z - hz, c.z + hz, this.floor + DECK_H - 0.1)];
  }

  // Is (x, z) on the belt?
  onBelt(x, z, y) {
    if (!this.level) return false;
    const { L, W } = this.size;
    const dx = x - this.center.x, dz = z - this.center.z;
    const along = dx * this.dir.x + dz * this.dir.z, across = dx * this.dir.z - dz * this.dir.x;
    return Math.abs(along) < L / 2 && Math.abs(across) < W / 2 + 0.3 && (y == null || Math.abs(y - (this.floor + DECK_H)) < 1.6);
  }

  // The big screen: its level, what it gives a second, and the next upgrade's price.
  drawScreen(running, mult = 1) {
    const rate = MILL_RATE[this.level] * mult;
    const key = `${this.level}|${running}|${Math.round(rate)}|${Math.floor(this.t * 2) % 2}`;
    if (key === this.screenKey) return;
    this.screenKey = key;
    const g = this.screenCv.getContext('2d'), look = LOOKS[this.level];
    const grd = g.createLinearGradient(0, 0, 512, 256);
    grd.addColorStop(0, '#05060c'); grd.addColorStop(1, '#141028');
    g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
    g.strokeStyle = look.glow[0]; g.lineWidth = 10; g.strokeRect(5, 5, 502, 246);
    g.textAlign = 'center';
    g.font = '900 40px Fredoka, sans-serif';
    g.fillStyle = look.glow[1 % look.glow.length];
    g.fillText(`TREADMILL  LV ${this.level}${this.level >= MILL_MAX ? ' MAX' : ''}`, 256, 58, 400);
    g.font = '900 64px Fredoka, sans-serif';
    g.lineWidth = 8; g.strokeStyle = '#000';
    const txt = `+${formatMoney(rate).slice(1)} ⚡/s`;
    g.strokeText(txt, 256, 140, 400); g.fillStyle = '#8cff5a'; g.fillText(txt, 256, 140, 400);
    g.font = '800 34px Fredoka, sans-serif';
    g.fillStyle = running ? (Math.floor(this.t * 2) % 2 ? '#ffe14a' : '#ffffff') : '#9aa0b0';
    g.fillText(running ? '🏃 RUNNING! KEEP GOING!' : 'STEP ON TO TRAIN', 256, 200, 400);
    g.font = '700 24px Fredoka, sans-serif'; g.fillStyle = '#c8c8d8';
    g.fillText(this.level >= MILL_MAX ? 'FULLY UPGRADED' : `Next: +${formatMoney(MILL_RATE[this.level + 1]).slice(1)} ⚡/s · ${formatMoney(MILL_PRICES[this.level])}`, 256, 236, 400);
    this.screenTex.needsUpdate = true;
  }

  update(dt, running, mult = 1, near = true, fx = 1) {
    if (!this.level) return;
    this.t += dt;
    this.running = running;
    // the belt runs (fast while someone runs on it)
    this.beltTex.offset.y -= dt * (running ? 2.4 : 0.5);
    // how much smoke to show: all of it on good devices, every 2nd puff on slow ones, none far away
    const step = !near ? 0 : fx >= 0.5 ? 1 : 2;
    if (step !== this.smokeStep) {
      this.smokeStep = step;
      this.smoke.forEach((p, i) => { p.sp.visible = step > 0 && i % step === 0; });
      for (const m of this.vortex) m.visible = step > 0;
      if (!step) for (const b of this.bolts) this.hideBolt(b);
    }
    if (!near) return; // far away: no smoke or lightning at all
    this.drawScreen(running, mult);
    // the smoke whirls round and up like a whirlwind (wider as it climbs), leaving a gap at the back where you step on
    const gap = -Math.PI / 2; // local -z (the back end): x = cos a, z = sin a
    const spin = running ? 1.6 : 1;
    for (const p of this.smoke) {
      const h = (p.h0 + this.t * p.rise * spin) % 1; // 0 at the ground .. 1 at the top, then round again
      let a = p.a0 + this.t * p.speed * spin + h * 2.5;
      const d = Math.atan2(Math.sin(a - gap), Math.cos(a - gap));
      if (Math.abs(d) < 0.6) a += Math.sign(d || 1) * (0.5 - Math.abs(d));
      const r = p.r * (0.75 + h * 0.55) * (1 + Math.sin(this.t * 1.3 + p.a0 * 5) * 0.05);
      p.sp.position.set(Math.cos(a) * r, 0.6 + h * this.smokeTop, Math.sin(a) * r);
      p.sp.scale.setScalar(p.sz * (0.7 + h * 0.6));
      p.sp.material.opacity = p.op * Math.min(1, h * 6, (1 - h) * 3);
      const m = p.sp.material;
      m.rotation += dt * p.spin;
      // lit up from inside by the lightning, then fading back to dark smoke
      if (p.lit > 0) {
        p.lit = Math.max(0, p.lit - dt * 3.2);
        m.color.copy(p.base).lerp(p.litC, Math.min(1, p.lit) * 0.85);
      } else if (p.wasLit) m.color.copy(p.base);
      p.wasLit = p.lit > 0;
    }

    for (const m of this.vortex) m.material.uniforms.uTime.value = this.t * (running ? 1.6 : 1);
    this.lit.multiplyScalar(Math.max(0, 1 - dt * 4));
    // lightning: bolts strike down out of the smoke onto it, arcs crackle across and along it
    this.boltT -= dt * (running ? 2 : 1) * (fx >= 0.5 ? 1 : 0.5);
    if (this.boltT <= 0) {
      this.boltT = 0.3 + Math.random() * 0.9;
      const b = this.bolts.find((x) => x.life <= 0) || this.bolts[Math.floor(Math.random() * this.bolts.length)];
      const s = this.size.s;
      if (Math.random() < 0.6) {
        const ang = Math.random() * Math.PI * 2, r = this.R * (0.25 + Math.random() * 0.6);
        b.kind = 'strike';
        b.a = [Math.cos(ang) * r, (15 + Math.random() * 4) * s, Math.sin(ang) * r];
        b.b = this.hits[Math.floor(Math.random() * this.hits.length)];
      } else {
        const pair = this.arcs[Math.floor(Math.random() * this.arcs.length)];
        b.kind = 'arc';
        [b.a, b.b] = Math.random() < 0.5 ? pair : [pair[1], pair[0]];
      }
      this.shapeBolt(b);
      b.glow.visible = b.core.visible = true;
      b.fa.position.set(b.b[0], b.b[1], b.b[2]);
      b.fb.position.set(b.a[0], b.a[1], b.a[2]);
      b.fb.visible = b.kind === 'strike';
      b.t = 0; b.life = 0.24 + Math.random() * 0.2; b.re = true;
      // the smoke near where it came from flashes in its colour
      this.lit.copy(b.col).multiplyScalar(b.kind === 'strike' ? 0.5 : 0.25);
      const reach = b.kind === 'strike' ? this.R * 0.9 : this.R * 0.6;
      for (const p of this.smoke) {
        if (!p.sp.visible) continue;
        const k = 1 - Math.hypot(p.sp.position.x - b.a[0], p.sp.position.z - b.a[2]) / reach;
        if (k > p.lit) { p.lit = k * 1.4; p.litC.copy(b.col); }
      }
    }
    for (const b of this.bolts) {
      if (b.life <= 0) continue;
      b.t += dt;
      const k = 1 - b.t / b.life;
      if (k <= 0) { this.hideBolt(b); continue; }
      if (b.re && b.t > b.life * 0.45) { b.re = false; this.shapeBolt(b); } // it re-strikes along a new path
      const fl = Math.random() < 0.25 ? 0.35 : 1;
      b.glow.material.opacity = k * 0.8 * fl;
      b.core.material.opacity = Math.min(1, k * 1.4) * fl;
      b.fa.material.opacity = k * 0.9 * fl;
      b.fb.material.opacity = k * 0.45;
    }
  }

  hideBolt(b) {
    b.life = 0;
    b.glow.visible = b.core.visible = false;
    b.fa.material.opacity = b.fb.material.opacity = 0;
  }
}
