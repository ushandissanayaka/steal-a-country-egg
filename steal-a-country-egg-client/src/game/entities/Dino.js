// Stage 5, the Dino Zone, as in the reference video: bright grass, cliffs of layered orange, yellow
// and red rock with leaves along the top and fossils set in them (claw marks, ammonites, bones), a
// canal across the start of the zone with a wooden bridge, and past it a giant dinosaur skull resting
// on a terraced rock with ferns and palms growing round it, the whole skeleton of a huge dinosaur
// lying where it died (spine, ribs arching up out of the grass, legs, tail and skull), cycad palms,
// ferns, bones and boulders. A giant green T-Rex guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { canalAndBridge, buildSheen, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, joint, Geo, V } from '../util/stageKit.js';

const BONE = ['#f6f0e0', '#ece2cc', '#fffaf0', '#e2d6bc'];
const ROCK = ['#ec8a34', '#ffc63a', '#d8602c', '#2fc6c8', '#b46cff'];

export const DINO_PLACES = {
  skull: { x: 92, z: -1780 },
  skeleton: { x: -70, z: -1930, ry: 0.35 },
};

// ------------------------------------------------------------------ the skull on its rock

function skullRock(vox, physics, { x, z }, rand) {
  // the terraced rock: layers in bands of orange, yellow, red and turquoise, each a bit smaller
  const layers = [[44, 36, 3, 0], [40, 32, 2.4, 1], [38, 30, 2, 3], [34, 27, 2.6, 2], [30, 24, 2, 1]];
  let y = 0;
  for (const [w, d, h, c] of layers) {
    for (let i = 0; i < 6; i++) { // ragged edges
      const a = (i / 6) * Math.PI * 2;
      vox.box(x + Math.cos(a) * w * 0.38, y, z + Math.sin(a) * d * 0.38, w * 0.4, h, d * 0.4, shade(ROCK[c], 0.92 + rand() * 0.12));
    }
    vox.box(x, y, z, w * 0.82, h, d * 0.82, ROCK[c]);
    y += h;
  }
  physics.addBox(x - 20, x + 20, z - 16, z + 16, y);
  const top = y;
  // the skull, looking out over the field (towards +z)
  const S = 1.6;
  const put = (lx, ly, lz, w, h, d, c, rot) => vox.box(x + lx * S, top + ly * S, z + lz * S, w * S, h * S, d * S, c, rot);
  put(0, 0, 0, 12, 7, 12, BONE[0]);                 // the cranium
  put(0, 7, -1, 10, 2.5, 9, BONE[1]);
  put(0, 0.5, 8.5, 9, 5, 7, BONE[2]);               // the snout
  put(0, 2.5, 12.5, 7, 3, 3, BONE[0]);
  for (const s of [-1, 1]) {
    put(s * 3.4, 3.6, 5.8, 3.4, 3.4, 1, '#7a1a1a');  // eye sockets, dark red
    put(s * 3.4, 4.4, 5.6, 2, 1.8, 1, '#3a0a0a');
    put(s * 2, 3, 15.2, 1.6, 1.4, 0.6, '#3a2a1a');   // nostrils
    put(s * 6.4, 2.5, -1, 1.4, 4, 6, BONE[3]);        // cheek bones
    for (let t = 0; t < 5; t++) put(s * 3.8, -1, 6 + t * 2, 0.9, 1.8, 0.9, '#fffaf0'); // upper teeth
  }
  // the lower jaw, a little open
  put(0, -2.6, 6.5, 9, 1.8, 13, BONE[1], { rx: 0.12 });
  for (const s of [-1, 1]) for (let t = 0; t < 5; t++) put(s * 3.6, -1.4, 4 + t * 2.2, 0.8, 1.5, 0.8, '#fffaf0');
  // horns over the eyes
  for (const s of [-1, 1]) put(s * 4.2, 7.5, 3, 1.6, 4, 1.6, BONE[2], { rx: 0.5 });
  // ferns and palms growing up round it on the rock
  for (let i = 0; i < 10; i++) {
    const a = rand() * Math.PI * 2, r = 12 + rand() * 6;
    fern(vox, x + Math.cos(a) * r, z + Math.sin(a) * r, 0.9 + rand() * 0.5, rand, top);
  }
  cycad(vox, null, x - 15, z - 10, 1.3, rand, top);
  cycad(vox, null, x + 16, z - 8, 1.1, rand, top);
}

// ------------------------------------------------------------------ the skeleton

// A huge dinosaur skeleton lying on its side: a curve of vertebrae from the skull to the tail tip,
// ribs arching up out of the grass over its chest, the bones of its legs splayed out, and its skull.
function skeleton(scene, physics, { x, z, ry }, rand) {
  const v = new Voxels();
  const N = 34;
  const spineAt = (t) => { // local: +x towards the head
    const u = (t - 0.55) * 120;
    return { x: u, y: 2.2 + Math.sin(t * Math.PI) * 2.5, z: Math.sin(t * 5.2) * 7 * (1 - t * 0.4) };
  };
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1);
    const p = spineAt(t);
    const w = t < 0.25 ? 1.2 + t * 8 : t > 0.85 ? 3.2 - (t - 0.85) * 12 : 3.2; // thin tail, thick back, thin neck
    v.box(p.x, p.y - w / 2, p.z, w * 0.9, w, w, BONE[i % 4]);
    if (t > 0.25 && t < 0.8) v.box(p.x, p.y + w / 2, p.z, w * 0.4, w * 0.9, w * 0.4, BONE[(i + 1) % 4]); // spines on top
  }
  // ribs: arches over the chest, from one side of the spine up and over to the ground
  for (let r = 0; r < 9; r++) {
    const t = 0.42 + r * 0.035;
    const p = spineAt(t);
    const span = 9 - Math.abs(r - 4) * 0.8, hgt = 14 - Math.abs(r - 4) * 1.4;
    for (let k = 0; k <= 10; k++) {
      const a = (k / 10) * Math.PI;
      v.box(p.x, Math.sin(a) * hgt, p.z - Math.cos(a) * span, 1.1, 1.3, 1.4, BONE[(r + k) % 4], { rx: a - Math.PI / 2 });
    }
  }
  // legs: thigh, shin and foot bones splayed on the ground
  for (const [t, side, len] of [[0.35, 1, 1], [0.35, -1, 0.9], [0.62, 1, 0.75], [0.62, -1, 0.7]]) {
    const p = spineAt(t);
    const a = side * 0.9;
    v.box(p.x + 4, 1, p.z + side * 6 * len, 3, 2.2, 14 * len, BONE[0], { ry: a });
    v.box(p.x + 8, 0.6, p.z + side * 15 * len, 2.2, 1.8, 11 * len, BONE[1], { ry: a * 0.4 });
    for (let k = -1; k <= 1; k++) v.box(p.x + 10 + k * 1.6, 0.3, p.z + side * 21 * len, 1, 1, 4, BONE[2], { ry: k * 0.4 });
  }
  // the skull at the end of the neck
  const h = spineAt(1);
  v.box(h.x + 5, 0, h.z, 10, 6, 7, BONE[0]);
  v.box(h.x + 11, 0, h.z, 6, 4, 5, BONE[2]);
  v.box(h.x + 4, 3.4, h.z + 3.6, 3, 2.4, 0.6, '#5a2a1a');
  v.box(h.x + 8, -0.2, h.z, 10, 1.4, 6, BONE[1], { rz: -0.25 }); // the jaw, fallen open
  for (let k = 0; k < 4; k++) v.box(h.x + 9 + k * 1.8, 0.8, h.z + 2.2, 0.7, 1.4, 0.7, '#fffaf0');
  const mesh = v.mesh({ flat: true });
  const g = new THREE.Group();
  g.add(mesh);
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  scene.add(g);
  // the ribcage and the skull block the way
  for (const t of [0.46, 0.56]) {
    const p = spineAt(t);
    physics.addCircle(x + Math.cos(-ry) * p.x - Math.sin(-ry) * p.z, z + Math.sin(-ry) * p.x + Math.cos(-ry) * p.z, 9);
  }
}

// ------------------------------------------------------------------ plants and bones

function fern(vox, x, z, s, rand, y0 = 0) {
  const fronds = 6;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rand();
    const g = ['#3fbf3a', '#56d24a', '#2fa33a'][f % 3];
    for (let k = 0; k < 3; k++) {
      vox.box(x + Math.cos(a) * (1 + k * 1.8) * s, y0 + (2.4 - k * 0.7) * s, z + Math.sin(a) * (1 + k * 1.8) * s, 2.2 * s, 0.35 * s, (1.4 - k * 0.3) * s, g, { ry: -a, rz: 0.2 + k * 0.25 });
    }
  }
  vox.box(x, y0, z, 1 * s, 2.4 * s, 1 * s, '#2f8a2a');
}

// A cycad: a stout scaly trunk with a crown of long stiff fronds, like the video's palms.
function cycad(vox, physics, x, z, s, rand, y0 = 0) {
  const H = (16 + rand() * 9) * s; // a tall trunk
  for (let y = 0; y < H; y += 1.4 * s) {
    vox.box(x, y0 + y, z, 2.6 * s, 1.5 * s, 2.6 * s, (y / (1.4 * s)) % 2 < 1 ? '#8a5a2c' : '#a0703a', { ry: y * 0.4 });
  }
  const fronds = 9;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rand() * 0.3;
    const g = ['#3fbf3a', '#4ccc3f', '#2f9f32'][f % 3];
    for (let k = 0; k < 4; k++) {
      vox.box(x + Math.cos(a) * (1.6 + k * 2) * s, y0 + H + (1 + k * 0.6 - k * k * 0.32) * s, z + Math.sin(a) * (1.6 + k * 2) * s, 2.4 * s, 0.4 * s, (1.5 - k * 0.2) * s, shade(g, 1 - k * 0.04), { ry: -a, rz: 0.1 - k * 0.22 });
    }
  }
  vox.box(x, y0 + H, z, 2 * s, 1.4 * s, 2 * s, '#3aa836');
  if (physics) physics.addCircle(x, z, 1.5 * s);
}

function bonePile(vox, x, z, s, rand) {
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI;
    vox.box(x + (rand() - 0.5) * 3, i * 0.6, z + (rand() - 0.5) * 3, 5 * s, 0.9 * s, 0.9 * s, BONE[i], { ry: a });
    for (const e of [-1, 1]) vox.box(x + Math.cos(-a) * e * 2.5 * s, i * 0.6, z + Math.sin(-a) * e * 2.5 * s, 1.5 * s, 1.3 * s, 1.5 * s, BONE[(i + 1) % 4], { ry: a });
  }
}

// ------------------------------------------------------------------ the wall pictures

const DINO_TILES = () => tileSheet(3, (g, i, S) => {
  g.fillStyle = '#f2e2c0'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff2d8'; g.fillRect(10, 10, S - 20, S - 20);
  const cx = S / 2, cy = S / 2;
  if (i === 0) { // claw marks
    g.fillStyle = '#b8401e';
    for (let k = -1; k <= 1; k++) { g.beginPath(); g.moveTo(cx + k * 22 - 6, cy - 38); g.lineTo(cx + k * 22 + 6, cy - 38); g.lineTo(cx + k * 14 + 2, cy + 40); g.lineTo(cx + k * 14 - 4, cy + 40); g.fill(); }
  } else if (i === 1) { // an ammonite
    g.strokeStyle = '#8a6a4a'; g.lineWidth = 7; g.beginPath();
    for (let k = 0; k < 70; k++) { const a = k * 0.3, r = 3 + k * 0.58; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.stroke();
  } else { // a bone
    g.fillStyle = '#ffffff'; g.strokeStyle = '#b8a888'; g.lineWidth = 4;
    g.fillRect(cx - 34, cy - 7, 68, 14); g.strokeRect(cx - 34, cy - 7, 68, 14);
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { g.beginPath(); g.arc(cx + sx * 38, cy + sy * 9, 11, 0, Math.PI * 2); g.fill(); g.stroke(); }
  }
});

// ------------------------------------------------------------------ the T-Rex

// A giant green T-Rex built of blocks: a long heavy body held level, a row of pale spikes down its
// back and tail, a big head with yellow eyes under a heavy brow and a jaw full of teeth that snaps
// open, tiny arms, powerful legs with big clawed feet, and a long tail that balances it. It stomps;
// when it attacks it lunges, roaring, and bites.
export class TRex extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 22, reach: 44, room: 32, attackTime: 1.3, start: { x: -10, z: -2050 } });
    const G = '#4cc63a', G2 = '#3aa82e', BELLY = '#c8f07a', SPIKE = '#f4f0d8';
    const b = this.body;
    part(b, 9, 9, 16, G, V(0, 16, 0));               // the body
    part(b, 7, 5, 12, BELLY, V(0, 12.5, 0.6));
    part(b, 7, 7, 6, G2, V(0, 18.5, 8.5));            // chest and neck
    for (let i = 0; i < 9; i++) part(b, 1.4, 2.6 - Math.abs(i - 4) * 0.2, 1.4, SPIKE, V(0, 21.5 - (i > 5 ? (i - 5) * 0.8 : 0), 8 - i * 2.2));
    for (let i = 0; i < 8; i++) part(b, 1.6, 1.2, 1.6, G2, V((i % 2 ? 1 : -1) * 3.6, 17 + (i % 3), 6 - i * 2)); // scales
    // the head
    this.head = joint(b, V(0, 22, 10.5));
    part(this.head, 7, 6, 9, G, V(0, 1.5, 3.5));
    part(this.head, 6, 3.5, 6, G2, V(0, 0.8, 9));
    part(this.head, 7.4, 1.4, 4, G2, V(0, 4.6, 3)); // brow
    for (const s of [-1, 1]) {
      part(this.head, 0.6, 1.4, 1.8, '#ffd23a', V(s * 3.55, 3.2, 4.4), null, 0.2, { emissive: '#3a2a00' });
      part(this.head, 0.65, 1.2, 0.6, '#1a1a1a', V(s * 3.6, 3.2, 4.7));
      part(this.head, 0.5, 0.5, 0.5, '#1a1a1a', V(s * 1.4, 2.5, 11.9)); // nostrils
      for (let t = 0; t < 5; t++) part(this.head, 0.7, 1.2, 0.7, '#ffffff', V(s * 2.5, -1.4, 5 + t * 1.6)); // upper teeth
    }
    this.jaw = joint(this.head, V(0, -1, 1));
    part(this.jaw, 6, 1.8, 10.5, G2, V(0, -1, 5));
    part(this.jaw, 4.6, 0.4, 9, '#b8283a', V(0, 0, 5));
    for (const s of [-1, 1]) for (let t = 0; t < 5; t++) part(this.jaw, 0.6, 1, 0.6, '#ffffff', V(s * 2.2, 0.5, 4 + t * 1.6));
    // tiny arms
    this.arms = [];
    for (const s of [-1, 1]) {
      const a = joint(b, V(s * 3.8, 15.5, 8));
      part(a, 1.2, 3, 1.2, G2, V(0, -1.4, 0.6), V(0.5, 0, 0));
      part(a, 1, 0.6, 1.4, SPIKE, V(0, -2.9, 1.6));
      this.arms.push(a);
    }
    // legs: thigh, shin, foot
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = joint(b, V(s * 4.6, 14, -2));
      part(hip, 4.4, 8, 6.4, G, V(0, -2.6, 0.4));
      const knee = joint(hip, V(0, -6.4, -0.6));
      part(knee, 3, 6, 3, G2, V(0, -3, -0.6));
      const ankle = joint(knee, V(0, -6, -0.8));
      part(ankle, 4.2, 1.6, 6, G, V(0, -0.8, 1.6));
      for (let k = -1; k <= 1; k++) part(ankle, 0.9, 0.9, 1.6, SPIKE, V(k * 1.4, -1.1, 5));
      this.legs.push({ hip, knee, ankle, s });
    }
    // the tail: a chain of blocks, thinning to the tip, with spikes
    this.tail = [];
    let parent = joint(b, V(0, 17, -8));
    for (let i = 0; i < 7; i++) {
      const seg = joint(parent, i ? V(0, 0, -4) : V());
      const w = 7 - i * 0.85;
      part(seg, w, w * 0.9, 4.4, i % 2 ? G : G2, V(0, -i * 0.25, -2));
      part(seg, 1.1, 1.6, 1.1, SPIKE, V(0, w * 0.45 + 0.6, -2));
      seg.rotation.x = -0.05; // drooping a little towards the tip
      this.tail.push(seg);
      parent = seg;
    }
    this.root.scale.setScalar(2.1); // a huge T-Rex
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.s > 0 ? Math.PI : 0));
      l.hip.rotation.x = w * 0.5 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.7 * move;
      l.ankle.rotation.x = -Math.max(0, -w) * 0.3 * move;
    }
    const st = this.strike;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.6 * move + Math.sin(time * 1.4) * 0.12;
    this.body.rotation.x = st * 0.18;          // lunges forward
    this.body.rotation.z = Math.sin(ph) * 0.03 * move;
    this.jaw.rotation.x = 0.08 + st * 0.75 + (this.mode === 'chase' ? 0.15 : 0);
    let yaw = Math.sin(time * 0.6) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
    this.head.rotation.x = -st * 0.25 + Math.sin(ph * 2) * 0.03 * move;
    this.arms.forEach((a, i) => { a.rotation.x = Math.sin(time * 3 + i) * 0.2; });
    this.tail.forEach((seg, i) => {
      seg.rotation.y = Math.sin(time * 1.3 - i * 0.5 + ph * 0.5) * 0.07 * (1 + move);
      seg.rotation.x = -0.05 + st * 0.04;
    });
  }
}

// ------------------------------------------------------------------ all of it

export function buildDino(scene, physics, zone) {
  const rand = rng(5551);
  const vox = new Voxels();
  const tiles = new Geo();
  const water = canalAndBridge(vox, zone, physics, rand);
  const { skull, skeleton: sk } = DINO_PLACES;

  skullRock(vox, physics, skull, rand);
  skeleton(scene, physics, sk, rand);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || (Math.abs(x - skull.x) < 25 + pad && Math.abs(z - skull.z) < 21 + pad)
    || Math.hypot(x - sk.x, z - sk.z) < 48 + pad;
  const spots = spotter(zone, rand, avoid);

  // cycads along the walls and about the field, ferns everywhere, bones and boulders
  for (const s of [-1, 1]) {
    for (let z = zone.maxZ - 18; z > zone.minZ + 12; z -= 26 + rand() * 24) {
      const x = s * (136 - rand() * 8);
      if (spots.free(x, z, 5)) { cycad(vox, physics, x, z, 1.5 + rand() * 0.6, rand); spots.take(x, z, 9); }
    }
  }
  for (let i = 0; i < 14; i++) { const p = spots.find(7); if (p) cycad(vox, physics, p[0], p[1], 1.3 + rand() * 0.6, rand); }
  for (let i = 0; i < 40; i++) { const p = spots.find(3); if (p) fern(vox, p[0], p[1], 1.3 + rand() * 0.8, rand); }
  for (let i = 0; i < 10; i++) { const p = spots.find(4); if (p) bonePile(vox, p[0], p[1], 0.9 + rand() * 0.5, rand); }
  for (let i = 0; i < 10; i++) {
    const p = spots.find(4); if (!p) continue;
    vox.box(p[0], 0, p[1], 5, 3, 4, '#c8a06a', { ry: rand() * 3 });
    vox.box(p[0] + 1, 3, p[1], 3, 1.6, 3, '#d8b47a', { ry: rand() * 3 });
  }

  const sheet = DINO_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: '#ffffff', inner: '#2fc6c8' });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  scene.add(tileMesh(tiles, sheet));
  const sheen = buildSheen(water.rects);
  scene.add(sheen.mesh);
  return { avoid, inWater: water.inWater, update: sheen.update };
}
