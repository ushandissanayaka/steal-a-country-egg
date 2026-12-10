// Stage 6, the Volcano Zone, as in the reference video: a purple checker floor, walls of purple and
// blue crystal columns with lava pouring over their tops and falling down them in glowing streams, a
// canal of lava across the start of the zone with a grey stone bridge, and past it erupting volcanoes
// of dark stone streaked with lava, a shrine of purple pillars banded in gold under a stepped red roof
// with a golden fire inside, red-roofed gates, bare dead trees, clusters of purple and blue crystal,
// and lumps of cooling lava rock. A great black dragon with fiery wings guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { Flames, glowSprite } from '../util/realistic.js';
import { canalAndBridge, sheenFor, spotter, Guardian, part, joint, V } from '../util/stageKit.js';

const BASALT = ['#2e2048', '#3a2a5a', '#251a3e', '#44346a'];
const LAVA = ['#ffc21a', '#ff9a1a', '#ff6a10', '#ffe066'];
const PILLAR = '#6a4ae8', PILLAR2 = '#5a3ad8', GOLD = '#ffc21a', ROOF = '#e8282e', ROOF2 = '#b81a22';

export const VOLCANO_PLACES = {
  volcanoes: [[-92, -2430, 2.0], [98, -2660, 1.8]],
  shrine: { x: 88, z: -2400, s: 1.8 },
  gates: [[-60, -2560], [-40, -2780], [40, -2500]],
};

// ------------------------------------------------------------------ props

// A volcano: tiers of dark stone narrowing to a crater, streams of lava running down its sides from
// the glowing crater, and a glow and fire over the top.
function volcano(vox, flames, sprites, physics, x, z, s, rand) {
  const tiers = 9, H = 46 * s, R = 22 * s;
  for (let t = 0; t < tiers; t++) {
    const k = t / tiers;
    const r = R * (1 - k * 0.72), y = k * H, h = H / tiers;
    for (let i = 0; i < 8; i++) { // each tier a ring of blocks, so the cone is ragged
      const a = (i / 8) * Math.PI * 2 + t * 0.3;
      vox.box(x + Math.cos(a) * r * 0.55, y, z + Math.sin(a) * r * 0.55, r * 0.9, h, r * 0.9, BASALT[(i + t) % 4], { ry: -a });
    }
  }
  const top = H;
  vox.box(x, top - 2, z, R * 0.5, 2.4, R * 0.5, '#ff7a10'); // the crater's lava
  vox.box(x, top - 0.5, z, R * 0.36, 1.2, R * 0.36, '#ffe066');
  // streams of lava down its sides, wider low down
  const streams = 5;
  for (let st = 0; st < streams; st++) {
    const a = (st / streams) * Math.PI * 2 + rand() * 0.4;
    for (let t = 0; t < tiers; t++) {
      const k = 1 - (t + 0.5) / tiers;
      const r = R * (1 - k * 0.72) * 0.98;
      const w = (1.6 + (1 - k) * 2.2) * s;
      vox.box(x + Math.cos(a) * r, k * H - 0.2, z + Math.sin(a) * r, w, H / tiers + 0.4, w * 0.8, LAVA[(t + st) % 4], { ry: -a });
    }
    // and a pool where each stream reaches the ground
    vox.box(x + Math.cos(a) * R * 1.05, 0, z + Math.sin(a) * R * 1.05, 6 * s, 0.4, 5 * s, '#ff9a1a', { ry: -a });
  }
  flames.add(V(x, top + 1, z), 7 * s);
  const g = glowSprite('#ff8a2a', 40 * s, 0.75);
  g.position.set(x, top + 4, z);
  sprites.push(g);
  physics.addCircle(x, z, R * 0.85);
}

// A shrine on three steps: four purple pillars banded in gold under a red roof in two stepped tiers,
// a golden fire in a bowl between them.
function shrine(vox, flames, sprites, physics, { x, z }, s = 1, withFire = true) {
  const W = 20 * s, D = 16 * s;
  for (let i = 0; i < 3; i++) vox.box(x, i * 1.2 * s, z, W + 8 * s - i * 3 * s, 1.2 * s, D + 8 * s - i * 3 * s, i % 2 ? '#c8bce8' : '#d8ccf0');
  const base = 3.6 * s, PH = 18 * s;
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const px = x + dx * W * 0.4, pz = z + dz * D * 0.4;
    vox.box(px, base, pz, 3.2 * s, PH, 3.2 * s, (dx + dz) % 2 ? PILLAR : PILLAR2);
    for (const by of [2, PH * 0.55, PH - 2.4 * s]) vox.box(px, base + by, pz, 3.6 * s, 1 * s, 3.6 * s, GOLD);
    physics.addCircle(px, pz, 1.8 * s);
  }
  const ry = base + PH;
  vox.box(x, ry, z, W + 4 * s, 2 * s, D + 4 * s, ROOF);
  vox.box(x, ry + 2 * s, z, W + 1 * s, 1.2 * s, D + 1 * s, ROOF2);
  vox.box(x, ry + 3.2 * s, z, W - 4 * s, 2.4 * s, D - 4 * s, ROOF);
  vox.box(x, ry + 5.6 * s, z, W - 9 * s, 1.6 * s, D - 9 * s, '#2a2a3a');
  vox.box(x, ry + 7.2 * s, z, 2 * s, 2.4 * s, 2 * s, GOLD);
  if (!withFire) return;
  vox.box(x, base, z, 6 * s, 2 * s, 6 * s, '#8a84a8');            // the fire bowl on its plinth
  vox.box(x, base + 2 * s, z, 7 * s, 1.2 * s, 7 * s, GOLD);
  for (let k = 0; k < 6; k++) vox.box(x + (k % 3 - 1) * 1.4 * s, base + 3.2 * s, z + (k < 3 ? -1 : 1) * s, 1.4 * s, (3 + (k % 2) * 2) * s, 1.4 * s, k % 2 ? '#ffd23a' : '#ffa31a'); // a golden flame of blocks
  flames.add(V(x, base + 3.5 * s, z), 4.5 * s);
  const g = glowSprite('#ffb040', 18 * s, 0.7);
  g.position.set(x, base + 6 * s, z);
  sprites.push(g);
}

function deadTree(vox, x, z, s, rand) {
  const c = ['#6a4a3a', '#5a3e30'][Math.floor(rand() * 2)];
  const H = (9 + rand() * 5) * s;
  vox.box(x, 0, z, 1.6 * s, H, 1.6 * s, c);
  vox.box(x, 0, z, 2.6 * s, 1.4 * s, 2.6 * s, shade(c, 0.85));
  const branches = 3 + Math.floor(rand() * 2);
  for (let i = 0; i < branches; i++) {
    const a = (i / branches) * Math.PI * 2 + rand(), y = H * (0.45 + rand() * 0.45);
    const len = (3.5 + rand() * 3) * s;
    vox.box(x + Math.cos(a) * len * 0.45, y, z + Math.sin(a) * len * 0.45, len, 0.9 * s, 0.9 * s, c, { ry: -a, rz: 0.6 });
    vox.box(x + Math.cos(a) * len * 0.85, y + len * 0.45, z + Math.sin(a) * len * 0.85, 0.7 * s, len * 0.6, 0.7 * s, c, { ry: -a, rz: -0.2 });
  }
}

export function crystalCluster(ice, x, z, s, rand, colors) {
  const shards = 5 + Math.floor(rand() * 3);
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + rand() * 0.5;
    const r = i === 0 ? 0 : (2.5 + rand() * 3) * s;
    const h = (i === 0 ? 14 : 6 + rand() * 7) * s, w = (i === 0 ? 4 : 2 + rand() * 2) * s;
    const lean = i === 0 ? 0 : 0.25 + rand() * 0.25;
    const c = colors[Math.floor(rand() * colors.length)];
    const rot = { rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, ry: rand() * 3 };
    const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
    ice.box(cx, -0.5, cz, w, h * 0.75, w, c, rot);
    ice.box(cx + Math.cos(a) * h * 0.72 * lean, h * 0.72 - 0.5, cz + Math.sin(a) * h * 0.72 * lean, w * 0.55, h * 0.25, w * 0.55, shade(c, 1.2), rot);
  }
}

function lavaRock(vox, x, z, s, rand) {
  vox.box(x, 0, z, 5 * s, 3.4 * s, 4.4 * s, BASALT[0], { ry: rand() * 3 });
  vox.box(x + 0.6 * s, 3.4 * s, z, 3.4 * s, 1.8 * s, 3 * s, BASALT[1], { ry: rand() * 3 });
  for (let i = 0; i < 3; i++) vox.box(x + (rand() - 0.5) * 3 * s, rand() * 3 * s, z + (rand() - 0.5) * 3 * s, 0.5 * s, 1.6 * s, 2.6 * s, LAVA[i], { ry: rand() * 3 });
}

// Lava falling down the wall's face from its top to the floor, with a pool at the bottom.
function lavaFall(vox, side, z, H, rand) {
  const X = 150, w = 5 + rand() * 5;
  for (let y = 0; y < H; y += 4) {
    vox.box(side * (X - 0.6), y, z + Math.sin(y * 0.3) * 0.6, 1.2, 4.1, w, LAVA[Math.floor(y / 4) % 4]);
  }
  vox.box(side * (X - 4), 0, z, 8, 0.4, w + 4, '#ff9a1a');
}

// ------------------------------------------------------------------ the dragon

// A great black dragon of blocks: a long body and neck covered in black plates studded with glowing
// orange scales, a horned head with burning eyes and a toothed jaw, four clawed legs, a long tail
// ending in a flame-coloured spade, and two huge wings, each bone holding a red-to-orange membrane.
// It prowls on all fours with its wings half folded; when it attacks it rears and beats its wings.
export class Dragon extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 20, reach: 50, room: 34, attackTime: 1.6, start: { x: -10, z: -2600 } });
    const BLK = '#1e1a2a', BLK2 = '#2e2840', GLOW = '#ff8a1a';
    const glow = { emissive: '#ff6a10', emissiveIntensity: 0.9 };
    const b = this.body;
    part(b, 7, 6.4, 15, BLK, V(0, 12, 0));
    part(b, 6, 2.4, 12, BLK2, V(0, 9.4, 0));
    for (let i = 0; i < 10; i++) { // the glowing scale spots and the row of back spikes
      part(b, 1, 1, 1, GLOW, V((i % 2 ? 1 : -1) * 3.55, 12 + (i % 3), 6 - i * 1.4), null, 0.4, glow);
      part(b, 1.2, 2.2, 1.2, BLK2, V(0, 15.6, 6.5 - i * 1.4), V(-0.3, 0, 0));
    }
    // neck and head
    const neck = joint(b, V(0, 14, 7.5));
    neck.rotation.x = -0.6;
    for (let i = 0; i < 4; i++) {
      part(neck, 4 - i * 0.3, 4 - i * 0.3, 3, i % 2 ? BLK : BLK2, V(0, 0, i * 2.6));
      part(neck, 0.9, 0.9, 0.9, GLOW, V(0, 2.1 - i * 0.15, i * 2.6), null, 0.4, glow);
    }
    this.head = joint(neck, V(0, 0, 10.5));
    this.head.rotation.x = 0.55;
    part(this.head, 5, 4, 6, BLK, V(0, 0.6, 1.6));
    part(this.head, 3.6, 2.4, 5, BLK2, V(0, 0, 6));
    for (const sd of [-1, 1]) {
      part(this.head, 0.5, 0.9, 1.6, '#ffe066', V(sd * 2.55, 1.6, 2.6), null, 0.2, { emissive: '#ff9a10', emissiveIntensity: 1 });
      part(this.head, 1, 1, 5, BLK2, V(sd * 1.6, 3.4, -1.4), V(0.7, sd * 0.25, 0)); // horns, swept back
      part(this.head, 0.7, 0.7, 2.4, '#c8b89a', V(sd * 1.6, 5.4, -3.6), V(1.0, sd * 0.25, 0));
      for (let t = 0; t < 4; t++) part(this.head, 0.5, 0.9, 0.5, '#f4f0e6', V(sd * 1.5, -1.5, 4.5 + t * 1.2));
    }
    this.jaw = joint(this.head, V(0, -1.2, 3));
    part(this.jaw, 3.4, 1.2, 5.5, BLK2, V(0, -0.5, 2.8));
    part(this.jaw, 2.6, 0.3, 4.6, '#c8281a', V(0, 0.15, 2.8), null, 0.5, { emissive: '#ff3a10', emissiveIntensity: 0.6 });
    // legs
    this.legs = [];
    for (const [z, front] of [[4.5, true], [-4.5, false]]) {
      for (const sd of [-1, 1]) {
        const hip = joint(b, V(sd * 3.6, 10, z));
        part(hip, 2.8, 5, 3.2, BLK, V(0, -2, 0));
        const knee = joint(hip, V(0, -4.4, front ? 0.4 : -0.4));
        part(knee, 2, 5, 2.2, BLK2, V(0, -2.4, 0));
        part(knee, 3, 1, 3.8, BLK, V(0, -4.9, 0.8));
        for (let k = -1; k <= 1; k++) part(knee, 0.6, 0.6, 1.2, '#f4f0e6', V(k * 0.9, -5.1, 3));
        this.legs.push({ hip, knee, sd, front });
      }
    }
    // the tail
    this.tail = [];
    let parent = joint(b, V(0, 12, -7.5));
    for (let i = 0; i < 8; i++) {
      const seg = joint(parent, i ? V(0, 0, -3.2) : V());
      const w = 5 - i * 0.5;
      part(seg, w, w * 0.9, 3.4, i % 2 ? BLK : BLK2, V(0, 0, -1.6));
      part(seg, 0.9, 0.9, 0.9, GLOW, V(0, w * 0.45, -1.6), null, 0.4, glow);
      seg.rotation.x = 0.08;
      this.tail.push(seg);
      parent = seg;
    }
    part(parent, 3.6, 0.8, 3.6, '#ff6a10', V(0, 0, -4), V(0, Math.PI / 4, 0), 0.4, glow); // the spade at its tip
    // the wings: a long arm bone, three finger bones, and the membrane between them
    this.wings = [];
    for (const sd of [-1, 1]) {
      const root = joint(b, V(sd * 3, 15, 3));
      const arm = joint(root, V());
      part(arm, 12, 1.2, 1.2, BLK2, V(sd * 6, 0, 0));
      const tip = joint(arm, V(sd * 12, 0, 0));
      for (let f = 0; f < 3; f++) {
        const fing = joint(tip, V());
        fing.rotation.y = sd * (0.5 + f * 0.5);
        part(fing, 14 - f * 2, 0.7, 0.7, BLK, V(sd * (7 - f), 0, 0));
      }
      // membrane panels, red near the body fading to orange at the edge
      for (let p = 0; p < 4; p++) {
        part(arm, 3, 0.25, 12 - p * 1.4, ['#c8141e', '#e0281a', '#f04a1a', '#ff7a1a'][p], V(sd * (1.8 + p * 3), -0.2, -6 + p * 0.7));
      }
      for (let p = 0; p < 3; p++) part(tip, 4, 0.25, 9 - p * 2.2, ['#ff5a1a', '#ff8a1a', '#ffb21a'][p], V(sd * (2 + p * 3.6), -0.2, -4.5 - p * 0.4));
      root.scale.setScalar(1.9); // huge wings
      this.wings.push({ root, arm, tip, sd });
    }
    // fire breath: glowing puffs streaming out of its mouth, growing and fading as they go
    this.fire = new THREE.Group();
    this.fire.position.set(0, -0.6, 8.6);
    this.head.add(this.fire);
    this.puffs = [];
    const FIRE = ['#fff2a0', '#ffd23a', '#ffa31a', '#ff6a10', '#ff3a10'];
    for (let i = 0; i < 34; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({
        color: FIRE[i % FIRE.length], transparent: true, opacity: 0.9, depthWrite: false,
      }));
      m.userData = { off: i / 34, sx: (Math.random() - 0.5) * 2, sy: (Math.random() - 0.5) * 2, spin: Math.random() * 6 };
      this.fire.add(m);
      this.puffs.push(m);
    }
    this.fireGlow = glowSprite('#ff7a1a', 30, 0.7);
    this.fireGlow.position.set(0, 0, 10);
    this.fire.add(this.fireGlow);
    this.root.scale.setScalar(2.0);
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.sd > 0 ? Math.PI : 0) + (l.front ? 0 : Math.PI));
      l.hip.rotation.x = w * 0.45 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.5 * move;
    }
    const st = this.strike;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.4 * move + st * 4 + Math.sin(time * 1.3) * 0.15;
    this.body.rotation.x = -st * 0.45;
    // wings: half folded and breathing, spread and beating on an attack
    const beat = st > 0 ? Math.sin(time * 9) * 0.6 : Math.sin(time * 1.2) * 0.08;
    for (const w of this.wings) {
      w.root.rotation.z = w.sd * (0.55 + st * 0.2 + beat);
      w.root.rotation.y = w.sd * (0.55 - st * 0.4);
      w.tip.rotation.y = w.sd * (0.8 - st * 0.7);
    }
    this.jaw.rotation.x = 0.1 + st * 0.7 + (this.mode === 'chase' ? 0.15 : 0);
    let yaw = Math.sin(time * 0.5) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
    this.tail.forEach((seg, i) => { seg.rotation.y = Math.sin(time * 1.4 - i * 0.5) * 0.09 * (1 + move); });

    // it breathes fire when it attacks, and in bursts while it hunts (and now and then as it prowls)
    const breathing = st > 0 || (this.mode === 'chase' && Math.sin(time * 1.1) > 0.1) || Math.sin(time * 0.35) > 0.93;
    this.fireAmt = Math.max(0, Math.min(1, (this.fireAmt || 0) + (breathing ? dt * 4 : -dt * 3)));
    this.fire.visible = this.fireAmt > 0.01;
    if (this.fire.visible) {
      this.jaw.rotation.x = Math.max(this.jaw.rotation.x, 0.55 * this.fireAmt);
      const L = 26;
      for (const p of this.puffs) {
        const u = p.userData;
        const t = (time * 1.6 + u.off) % 1;           // 0 at the mouth, 1 at the far end
        const spread = 0.6 + t * 7;
        p.position.set(u.sx * spread * 0.6, u.sy * spread * 0.5 + t * 2, t * L);
        p.scale.setScalar((1 + t * 5) * this.fireAmt);
        p.rotation.set(u.spin + time * 3, u.spin, time * 2);
        p.material.opacity = Math.min(1, (1 - t) * 1.3) * this.fireAmt;
      }
      this.fireGlow.material.opacity = 0.7 * this.fireAmt * (0.8 + 0.2 * Math.sin(time * 20));
    }
  }
}

// ------------------------------------------------------------------ all of it

export function buildVolcano(scene, physics, zone) {
  const rand = rng(6661);
  const vox = new Voxels();
  const crystals = new Voxels();
  const flames = new Flames();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { volcanoes, shrine: SH, gates } = VOLCANO_PLACES;

  for (const [x, z, s] of volcanoes) volcano(vox, flames, sprites, physics, x, z, s, rand);
  shrine(vox, flames, sprites, physics, SH, SH.s);
  for (const [x, z] of gates) shrine(vox, flames, sprites, physics, { x, z }, 0.55, false);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || volcanoes.some(([vx, vz, s]) => Math.hypot(vx - x, vz - z) < 26 * s + pad)
    || (Math.abs(x - SH.x) < 15 * SH.s + pad && Math.abs(z - SH.z) < 13 * SH.s + pad)
    || gates.some(([gx, gz]) => Math.abs(gx - x) < 9 + pad && Math.abs(gz - z) < 8 + pad);
  const spots = spotter(zone, rand, avoid);

  // lava falling down both walls, crystals along their feet
  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 40; z > zone.minZ + 30; z -= 70 + rand() * 50) lavaFall(vox, sd, z, 48, rand);
    for (let z = zone.maxZ - 20; z > zone.minZ + 15; z -= 22 + rand() * 26) {
      const x = sd * (140 - rand() * 6);
      if (spots.free(x, z, 4)) { crystalCluster(crystals, x, z, 1 + rand() * 0.7, rand, ['#8a5aff', '#5a8aff', '#b07aff', '#4fd0ff']); spots.take(x, z, 6); }
    }
  }
  for (let i = 0; i < 16; i++) { const p = spots.find(5); if (p) deadTree(vox, p[0], p[1], 1 + rand() * 0.5, rand); }
  for (let i = 0; i < 12; i++) { const p = spots.find(5); if (p) crystalCluster(crystals, p[0], p[1], 0.6 + rand() * 0.5, rand, ['#8a5aff', '#5a8aff', '#b07aff']); }
  for (let i = 0; i < 16; i++) { const p = spots.find(4); if (p) lavaRock(vox, p[0], p[1], 0.7 + rand() * 0.5, rand); }

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  const cm = new THREE.Mesh(crystals.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#5a2ae0', emissiveIntensity: 0.35,
  }));
  cm.castShadow = true;
  scene.add(cm);
  const fire = flames.mesh();
  scene.add(fire);
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      fire.userData.update(time);
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.8 + 0.2 * Math.sin(time * 3 + i)); });
    },
  };
}
