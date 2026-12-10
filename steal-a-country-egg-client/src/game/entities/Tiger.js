// Stage 1's egg guardian: a huge tiger built of blocks, like the reference video's, that prowls the
// far side of the canal, round the temple and the eggs there. Body, chest, hips, neck, a broad head
// with a muzzle, cheek ruffs, ears, amber eyes, fangs and whiskers, jointed legs and a long tail, all
// boxes. A shader paints its fur in square pixels: orange darker along the back, a cream belly,
// muzzle and chin, black stripes over its body, legs and face, and rings round its tail.
//
// It walks between spots in its territory, stopping to look round; when a player comes over the
// bridge onto its side it breaks into a run at them and stops to roar when it gets close. It never
// crosses the canal: if the player gets back over, it roars at them from the bank.

import * as THREE from 'three';
import { canalZ } from '../../shared/gameData.js';
import { onTemple } from './Temple.js';
import { V } from '../util/realistic.js';

// ------------------------------------------------------------------ fur

const FUR_GLSL = /* glsl */ `
  varying vec3 vT;
  varying float vPart;
  float tHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  float tNoise(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    float a = tHash(vec3(i, 0.0)), b = tHash(vec3(i + vec2(1, 0), 0.0));
    float c = tHash(vec3(i + vec2(0, 1), 0.0)), d = tHash(vec3(i + vec2(1, 1), 0.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }
  vec3 tigerColor() {
    vec3 p = (floor(vT * 2.5) + 0.5) / 2.5; // the pattern in little square pixels, like the blocks
    float part = floor(vPart + 0.5);
    vec3 orange = vec3(0.78, 0.25, 0.03);
    vec3 deep = vec3(0.50, 0.13, 0.015);
    vec3 cream = vec3(0.84, 0.78, 0.66);
    vec3 black = vec3(0.016, 0.012, 0.01);
    float n1 = tNoise(p.zy * 1.3 + p.x * 0.3);
    float n2 = tNoise(p.zy * 4.0 + 7.0);
    vec3 col = mix(orange, deep, smoothstep(5.8, 7.5, p.y) * 0.55);
    float white = 0.0, stripe = 0.0;
    if (part < 0.5) {            // body and neck: stripes from the spine down the flanks
      white = smoothstep(4.5, 3.6, p.y + (n1 - 0.5) * 0.7);
      float f = p.z * 1.45 + (n1 - 0.5) * 1.7 + abs(p.x) * 0.35 + (n2 - 0.5) * 0.25;
      float band = abs(sin(f * 3.14159));
      float th = mix(0.9, 0.7, smoothstep(4.2, 7.3, p.y));
      stripe = smoothstep(th, th + 0.04, band) * smoothstep(3.9, 4.9, p.y);
    } else if (part < 1.5) {     // head: white muzzle and spots over the eyes, stripes on brow and sides
      white = smoothstep(8.1, 8.6, p.z + (n1 - 0.5) * 0.3) * (1.0 - smoothstep(7.05, 7.4, p.y));
      white = max(white, 1.0 - smoothstep(0.16, 0.3, length(vec2(abs(p.x) - 0.6, p.y - 7.86))));
      float brow = abs(sin((p.x * 3.4 + (n1 - 0.5) * 0.8) * 3.14159));
      stripe = smoothstep(0.82, 0.88, brow) * smoothstep(7.75, 8.1, p.y) * step(7.0, p.z) * (1.0 - smoothstep(0.9, 1.3, abs(p.x)));
      float side = abs(sin((p.y * 2.8 + p.z * 1.2 + (n1 - 0.5)) * 3.14159));
      stripe = max(stripe, smoothstep(0.84, 0.9, side) * smoothstep(0.95, 1.3, abs(p.x)) * step(p.z, 8.3));
    } else if (part < 3.5) {     // legs: bands on the outside, cream inside and on the paws
      float f = p.y * 1.5 + (n1 - 0.5) * 1.0 + p.z * 0.2;
      float band = abs(sin(f * 3.14159));
      stripe = smoothstep(0.84, 0.9, band) * smoothstep(1.12, 1.45, abs(p.x)) * smoothstep(1.4, 2.6, p.y);
      white = max(smoothstep(1.2, 0.95, abs(p.x)) * 0.8, smoothstep(0.9, 0.4, p.y));
    } else if (part < 4.5) {     // tail: rings, and a black tip
      float f = -p.z * 1.25 + p.y * 0.5 + (n1 - 0.5) * 0.4;
      stripe = smoothstep(0.7, 0.76, abs(sin(f * 3.14159)));
      stripe = max(stripe, smoothstep(-12.4, -13.2, p.z));
    } else if (part < 5.5) {     // ears: black backs with a white spot, paler inside
      col = black * 3.0;
      white = (1.0 - smoothstep(0.12, 0.26, length(vec2(abs(p.x) - 1.15, p.y - 9.1)))) * step(p.z, 6.75);
      white = max(white, step(6.85, p.z) * 0.6);
    } else if (part < 6.5) {     // the lower jaw: a white chin
      white = 0.9;
    } else {                     // cheek ruffs: orange above with dark streaks, white below
      white = smoothstep(6.75, 6.3, p.y + (n1 - 0.5) * 0.25);
      float band = abs(sin((p.y * 2.6 - p.z * 0.9 + (n1 - 0.5) * 0.6) * 3.14159));
      stripe = smoothstep(0.84, 0.9, band) * smoothstep(1.0, 1.4, abs(p.x));
    }
    col = mix(col, cream, clamp(white, 0.0, 1.0));
    col = mix(col, black, stripe * (1.0 - white * 0.6));
    // the grain of the fur
    col *= 0.9 + 0.2 * tHash(floor(vT * 2.5));
    return col;
  }
`;

let furMaterial = null;
function fur() {
  if (furMaterial) return furMaterial;
  furMaterial = new THREE.MeshPhysicalMaterial({ roughness: 0.82, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#ffcf98') });
  furMaterial.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute vec3 aT;\nattribute float aPart;\nvarying vec3 vT;\nvarying float vPart;\n${sh.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvT = aT; vPart = aPart;');
    sh.fragmentShader = `${FUR_GLSL}\n${sh.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = tigerColor();');
  };
  furMaterial.customProgramCacheKey = () => 'tiger-fur';
  return furMaterial;
}

// ------------------------------------------------------------------ shapes

// A box of size (w, h, d) centred on (x, y, z) of its parent.
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

// ------------------------------------------------------------------ the tiger

export class Tiger {
  constructor(scene, zone) {
    this.zone = zone;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    this.fur = [];
    const add = (parent, geo, part, pos = V(), mat = null) => {
      const m = new THREE.Mesh(geo, mat || fur());
      m.position.copy(pos);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      if (!mat) this.fur.push({ mesh: m, part });
      return m;
    };
    const group = (parent, pos) => { const g = new THREE.Group(); g.position.copy(pos); parent.add(g); return g; };
    const solid = (color, rough = 0.5, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, ...extra });

    // the body: a long chest-and-hips block, deeper at the chest, with a ridge of shoulders and hips
    add(this.body, box(3.4, 3.4, 10.4), 0, V(0, 5.4, 0));
    add(this.body, box(3.7, 3.7, 3.6), 0, V(0, 5.5, 3.2));   // chest and shoulders
    add(this.body, box(3.6, 3.5, 3.2), 0, V(0, 5.55, -3.6)); // hips
    add(this.body, box(2.9, 2.9, 2.4), 0, V(0, 6.3, 5.6));   // neck

    // head
    this.head = group(this.body, V(0, 6.7, 6.2));
    add(this.head, box(3.4, 3.0, 2.8), 1, V(0, 0.5, 0.95));
    add(this.head, box(2.2, 1.5, 1.4), 1, V(0, -0.15, 2.95));  // muzzle
    add(this.head, box(1.5, 0.5, 1.3), 1, V(0, 0.75, 2.85));   // bridge of the nose
    add(this.head, box(0.9, 0.5, 0.2), -1, V(0, 0.48, 3.72), solid('#c0716b'));            // nose
    for (const s of [-1, 1]) {
      add(this.head, box(0.7, 1.7, 1.7), 7, V(s * 1.9, -0.2, 1.2));                      // cheek ruff
      add(this.head, box(0.9, 0.9, 0.45), 5, V(s * 1.15, 2.4, 0.5));                     // ear
      add(this.head, box(0.75, 0.5, 0.12), -1, V(s * 0.8, 1.0, 2.38), solid('#e0a024', 0.15, { emissive: '#3a2200' })); // eye
      add(this.head, box(0.22, 0.48, 0.1), -1, V(s * 0.8, 1.0, 2.45), solid('#050505', 0.1));
      add(this.head, box(0.22, 0.55, 0.22), -1, V(s * 0.55, -1.05, 3.4), solid('#f4efe2', 0.3)); // upper fang
    }
    // whiskers
    const wpos = [];
    for (const s of [-1, 1]) for (let k = 0; k < 5; k++) {
      const a = (k - 2) * 0.14;
      wpos.push(s * 1.1, -0.3, 3.2, s * (1.1 + 2.1 * Math.cos(a)), -0.3 + 2.1 * Math.sin(a) - 0.2, 3.5 - k * 0.1);
    }
    const wg = new THREE.BufferGeometry();
    wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3));
    this.head.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: '#f5f0e6', transparent: true, opacity: 0.85 })));
    // the lower jaw (it opens to roar), with the red mouth inside and lower fangs
    this.jaw = group(this.head, V(0, -0.9, 1.6));
    add(this.jaw, box(2.0, 0.6, 1.9), 6, V(0, -0.3, 1.05));
    add(this.jaw, box(1.6, 0.2, 1.6), -1, V(0, 0.05, 1.0), solid('#6a161b', 0.6));
    for (const s of [-1, 1]) add(this.jaw, box(0.2, 0.45, 0.2), -1, V(s * 0.6, 0.2, 1.75), solid('#f4efe2', 0.3));

    // legs: each a chain of groups (shoulder/hip, elbow/hock, ankle) so they can bend
    this.legs = [];
    for (const s of [-1, 1]) {
      const sh = group(this.body, V(s * 1.25, 5.0, 3.5));
      add(sh, box(1.4, 2.9, 1.6), 2, V(0, -1.0, 0));
      const el = group(sh, V(0, -2.4, 0));
      add(el, box(1.05, 2.3, 1.15), 2, V(0, -1.15, 0));
      add(el, box(1.4, 0.55, 1.8), 2, V(0, -2.2, 0.35)); // paw
      this.legs.push({ top: sh, mid: el, low: null, front: true, side: s });
      const hip = group(this.body, V(s * 1.25, 5.3, -3.6));
      add(hip, box(1.6, 3.0, 2.0), 3, V(0, -0.9, 0.3));
      const hock = group(hip, V(0, -2.1, 0.7));
      add(hock, box(1.05, 1.9, 1.05), 3, V(0, -0.8, -0.45));
      const ankle = group(hock, V(0, -1.6, -0.9));
      add(ankle, box(0.95, 1.35, 0.95), 3, V(0, -0.65, 0.1));
      add(ankle, box(1.4, 0.55, 1.8), 3, V(0, -1.3, 0.5)); // paw
      this.legs.push({ top: hip, mid: hock, low: ankle, front: false, side: s });
    }

    // the tail: a chain of blocks
    this.tail = [];
    const rest = [0.75, 0.3, 0.15, 0.05, -0.05, -0.15, -0.25, -0.3, -0.35];
    let parent = group(this.body, V(0, 6.2, -5.2));
    rest.forEach((rx, i) => {
      const seg = group(parent, i === 0 ? V() : V(0, 0, -1.0));
      seg.rotation.x = rx;
      const w = 0.8 - i * 0.04;
      add(seg, box(w, w, 1.1), 4, V(0, 0, -0.5));
      seg.userData.rest = rx;
      this.tail.push(seg);
      parent = seg;
    });

    // bake each fur vertex's rest position in tiger space, for the stripes
    this.root.updateMatrixWorld(true);
    for (const { mesh, part } of this.fur) {
      const P = mesh.geometry.getAttribute('position');
      const aT = new Float32Array(P.count * 3), aPart = new Float32Array(P.count).fill(part);
      const v = V();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld);
        aT.set([v.x, v.y, v.z], i * 3);
      }
      mesh.geometry.setAttribute('aT', new THREE.BufferAttribute(aT, 3));
      mesh.geometry.setAttribute('aPart', new THREE.BufferAttribute(aPart, 1));
    }

    this.root.scale.setScalar(1.9);
    scene.add(this.root);

    // where it starts, and its state
    this.pos = V(-60, 0, -280);
    this.heading = Math.PI;
    this.speed = 0;
    this.phase = 0;
    this.target = this.pickTarget();
    this.wait = 0;
    this.roar = 0;
    this.cooldown = 0;
    this.mode = 'patrol';
  }

  // the canal bank on its side, at x (it keeps a little back from it)
  bankZ(x) { return canalZ(this.zone, x) - this.zone.canal.width / 2 - 14; }

  inside(x, z) {
    return Math.abs(x) < 132 && z > this.zone.minZ + 10 && z < this.bankZ(x) && !onTemple(x, z, 14);
  }

  pickTarget() {
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 2 - 1) * 128;
      const z = this.zone.minZ + 14 + Math.random() * 80;
      if (this.inside(x, z)) return V(x, 0, z);
    }
    return V(0, 0, this.zone.minZ + 30);
  }

  update(dt, time, player) {
    const p = this.pos;
    let want = 0;
    let goal = this.target;
    const playerOnMySide = player && player.z < canalZ(this.zone, player.x) - this.zone.canal.width / 2 - 2 && player.z > this.zone.minZ - 10;
    const toPlayer = player ? Math.hypot(player.x - p.x, player.z - p.z) : Infinity;
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.roar > 0) {
      this.roar -= dt;
    } else if (playerOnMySide && toPlayer < 110) {
      this.mode = 'chase';
      goal = player;
      want = 20;
      if (toPlayer < 18 && this.cooldown <= 0) { this.roar = 1.5; this.cooldown = 3.5; }
      else if (toPlayer < 14) want = 0;
    } else if (this.mode === 'chase') {
      // the player got away over the canal: roar at them from the bank, then go back to patrolling
      this.mode = 'patrol';
      if (toPlayer < 60) { this.roar = 1.4; this.cooldown = 3; }
      this.target = this.pickTarget();
    } else if (this.wait > 0) {
      this.wait -= dt;
    } else {
      want = 8;
      if (Math.hypot(goal.x - p.x, goal.z - p.z) < 6) { this.wait = 1.5 + Math.random() * 3; this.target = this.pickTarget(); want = 0; }
    }

    // turn towards the goal, then move
    const desired = Math.atan2(goal.x - p.x, goal.z - p.z);
    let dh = desired - this.heading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const turnRate = this.mode === 'chase' ? 3.2 : 1.8;
    this.heading += Math.max(-turnRate * dt, Math.min(turnRate * dt, dh));
    if (Math.abs(dh) > 1.2) want *= 0.35; // slow down to turn round
    this.speed += (want - this.speed) * Math.min(1, dt * 3);
    const nx = p.x + Math.sin(this.heading) * this.speed * dt;
    const nz = p.z + Math.cos(this.heading) * this.speed * dt;
    if (this.inside(nx, nz)) { p.x = nx; p.z = nz; }
    else { this.speed *= 0.5; if (this.mode !== 'chase') this.target = this.pickTarget(); }

    this.root.position.set(p.x, 0, p.z);
    this.root.rotation.y = this.heading;
    this.animate(dt, time, player);
  }

  animate(dt, time, player) {
    const sp = this.speed;
    const run = Math.min(1, Math.max(0, (sp - 10) / 9));
    this.phase += dt * (sp * 0.22 + (sp > 0.3 ? 0.4 : 0));
    const amp = Math.min(0.55, sp * 0.06) + run * 0.2;
    // walk: hind, fore on the same side, then the other side (a lateral walk); a run brings the
    // front and back pairs together (a bound)
    const offsets = { true: { '-1': 0.25, 1: 0.75 }, false: { '-1': 0, 1: 0.5 } };
    for (const leg of this.legs) {
      let o = offsets[leg.front][leg.side];
      if (run > 0.5) o = (leg.front ? 0.5 : 0) + (leg.side > 0 ? 0.08 : 0);
      const ph = (this.phase + o) * Math.PI * 2;
      const swing = Math.sin(ph) * amp;
      const lift = Math.max(0, Math.cos(ph)) * amp;
      leg.top.rotation.x = swing;
      if (leg.front) leg.mid.rotation.x = -lift * 1.4;
      else { leg.mid.rotation.x = lift * 1.3; leg.low.rotation.x = -lift * 0.9; }
    }
    // the body bobs and rolls a little with the stride, and breathes when still
    const bob = Math.abs(Math.sin(this.phase * Math.PI * 2)) * (0.06 + run * 0.25) * Math.min(1, sp / 4);
    this.body.position.y = bob + Math.sin(time * 1.7) * 0.03;
    this.body.rotation.z = Math.sin(this.phase * Math.PI * 2) * 0.02 * Math.min(1, sp / 4);
    this.body.rotation.x = -run * 0.05;

    // the head: looks at the player when chasing or roaring, otherwise sways a little as it walks
    let yaw = Math.sin(time * 0.6) * 0.15;
    let pitch = Math.sin(this.phase * Math.PI * 4) * 0.03;
    if (player && (this.mode === 'chase' || this.roar > 0)) {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.7, Math.min(0.7, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    const roaring = this.roar > 0 ? Math.sin(Math.min(1, (1.5 - this.roar) / 0.25) * Math.PI / 2) * Math.min(1, this.roar / 0.3) : 0;
    pitch -= roaring * 0.35;
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
    this.head.rotation.x += (pitch - this.head.rotation.x) * Math.min(1, dt * 6);
    this.jaw.rotation.x = roaring * 0.75 + (this.mode === 'chase' ? 0.08 : 0);

    // the tail swishes, more when it is excited
    const excite = this.mode === 'chase' ? 1.8 : 1;
    this.tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * 1.6 * excite - i * 0.55) * (0.08 + i * 0.02) * excite;
      seg.rotation.x = seg.userData.rest + Math.sin(time * 1.1 - i * 0.4) * 0.04 - run * 0.08;
    });
  }
}
