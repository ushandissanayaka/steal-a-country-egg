// Stage 3, the Snow Zone, as in the reference video: snow underfoot, ice walls hung with icicles
// under a thick snow top and frozen fish set in ice blocks along them, an icy canal across the start
// of the zone with a wooden bridge, and past it igloos (domes of snow blocks with a dark doorway and
// a wreath with a red bow over it), snowmen in top hats and red scarves, snowy pine trees, great
// clusters of blue ice crystals, snowball piles and presents. A giant yeti guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { canalAndBridge, buildSheen, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, joint, Geo, V } from '../util/stageKit.js';

const SNOW = ['#ffffff', '#f2f8ff', '#e6f0fb'];
const ICE = ['#8fd4ff', '#6cc2fa', '#a8e0ff', '#57b0f0'];

export const SNOW_PLACES = {
  igloos: [[92, -850, 1.1], [-98, -985, 1.25], [70, -1050, 0.95]],
  crystals: [[-110, -800, 1.4], [125, -935, 1.1], [-40, -1060, 1.3], [-125, -700, 1], [118, -720, 0.9]],
  // the pines stand together in three groves (x, z, radius), not scattered everywhere
  groves: [[50, -815, 24], [-88, -920, 26], [112, -1010, 22]],
};

// ------------------------------------------------------------------ props

function igloo(vox, physics, x, z, s, rand) {
  const R = 13 * s;
  const rings = 7;
  for (let r = 0; r < rings; r++) {
    const a0 = (r / rings) * Math.PI / 2, a1 = ((r + 1) / rings) * Math.PI / 2;
    const y = Math.sin(a0) * R, h = (Math.sin(a1) - Math.sin(a0)) * R;
    const rr = Math.cos((a0 + a1) / 2) * R;
    const n = Math.max(5, Math.round(rr * 0.75));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + (r % 2 ? Math.PI / n : 0);
      if (Math.cos(a) > 0.86 && y < R * 0.55) continue; // leave the doorway open
      const w = (2 * Math.PI * rr) / n;
      vox.box(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, 2.4 * s, h - 0.12, w - 0.15, SNOW[(i + r) % 3], { ry: -a });
    }
  }
  vox.box(x, R * 0.98, z, 3 * s, 1.6 * s, 3 * s, '#ffffff');
  vox.box(x, 0, z, R * 1.7, R * 0.95, R * 1.7, '#eaf3fd'); // the inside (filled)
  // the entrance tunnel, facing +x, with a dark doorway
  const tx = x + R * 0.95;
  for (let k = 0; k < 3; k++) {
    const kx = tx + k * 2.6 * s;
    vox.box(kx, 0, z - 4.6 * s, 2.5 * s, 7.4 * s, 1.8 * s, SNOW[k % 3]);
    vox.box(kx, 0, z + 4.6 * s, 2.5 * s, 7.4 * s, 1.8 * s, SNOW[(k + 1) % 3]);
    vox.box(kx, 7.4 * s, z, 2.5 * s, 1.8 * s, 11 * s, SNOW[(k + 2) % 3]);
  }
  vox.box(tx + 3.4 * s, 0, z, 1, 7.2 * s, 7.4 * s, '#141a2a');
  // a wreath over the door, with a red bow
  const wx = tx + 6.8 * s, wy = 9.4 * s;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    vox.box(wx, wy + Math.sin(a) * 1.6 * s, z + Math.cos(a) * 1.6 * s, 0.8, 1 * s, 1 * s, i % 2 ? '#2f9a3a' : '#3fb84a');
  }
  vox.box(wx + 0.3, wy - 1.8 * s, z, 0.8, 1 * s, 2.2 * s, '#e8333a');
  physics.addCircle(x, z, R * 0.98);
  physics.addBox(tx, tx + 8 * s, z - 5.5 * s, z + 5.5 * s);
}

function snowman(vox, physics, x, z, s, face, rand) {
  const balls = [[5.6, 0], [4.2, 5], [3.2, 8.8]];
  for (const [w, y] of balls) {
    vox.box(x, y * s, z, w * s, w * 0.92 * s, w * s, '#ffffff');
    vox.box(x, y * s + w * 0.2 * s, z, w * 1.1 * s, w * 0.5 * s, w * 0.8 * s, '#f2f8ff');
  }
  const fx = Math.cos(face), fz = Math.sin(face);
  const hy = 8.8 * s;
  // coal eyes, carrot nose, buttons
  for (const o of [-0.7, 0.7]) vox.box(x + fx * 1.62 * s - fz * o * s, hy + 1.9 * s, z + fz * 1.62 * s + fx * o * s, 0.5 * s, 0.5 * s, 0.5 * s, '#1a1a1a');
  vox.box(x + fx * 2.3 * s, hy + 1.2 * s, z + fz * 2.3 * s, 1.8 * s, 0.5 * s, 0.5 * s, '#ff8a1f', { ry: -face });
  for (const by of [5.6, 6.8, 8]) vox.box(x + fx * 2.15 * s, by * s, z + fz * 2.15 * s, 0.5 * s, 0.5 * s, 0.5 * s, '#1a1a1a');
  // scarf and hat
  vox.box(x, hy - 0.2 * s, z, 3.8 * s, 0.9 * s, 3.8 * s, '#e8333a');
  vox.box(x + fx * 1.6 * s + fz * 1 * s, hy - 2 * s, z + fz * 1.6 * s - fx * 1 * s, 0.9 * s, 2.2 * s, 0.6 * s, '#e8333a', { ry: -face });
  vox.box(x, hy + 3 * s, z, 3.8 * s, 0.4 * s, 3.8 * s, '#1a1a1a');
  vox.box(x, hy + 3.4 * s, z, 2.6 * s, 2.6 * s, 2.6 * s, '#1a1a1a');
  vox.box(x, hy + 3.6 * s, z, 2.7 * s, 0.5 * s, 2.7 * s, '#c8333a');
  // stick arms
  for (const o of [-1, 1]) vox.box(x - fz * o * 3.4 * s, 6.2 * s, z + fx * o * 3.4 * s, 0.4 * s, 0.4 * s, 3.4 * s, '#6a4423', { ry: -face, rx: o * 0.6 });
  physics.addCircle(x, z, 2.8 * s);
}

// A snowy pine: a trunk and six tiers of dark green, each tier capped with snow drooping over its
// edges. lean (radians) tips the whole tree over towards angle a, so some trees stand at an angle.
function pine(vox, physics, x, z, s, rand, lean = 0, a = 0) {
  const t = Math.tan(lean), dx = Math.cos(a), dz = Math.sin(a);
  const rot = { rx: lean * dz, rz: -lean * dx };
  // a box whose middle is at height cy is moved over by how far the lean carries that height
  const put = (ox, y, oz, w, h, d, c) => {
    const off = (y + h / 2) * t;
    vox.box(x + ox + dx * off, y, z + oz + dz * off, w, h, d, c, rot);
  };
  put(0, 0, 0, 2.4 * s, 6 * s, 2.4 * s, '#6a4423');
  put(0, 0, 0, 3.4 * s, 1.2 * s, 3.4 * s, '#5a3a1e'); // roots
  const tiers = 6;
  for (let k = 0; k < tiers; k++) {
    const w = (14 - k * 2.1) * s, y = (4.5 + k * 3.8) * s;
    const g = ['#2f8a4a', '#2a7a42', '#348f50'][k % 3];
    put(0, y, 0, w, 3.4 * s, w, g);
    put(0, y + 3.4 * s, 0, w * 0.9, 0.9 * s, w * 0.9, '#ffffff'); // snow on each tier
    for (let q = 0; q < 5; q++) { // snow drooping over the edges
      const b = (q / 5) * Math.PI * 2 + k;
      put(Math.cos(b) * w * 0.42, y + 2.2 * s, Math.sin(b) * w * 0.42, 2 * s, 1.6 * s, 2 * s, '#f2f8ff');
    }
  }
  put(0, (4.5 + tiers * 3.8) * s, 0, 2 * s, 2.4 * s, 2 * s, '#ffffff');
  physics.addCircle(x, z, 2 * s);
}

// A cluster of ice crystals: tall leaning shards, the middle one tallest.
function crystals(ice, physics, x, z, s, rand) {
  const shards = 7;
  for (let i = 0; i < shards; i++) {
    const a = (i / shards) * Math.PI * 2 + rand() * 0.5;
    const r = i === 0 ? 0 : (5 + rand() * 6) * s;
    const h = (i === 0 ? 36 : 12 + rand() * 18) * s, w = (i === 0 ? 9 : 4 + rand() * 4) * s;
    const cx = x + Math.cos(a) * r, cz = z + Math.sin(a) * r;
    const lean = i === 0 ? 0 : 0.18 + rand() * 0.2;
    const c = ICE[Math.floor(rand() * ICE.length)];
    const tilt = { rx: Math.sin(a) * lean, rz: -Math.cos(a) * lean, ry: rand() * 3 };
    ice.box(cx, -1, cz, w, h * 0.7, w, c, tilt);
    ice.box(cx + Math.cos(a) * h * 0.7 * lean, h * 0.68 - 1, cz + Math.sin(a) * h * 0.7 * lean, w * 0.6, h * 0.22, w * 0.6, shade(c, 1.12), tilt);
    ice.box(cx + Math.cos(a) * h * 0.9 * lean, h * 0.88 - 1, cz + Math.sin(a) * h * 0.9 * lean, w * 0.28, h * 0.12, w * 0.28, '#e8f8ff', tilt);
  }
  physics.addCircle(x, z, 9 * s);
}

function present(vox, x, z, s, rand) {
  const c = ['#e8333a', '#3fb84a', '#3a7ae8'][Math.floor(rand() * 3)];
  vox.box(x, 0, z, 3 * s, 2.6 * s, 3 * s, c, { ry: rand() });
  vox.box(x, 0, z, 3.1 * s, 2.7 * s, 0.6 * s, '#ffd23a', { ry: rand() * 0 });
  vox.box(x, 2.6 * s, z, 1.4 * s, 0.8 * s, 1.4 * s, '#ffd23a');
}

// ------------------------------------------------------------------ the wall pictures

const SNOW_TILES = () => tileSheet(3, (g, i, S) => {
  g.fillStyle = '#9fdcff'; g.fillRect(0, 0, S, S);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(8, 8, S - 16, 18);
  if (i < 2) { // a fish frozen in the ice
    g.fillStyle = i ? '#ffb02e' : '#ff7a3a';
    g.beginPath(); g.ellipse(S / 2 - 6, S / 2, 30, 16, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(S / 2 + 20, S / 2); g.lineTo(S / 2 + 44, S / 2 - 18); g.lineTo(S / 2 + 44, S / 2 + 18); g.fill();
    g.fillStyle = '#1a1a1a'; g.fillRect(S / 2 - 30, S / 2 - 6, 6, 6);
  } else { // a snowflake
    g.strokeStyle = '#ffffff'; g.lineWidth = 7;
    for (let k = 0; k < 3; k++) { const a = (k / 3) * Math.PI; g.beginPath(); g.moveTo(S / 2 + Math.cos(a) * 42, S / 2 + Math.sin(a) * 42); g.lineTo(S / 2 - Math.cos(a) * 42, S / 2 - Math.sin(a) * 42); g.stroke(); }
  }
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 3; g.beginPath(); g.moveTo(20, S - 20); g.lineTo(50, S - 46); g.stroke();
});

// ------------------------------------------------------------------ the yeti

// A giant yeti built of blocks: shaggy white fur in uneven clumps, a pale blue face and chest, curled
// horns, a jaw with fangs, long arms with blue hands, and ice spikes along its shoulders and back.
// It lumbers, and when it attacks it rears up and slams both fists down.
export class Yeti extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 6, run: 16, reach: 30, room: 22, attackTime: 1.5, start: { x: -10, z: -1000 } });
    const FUR = ['#ffffff', '#f4f8fc', '#e8eff8', '#dde8f4'];
    const SKIN = '#9ab4cc', HORN = '#d8c8a0';
    const rand = (() => { let q = 99; return () => ((q = (q * 16807) % 2147483647) / 2147483647); })();
    const b = this.body;
    // Shaggy fur: tufts of white hanging from the sides, back and top of a block (given by its
    // centre and size in the group), baked into one mesh for the group.
    const shag = (group, cx, cy, cz, w, h, d, n, { front = false } = {}) => {
      const vx = new Voxels();
      for (let i = 0; i < n; i++) {
        const face = Math.floor(rand() * (front ? 5 : 4)); // 0,1 sides; 2 back; 3 top; 4 front
        const len = 1.6 + rand() * 2.2, tw = 0.9 + rand() * 0.9;
        let x = cx, y = cy - h / 2 + rand() * h, z = cz;
        if (face < 2) { x = cx + (face ? 1 : -1) * (w / 2 + 0.25); z = cz + (rand() - 0.5) * d; }
        else if (face === 2) { z = cz - d / 2 - 0.25; x = cx + (rand() - 0.5) * w; }
        else if (face === 3) { y = cy + h / 2 - 0.4; x = cx + (rand() - 0.5) * w; z = cz + (rand() - 0.5) * d; }
        else { z = cz + d / 2 + 0.25; x = cx + (rand() - 0.5) * w; }
        vx.box(x, y - len, z, tw, len, tw, FUR[Math.floor(rand() * 4)], { rx: (rand() - 0.5) * 0.4, rz: (rand() - 0.5) * 0.4 });
      }
      const m = vx.mesh({ flat: true });
      group.add(m);
    };
    // a gorilla's build: a huge hunched chest and shoulders, a big belly, short legs
    part(b, 14, 10, 9, FUR[0], V(0, 19, 0));
    part(b, 11, 6, 8, FUR[2], V(0, 12, 0.4));
    part(b, 7, 6.6, 0.6, SKIN, V(0, 18, 4.6));          // the bare chest
    part(b, 10, 3, 7, FUR[1], V(0, 24.4, -1.4));        // the hump of its shoulders
    shag(b, 0, 19, 0, 14, 10, 9, 70);
    shag(b, 0, 12, 0.4, 11, 6, 8, 34);
    shag(b, 0, 24.4, -1.4, 10, 3, 7, 26);
    // head, set low and forward between the shoulders
    this.head = joint(b, V(0, 22, 4.4));
    part(this.head, 7.4, 6.4, 6.4, FUR[0], V(0, 2.4, 0));
    part(this.head, 5, 3.6, 0.6, SKIN, V(0, 1.8, 3.2));
    part(this.head, 6.4, 1.2, 1.4, FUR[3], V(0, 4, 3));  // heavy brow
    for (const s of [-1, 1]) {
      part(this.head, 1.1, 0.9, 0.3, '#1a2a4a', V(s * 1.3, 2.9, 3.55));
      part(this.head, 0.4, 0.4, 0.3, '#ffffff', V(s * 1.2, 3.1, 3.65));
      part(this.head, 1.2, 1.2, 2.4, HORN, V(s * 3.8, 5, -0.4), V(0, s * 0.3, 0));
      part(this.head, 1, 2.2, 1, HORN, V(s * 4.4, 6.2, -1.4));
    }
    shag(this.head, 0, 2.4, 0, 7.4, 6.4, 6.4, 40);
    for (let i = 0; i < 9; i++) { // a shaggy fringe over its brow and cheeks
      part(this.head, 1.2, 1.8 + (i % 3) * 0.5, 0.8, FUR[i % 4], V(-3.4 + i * 0.85, 5 - (i % 2) * 0.3, 3.4), V(0.2, 0, (i - 4) * 0.08));
    }
    this.jaw = joint(this.head, V(0, 0.6, 2));
    part(this.jaw, 4.6, 1.6, 2.4, SKIN, V(0, -0.6, 1.4));
    part(this.jaw, 3.4, 0.4, 1.8, '#6a1a2a', V(0, 0.2, 1.4));
    for (const s of [-1, 1]) part(this.jaw, 0.6, 1.1, 0.6, '#ffffff', V(s * 1.4, 0.8, 2.4));
    // long gorilla arms that reach almost to the ground, with big grey hands
    this.arms = [];
    for (const s of [-1, 1]) {
      const sh = joint(b, V(s * 8.4, 22, 0.5));
      part(sh, 5, 5, 5, FUR[0], V(s * 0.6, 0, 0));
      part(sh, 4, 8, 4, FUR[1], V(s * 0.8, -5.4, 0));
      shag(sh, s * 0.8, -4, 0, 4.4, 10, 4.4, 30);
      const el = joint(sh, V(s * 0.8, -9.6, 0));
      part(el, 3.6, 7, 3.6, FUR[0], V(0, -3.4, 0.4));
      shag(el, 0, -3.4, 0.4, 3.6, 7, 3.6, 22);
      part(el, 4.4, 2.8, 4.2, SKIN, V(0, -8, 0.8));
      for (let k = -1; k <= 1; k++) part(el, 1, 1.6, 1, '#5a7aa8', V(k * 1.2, -9.8, 2.2));
      this.arms.push({ sh, el, s });
    }
    // short, thick legs
    this.legs = [];
    for (const s of [-1, 1]) {
      const hip = joint(b, V(s * 3.4, 9.2, 0));
      part(hip, 4.6, 5, 4.8, FUR[2], V(0, -2.4, 0));
      shag(hip, 0, -2.4, 0, 4.6, 5, 4.8, 16);
      const knee = joint(hip, V(0, -4.8, 0));
      part(knee, 4.2, 3.4, 4.4, FUR[0], V(0, -1.6, 0));
      part(knee, 4.8, 1.2, 6, SKIN, V(0, -3.6, 0.8)); // big feet
      this.legs.push({ hip, knee, s });
    }
    this.root.scale.setScalar(1.6);
  }

  animate(dt, time, player) {
    const sp = this.speed, move = Math.min(1, sp / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.s > 0 ? Math.PI : 0));
      l.hip.rotation.x = w * 0.5 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.6 * move;
    }
    const st = this.strike;
    for (const a of this.arms) {
      const w = Math.sin(ph + (a.s > 0 ? 0 : Math.PI));
      // swing as it walks; on an attack both arms go up over its head, then slam down
      a.sh.rotation.x = w * 0.45 * move - st * 2.6;
      a.sh.rotation.z = a.s * (0.15 + st * 0.3);
      a.el.rotation.x = -0.3 - st * 0.4;
    }
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.4 * move + Math.sin(time * 1.5) * 0.08;
    this.body.rotation.x = -st * 0.15;
    this.body.rotation.z = Math.sin(ph) * 0.04 * move;
    this.jaw.rotation.x = 0.1 + st * 0.6 + (this.mode === 'chase' ? 0.15 : 0);
    let yaw = Math.sin(time * 0.5) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.6, Math.min(0.6, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
  }
}

// ------------------------------------------------------------------ all of it

export function buildSnow(scene, physics, zone) {
  const rand = rng(3331);
  const vox = new Voxels();
  const ice = new Voxels();
  const tiles = new Geo();
  const water = canalAndBridge(vox, zone, physics, rand);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || SNOW_PLACES.igloos.some(([ix, iz, s]) => Math.hypot(ix - x, iz - z) < 15 * s + pad || (x > ix && x < ix + 24 * s + pad && Math.abs(z - iz) < 7 * s + pad))
    || SNOW_PLACES.crystals.some(([cx, cz, s]) => Math.hypot(cx - x, cz - z) < 12 * s + pad)
    || SNOW_PLACES.groves.some(([gx, gz, r]) => Math.hypot(gx - x, gz - z) < r + 6 + pad);
  const spots = spotter(zone, rand, avoid);

  for (const [x, z, s] of SNOW_PLACES.igloos) igloo(vox, physics, x, z, s, rand);
  for (const [x, z, s] of SNOW_PLACES.crystals) crystals(ice, physics, x, z, s, rand);
  // snowmen: a few by the igloos and the bridge
  for (const [x, z, f] of [[118, -800, Math.PI * 1.1], [-60, -790, -0.6], [32, -1000, 0.4], [-120, -880, 0], [105, -730, Math.PI]]) {
    if (!avoid(x, z, 3)) { snowman(vox, physics, x, z, 1.25, f, rand); spots.take(x, z, 6); }
  }
  // big snowy pines, gathered in three groves: the tallest in the middle, the rest round it, and
  // about a third of them leaning outward at an angle
  const nearOther = (x, z) => water.nearBridge(x, z, 8)
    || SNOW_PLACES.igloos.some(([ix, iz, s]) => Math.hypot(ix - x, iz - z) < 22 * s)
    || SNOW_PLACES.crystals.some(([cx, cz, s]) => Math.hypot(cx - x, cz - z) < 14 * s);
  for (const [gx, gz, R] of SNOW_PLACES.groves) {
    const trees = [[gx, gz, 2.2, 0, 0]];
    for (let tries = 0; tries < 80 && trees.length < 8; tries++) {
      const a = rand() * Math.PI * 2, r = 9 + rand() * (R - 9);
      const x = gx + Math.cos(a) * r, z = gz + Math.sin(a) * r;
      if (Math.abs(x) > 136 || nearOther(x, z) || trees.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < 10)) continue;
      const leaning = rand() < 0.35;
      trees.push([x, z, 1.5 + rand() * 0.6, leaning ? 0.18 + rand() * 0.18 : 0, a]);
    }
    for (const [x, z, sc, lean, a] of trees) pine(vox, physics, x, z, sc, rand, lean, a);
  }
  for (let i = 0; i < 18; i++) { // snowball piles and lumps of snow
    const p = spots.find(3); if (!p) continue;
    for (let k = 0; k < 3; k++) { const sz = 1.2 + rand() * 1.4; vox.box(p[0] + (rand() - 0.5) * 3, k ? sz * 0.6 : 0, p[1] + (rand() - 0.5) * 3, sz, sz, sz, '#ffffff', { ry: rand() * 3 }); }
  }
  for (let i = 0; i < 8; i++) { const p = spots.find(3); if (p) present(vox, p[0], p[1], 1 + rand() * 0.4, rand); }
  for (let i = 0; i < 10; i++) { const p = spots.find(4); if (p) crystals(ice, physics, p[0], p[1], 0.35 + rand() * 0.2, rand); }

  const sheet = SNOW_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: '#ffffff', inner: '#bfe8ff' });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  const iceMesh = new THREE.Mesh(ice.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.12, metalness: 0.05, transparent: true, opacity: 0.88, emissive: '#2a6aa8', emissiveIntensity: 0.25,
  }));
  iceMesh.castShadow = true;
  scene.add(iceMesh);
  scene.add(tileMesh(tiles, sheet));
  const sheen = buildSheen(water.rects);
  scene.add(sheen.mesh);
  return { avoid, inWater: water.inWater, update: sheen.update };
}
