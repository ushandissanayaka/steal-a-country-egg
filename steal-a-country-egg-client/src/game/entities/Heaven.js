// Stage 9, the Heaven Zone, as in the reference video: a white floor of cloud, walls of white cloud
// trimmed with gold and hung with golden-framed pictures (suns, stars, clouds, rainbows) and golden
// crosses and stars, a pale sky-blue canal across the start of the zone with a white bridge railed in
// gold, and past it a golden temple (white columns on a blue base under a gold roof), a white castle
// with gold-edged walls and gold and sky-blue spires, golden harps, golden lamp posts with stars on
// top, rainbows arching out of little clouds and banks of cloud. A winged god in white and gold
// armour, a golden spiked helm and a halo, holding a staff topped with a golden star, guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng } from '../util/geometry.js';
import { glowSprite } from '../util/realistic.js';
import { canalAndBridge, sheenFor, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, partMat, joint, Geo, V } from '../util/stageKit.js';

const GOLD = '#ffd23a', GOLD2 = '#f0b81a', WHITE = '#ffffff', SKY = '#7cc6ff';
const CLOUD = ['#ffffff', '#f4f7ff', '#e8eefc'];
const RAINBOW = ['#ff5a6a', '#ff9a3a', '#ffd23a', '#5ad84a', '#5ac8ff', '#b06aff'];

export const HEAVEN_PLACES = {
  temple: { x: 85, z: -4720 },
  castle: { x: -88, z: -5040, k: 1.8 }, // the palace, built k times its plan
  harps: [[125, -4640], [-30, -4900]],
};

// ------------------------------------------------------------------ props

function cloudPuff(vox, x, y, z, s, rand) {
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 2.4 * s, w = (2.4 + rand() * 2.4) * s;
    vox.box(x + Math.cos(a) * r, y + rand() * 1.4 * s, z + Math.sin(a) * r, w, w * 0.7, w, CLOUD[i % 3]);
  }
}

// A golden temple: a stepped base of sky blue edged in gold, a ring of white columns with gold capitals,
// a gold architrave and a gold pitched roof with a white pediment and a sun disc.
function goldTemple(vox, sprites, physics, { x, z }) {
  const W = 36, D = 26;
  vox.box(x, 0, z, W + 10, 1.6, D + 10, '#4a7ae8');
  vox.box(x, 1.6, z, W + 6, 1.6, D + 6, '#6a9af0');
  vox.box(x, 3.2, z, W + 2, 1, D + 2, GOLD);
  const base = 4.2, CH = 18;
  for (let i = 0; i < 6; i++) for (const sd of [-1, 1]) {
    const cx = x - W / 2 + 2 + i * (W - 4) / 5, cz = z + sd * (D / 2 - 2);
    vox.box(cx, base, cz, 2.8, CH, 2.8, WHITE);
    vox.box(cx, base, cz, 3.4, 0.8, 3.4, GOLD);
    vox.box(cx, base + CH - 0.8, cz, 3.6, 0.8, 3.6, GOLD);
    physics.addCircle(cx, cz, 1.6);
  }
  for (let i = 1; i < 3; i++) for (const sd of [-1, 1]) { // and down the sides
    const cx = x + sd * (W / 2 - 2), cz = z - D / 2 + 2 + i * (D - 4) / 3;
    vox.box(cx, base, cz, 2.8, CH, 2.8, WHITE);
    vox.box(cx, base + CH - 0.8, cz, 3.6, 0.8, 3.6, GOLD);
  }
  vox.box(x, base, z, W - 10, CH, D - 10, '#eef2ff'); // the inner hall
  vox.box(x, base, z + (D - 10) / 2 + 0.1, 6, 10, 0.4, '#c8d8ff');
  const top = base + CH;
  vox.box(x, top, z, W + 2, 2.2, D + 2, GOLD2);
  vox.box(x, top + 2.2, z, W + 1, 0.6, D + 1, WHITE);
  for (let k = 0; k < 6; k++) { // the pitched roof
    const w = (D + 4) * (1 - k / 6);
    vox.box(x, top + 2.8 + k * 1.4, z, W + 4, 1.4, w, k % 2 ? GOLD : GOLD2);
  }
  for (let k = 0; k < 5; k++) vox.box(x, top + 2.8 + k * 1.4, z + D / 2 + 2.1 - k * 2.4, W - 4, 1.4, 0.5, WHITE); // the pediment
  vox.box(x, top + 5, z + D / 2 + 2.4, 4, 4, 0.6, GOLD);
  const g = glowSprite('#fff0a0', 26, 0.4); g.position.set(x, top + 6, z + D / 2 + 3); sprites.push(g);
  physics.addBox(x - (W - 10) / 2, x + (W - 10) / 2, z - (D - 10) / 2, z + (D - 10) / 2);
  physics.addSurface(x - W / 2 - 5, x + W / 2 + 5, z - D / 2 - 5, z + D / 2 + 5, 1.6);
}

// A white castle: a keep and towers edged in gold, with gold and sky-blue spires.
function castle(vox, physics, { x, z }) {
  const W = 34, D = 26, H = 24;
  vox.box(x, 0, z, W, H, D, WHITE);
  for (let i = 0; i < 7; i++) vox.box(x - W / 2 + 2.4 + i * (W - 4.8) / 6, H, z + D / 2 - 1, 2.6, 2.6, 2, '#f2f6ff');
  vox.box(x, H - 1, z, W + 0.6, 0.8, D + 0.6, GOLD);
  vox.box(x, 0, z + D / 2 + 0.1, 8, 13, 0.5, '#c8d8ff');
  vox.box(x, 13, z + D / 2 + 0.2, 10, 1.2, 0.6, GOLD);
  const towers = [[-1, -1, 38, SKY], [1, -1, 34, GOLD], [-1, 1, 30, GOLD], [1, 1, 36, SKY], [0, 0, 46, GOLD]];
  for (const [dx, dz, th, c] of towers) {
    const tx = x + dx * W / 2, tz = z + dz * D / 2, w = dx || dz ? 8 : 10;
    vox.box(tx, 0, tz, w, th, w, WHITE);
    vox.box(tx, th - 1.6, tz, w + 1.2, 1.6, w + 1.2, GOLD);
    for (let k = 0; k < 6; k++) vox.box(tx, th + k * 2, tz, (w - k * 1.5) * 0.9, 2, (w - k * 1.5) * 0.9, c); // the spire
    vox.box(tx, th + 12, tz, 0.6, 3, 0.6, GOLD);
    for (let k = 0; k < 2; k++) vox.box(tx + (dx || 1) * w / 2, 10 + k * 10, tz, 0.4, 3, 1.6, SKY);
  }
  physics.addBox(x - W / 2 - 5, x + W / 2 + 5, z - D / 2 - 5, z + D / 2 + 5);
}

function harp(vox, physics, x, z) {
  vox.box(x, 0, z, 7, 1.6, 5, '#4a7ae8');
  vox.box(x, 1.6, z, 6, 0.6, 4, GOLD);
  vox.box(x - 2.4, 2.2, z, 1.4, 14, 1.4, GOLD);                    // the pillar
  for (let k = 0; k < 7; k++) vox.box(x - 2 + k * 0.8, 13 - Math.sin(k / 6 * Math.PI) * 2.4 + k * 0.4, z, 1.2, 1.4, 1.4, GOLD2); // the curved neck
  vox.box(x + 2.2, 2.2, z, 1.2, 6, 1.2, GOLD);                      // the sound box
  vox.box(x + 2.6, 8, z, 1.4, 3, 1.4, GOLD, { rz: -0.3 });
  for (let k = 0; k < 6; k++) vox.box(x - 1.6 + k * 0.7, 3, z, 0.12, 9 + Math.sin(k / 5 * Math.PI) * 1.6 - k * 0.6, 0.12, '#fff6c8'); // strings
  physics.addCircle(x, z, 3);
}

function lampPost(vox, sprites, x, z) {
  vox.box(x, 0, z, 2.4, 1, 2.4, GOLD2);
  vox.box(x, 1, z, 0.9, 13, 0.9, GOLD);
  for (const [dx, dy] of [[0, 2.4], [1.6, 0], [-1.6, 0], [0, -1.6]]) vox.box(x + dx * 0.6, 15 + dy * 0.6, z, 1.2, 1.2, 1, GOLD); // a star
  vox.box(x, 15, z, 2, 2, 1.2, '#fff0a0');
  const g = glowSprite('#fff0a0', 8, 0.6); g.position.set(x, 15.5, z); sprites.push(g);
}

function rainbow(vox, x, z, s, ry) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  RAINBOW.forEach((col, k) => {
    const r = (9 - k * 0.9) * s;
    for (let i = 0; i <= 12; i++) {
      const a = (i / 12) * Math.PI, u = Math.cos(a) * r;
      vox.box(x + u * c, Math.sin(a) * r, z + u * sn, 1.4 * s, 1 * s, 1 * s, col, { ry: -ry });
    }
  });
}

const HEAVEN_TILES = () => tileSheet(4, (g, i, S) => {
  g.fillStyle = '#ffd23a'; g.fillRect(0, 0, S, S);
  g.fillStyle = i === 3 ? '#ffffff' : '#7cc6ff'; g.fillRect(10, 10, S - 20, S - 20);
  const cx = S / 2, cy = S / 2;
  if (i === 0) { // a sun
    g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(cx, cy, 22, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffd23a'; g.lineWidth = 6;
    for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 30, cy + Math.sin(a) * 30); g.lineTo(cx + Math.cos(a) * 44, cy + Math.sin(a) * 44); g.stroke(); }
  } else if (i === 1) { // a star
    g.fillStyle = '#ffd23a'; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 18 : 42; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.fill();
  } else if (i === 2) { // a cloud
    g.fillStyle = '#ffffff';
    for (const [ox, oy, r] of [[-20, 8, 18], [0, -4, 24], [22, 8, 18]]) { g.beginPath(); g.arc(cx + ox, cy + oy, r, 0, Math.PI * 2); g.fill(); }
    g.fillRect(cx - 38, cy + 8, 76, 18);
  } else { // a rainbow
    RAINBOW.forEach((c, k) => { g.strokeStyle = c; g.lineWidth = 7; g.beginPath(); g.arc(cx, cy + 26, 46 - k * 7, Math.PI, 0); g.stroke(); });
  }
});

// ------------------------------------------------------------------ the winged god

// A towering winged god of blocks: armour of white plates edged in gold, a golden helm crowned with
// spikes and a stern face with glowing eyes, a halo over its head, a gold belt and greaves, and two
// huge wings of layered white feathers edged in gold. In one hand it holds a tall golden staff with a
// shining star at its top. It strides along; when it attacks it raises the staff and brings it down,
// its wings flaring.
export class WingedGod extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 18, reach: 56, room: 38, attackTime: 1.5, start: { x: -10, z: -4800 } });
    const b = this.body;
    const shine = { metalness: 0.35, roughness: 0.3 };
    part(b, 9, 9, 6, WHITE, V(0, 22, 0));                          // the chest plate
    part(b, 9.4, 1, 6.4, GOLD, V(0, 26.2, 0), null, 0.3, shine);
    part(b, 3, 3, 0.4, GOLD, V(0, 22.5, 3.1), null, 0.3, shine);   // a gold star on the chest
    part(b, 7.4, 4, 5, WHITE, V(0, 15.6, 0));
    part(b, 8, 1.2, 5.6, GOLD, V(0, 17.6, 0), null, 0.3, shine);   // belt
    for (const sd of [-1, 1]) part(b, 3.6, 4, 0.6, '#f2f6ff', V(sd * 2, 12.4, 2.6)); // tassets
    // head: helm, face, halo
    this.head = joint(b, V(0, 27, 0));
    // a great gold ring standing round its head, with a thinner one inside it and rays between them
    const ringMat = partMat(GOLD, 0.25, { metalness: 0.5, emissive: '#ffb21a', emissiveIntensity: 0.6 });
    const ringOuter = new THREE.Mesh(new THREE.TorusGeometry(6.4, 0.7, 10, 40), ringMat);
    const ringInner = new THREE.Mesh(new THREE.TorusGeometry(5, 0.3, 8, 36), ringMat);
    for (const m of [ringOuter, ringInner]) { m.position.set(0, 2.6, -1.4); m.castShadow = true; this.head.add(m); }
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const ray = part(this.head, 0.35, k % 2 ? 1.4 : 2.2, 0.3, '#fff0a0', V(Math.cos(a) * 7.6, 2.6 + Math.sin(a) * 7.6, -1.4), V(0, 0, a - Math.PI / 2), 0.3, { emissive: '#ffd23a', emissiveIntensity: 0.9 });
      ray.castShadow = false;
    }
    const ringGlow = glowSprite('#fff0a0', 22, 0.45); ringGlow.position.set(0, 2.6, -1.8); this.head.add(ringGlow);
    part(this.head, 4.6, 4.6, 4.6, GOLD, V(0, 2.6, 0), null, 0.3, shine);
    part(this.head, 3.4, 2.4, 0.3, '#f6e0c0', V(0, 2.2, 2.35));
    for (const sd of [-1, 1]) part(this.head, 1, 0.5, 0.2, '#1a1a1a', V(sd * 0.8, 2.6, 2.55)); // visor eyes
    for (let k = 0; k < 7; k++) { // a crown of spikes
      const a = (k / 6) * Math.PI;
      part(this.head, 0.7, 2.4 + (k === 3 ? 1.4 : 0), 0.7, GOLD2, V(Math.cos(a) * 2.2, 5.4 + (k === 3 ? 0.7 : 0), -Math.sin(a) * 0.4 + 1), null, 0.3, shine);
    }
    for (let k = 0; k < 14; k++) { const a = (k / 14) * Math.PI * 2; part(this.head, 1, 0.4, 0.4, '#fff0a0', V(Math.cos(a) * 3.4, 7.4, Math.sin(a) * 3.4 - 0.6), null, 0.3, { emissive: '#ffd23a', emissiveIntensity: 0.9 }); }
    // arms; the right holds the staff
    this.arms = [];
    for (const sd of [-1, 1]) {
      const sh = joint(b, V(sd * 5.8, 24.5, 0));
      part(sh, 3.6, 3, 3.6, GOLD, V(sd * 0.4, 0.6, 0), null, 0.3, shine);          // pauldron
      part(sh, 2.4, 6, 2.4, WHITE, V(0, -3, 0));
      const el = joint(sh, V(0, -6, 0));
      part(el, 2.2, 5, 2.2, '#f2f6ff', V(0, -2.4, 0.4));
      part(el, 2.6, 1, 2.6, GOLD, V(0, -0.6, 0.4), null, 0.3, shine);
      part(el, 2.2, 2, 2.2, '#f6e0c0', V(0, -5.6, 0.6));
      this.arms.push({ sh, el, sd });
    }
    const hand = this.arms[1].el;
    this.staff = joint(hand, V(0, -5.6, 1.4));
    part(this.staff, 0.8, 34, 0.8, GOLD, V(0, 6, 0), null, 0.25, shine);
    for (const [dx, dy] of [[0, 2.4], [1.8, 0], [-1.8, 0], [0, -2.4], [1.2, 1.2], [-1.2, 1.2], [1.2, -1.2], [-1.2, -1.2]]) part(this.staff, 1.6, 1.6, 1, GOLD, V(dx, 23 + dy, 0), null, 0.25, { emissive: '#ffb21a', emissiveIntensity: 0.5 });
    part(this.staff, 2.2, 2.2, 1.2, '#fff6c8', V(0, 23, 0), null, 0.2, { emissive: '#ffe680', emissiveIntensity: 1 });
    const star = glowSprite('#fff0a0', 14, 0.75);
    star.position.set(0, 23, 0);
    this.staff.add(star);
    // legs
    this.legs = [];
    for (const sd of [-1, 1]) {
      const hip = joint(b, V(sd * 2.2, 13.6, 0));
      part(hip, 3, 6.4, 3.2, WHITE, V(0, -3, 0));
      const knee = joint(hip, V(0, -6.4, 0));
      part(knee, 2.8, 6, 3, GOLD, V(0, -3, 0.2), null, 0.3, shine);                  // greaves
      part(knee, 3, 1.2, 4.4, WHITE, V(0, -6.6, 0.8));
      this.legs.push({ hip, knee, sd });
    }
    // wings like a dragon's: a long gold arm bone, three gold finger bones fanning out from its end,
    // and white membrane stretched between them, edged and veined in gold
    this.wings = [];
    for (const sd of [-1, 1]) {
      const w = joint(b, V(sd * 3, 25, -3.2));
      const arm = joint(w, V());
      part(arm, 14, 1.4, 1.4, GOLD, V(sd * 7, 0, 0), null, 0.3, shine);
      part(arm, 2, 2, 2, GOLD2, V(sd * 14, 0, 0), null, 0.3, shine);                  // the joint
      const tip = joint(arm, V(sd * 14, 0, 0));
      tip.rotation.z = sd * 0.1;
      for (let f = 0; f < 3; f++) {
        const fing = joint(tip, V());
        fing.rotation.y = sd * (0.45 + f * 0.5);
        part(fing, 16 - f * 2.4, 0.8, 0.8, GOLD, V(sd * (8 - f * 1.2), 0, 0), null, 0.3, shine);
        part(fing, 1.2, 1.2, 1.6, GOLD2, V(sd * (16 - f * 2.4), 0, 0), null, 0.3, shine);  // a gold claw at each tip
      }
      for (let p = 0; p < 5; p++) { // membrane along the arm, pearly white, a gold vein through each panel
        part(arm, 2.8, 0.25, 13 - p * 1.3, p % 2 ? '#ffffff' : '#f4f2ff', V(sd * (1.6 + p * 2.8), -0.2, -6.4 + p * 0.65));
        part(arm, 0.3, 0.3, 12 - p * 1.3, GOLD, V(sd * (2.9 + p * 2.8), -0.05, -6.4 + p * 0.65));
      }
      for (let p = 0; p < 4; p++) { // and between the fingers
        part(tip, 3.6, 0.25, 11 - p * 2.2, p % 2 ? '#ffffff' : '#f4f2ff', V(sd * (2 + p * 3.4), -0.2, -5.4 - p * 0.4));
        part(tip, 0.3, 0.3, 10 - p * 2.2, GOLD, V(sd * (3.6 + p * 3.4), -0.05, -5.4 - p * 0.4));
      }
      part(arm, 28, 0.4, 0.5, GOLD, V(sd * 14, -0.2, -13), null, 0.3, shine);         // the gold trailing edge
      w.scale.setScalar(1.7); // huge wings
      this.wings.push({ w, tip, sd });
    }
    this.root.scale.setScalar(2.6); // as tall as the walls
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.sd > 0 ? Math.PI : 0));
      l.hip.rotation.x = w * 0.45 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.55 * move;
    }
    const st = this.strike;
    const [left, right] = this.arms;
    left.sh.rotation.x = Math.sin(ph) * 0.35 * move;
    left.sh.rotation.z = -0.15;
    right.sh.rotation.x = -0.35 - st * 2.2;
    right.el.rotation.x = -0.4 + st * 0.6;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.4 * move + Math.sin(time * 1.2) * 0.4 + st * 1.5;
    // the wings come out of its back and spread wide to both sides: the bones reach straight out
    // left and right (swept back a little), and the membrane is tilted up behind them so it shows
    // from the front. They flap up and down all the time: slowly standing, faster walking, hard
    // when it chases or strikes.
    const chasing = this.mode === 'chase';
    const rate = st > 0 ? 9 : chasing ? 6 : 2.2 + move * 2.5;
    const amp = st > 0 ? 0.55 : chasing ? 0.45 : 0.32;
    this.flapT = (this.flapT || 0) + dt * rate;
    const beat = Math.sin(this.flapT) * amp;
    for (const w of this.wings) {
      w.w.rotation.x = 0.95;
      w.w.rotation.y = w.sd * 0.22;
      w.w.rotation.z = w.sd * (0.08 + st * 0.15 + beat);
      w.tip.rotation.y = w.sd * 0.15;
    }
    let yaw = Math.sin(time * 0.5) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
  }
}

// ------------------------------------------------------------------ all of it

export function buildHeaven(scene, physics, zone) {
  const rand = rng(9991);
  const vox = new Voxels();
  const tiles = new Geo();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { temple: TP, castle: CS, harps } = HEAVEN_PLACES;

  goldTemple(vox, sprites, physics, TP);
  { // build the palace through a proxy that scales it by k about its centre
    const K = CS.k, sx = (x) => CS.x + (x - CS.x) * K, sz = (z) => CS.z + (z - CS.z) * K;
    castle({ box: (x, y, z, w, h, d, c, o) => vox.box(sx(x), y * K, sz(z), w * K, h * K, d * K, c, o) },
      { addBox: (a, b, c, d) => physics.addBox(sx(a), sx(b), sz(c), sz(d)) }, CS);
  }
  for (const [x, z] of harps) harp(vox, physics, x, z);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || (Math.abs(x - TP.x) < 24 + pad && Math.abs(z - TP.z) < 19 + pad)
    || (Math.abs(x - CS.x) < 23 * CS.k + pad && Math.abs(z - CS.z) < 19 * CS.k + pad)
    || harps.some(([hx, hz]) => Math.hypot(hx - x, hz - z) < 5 + pad);
  const spots = spotter(zone, rand, avoid);

  // gold crosses and stars along the tops of the walls, cloud banks at their feet
  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 20; z > zone.minZ + 15; z -= 30 + rand() * 20) {
      const fx = sd * 148.5, y = 40 + rand() * 8;
      vox.box(fx, y, z, 1, 7, 1.6, GOLD);
      vox.box(fx, y + 4, z, 1, 1.6, 5, GOLD);
      const x = sd * (138 - rand() * 6);
      if (spots.free(x, z, 4)) { cloudPuff(vox, x, 0, z, 1.6 + rand(), rand); spots.take(x, z, 6); }
    }
  }
  for (let i = 0; i < 10; i++) { const p = spots.find(4); if (p) lampPost(vox, sprites, p[0], p[1]); }
  for (let i = 0; i < 8; i++) { const p = spots.find(10); if (p) { rainbow(vox, p[0], p[1], 0.8 + rand() * 0.4, rand() * Math.PI); cloudPuff(vox, p[0] - 7, 0, p[1], 1.2, rand); cloudPuff(vox, p[0] + 7, 0, p[1], 1.2, rand); } }
  for (let i = 0; i < 24; i++) { const p = spots.find(4); if (p) cloudPuff(vox, p[0], 0, p[1], 1 + rand() * 1.2, rand); }

  const sheet = HEAVEN_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: GOLD, inner: '#ffffff', every: 30 });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  scene.add(tileMesh(tiles, sheet));
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.8 + 0.2 * Math.sin(time * 2 + i)); });
    },
  };
}
