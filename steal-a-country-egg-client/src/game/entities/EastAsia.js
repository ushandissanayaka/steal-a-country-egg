// Stage 4, East and Central Asia: a Japanese garden, after the reference video. The ground is pink
// with fallen sakura petals; a grey stone path runs straight down the middle between stone lanterns.
//  - at the start: a rope of red and white paper lanterns strung across the path between two posts;
//  - tea houses with white paper walls in dark wooden frames under stepped brown roofs;
//  - sakura trees (dark twisted trunks, clouds of pink blossom, petals heaped under them), red and
//    orange maples, and pines clipped like bonsai into flat green pads on crooked trunks;
//  - on the right: a food stall with a red roof, a curtain over the counter, bowls, red stools; the
//    egg paddock of raked white sand behind a red fence, with its sign and a ninja asleep in it;
//  - at the far end: a big red torii over the path; a white castle with dark tiled roofs on a stone
//    base with steps up the front; a five-storey pagoda; a turquoise pond with stepping stones, koi,
//    rocks and a torii standing at its edge.
//
// Everything is built in blocks, studded like the rest of the world; grass is smooth, and lanterns
// and the lights in the stone lanterns are lit.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';
import { addGrassTuft } from './GardenDecor.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GROUND = '#f8b8dc';
const SAKURA = ['#ffc8e0', '#ffb4d6', '#ffe0ee', '#f8a8cc'];
const MAPLE = ['#ff5a1a', '#ff8a2a', '#e83a1a', '#ffaa3a'];
const PINE = ['#3a9a3a', '#4cae46', '#2f8a34'];
const TRUNK = ['#5a3a30', '#4a2e26', '#6a4438'];
const STONE = ['#b8bcc0', '#c8ccd0', '#a8acb2'];
const WOOD = '#6a4428';
const DARK_WOOD = '#4a2e1c';
const ROOF = ['#3a4a6a', '#34425e', '#43547a'];
const PAPER = '#f6f2e6';
const RED = '#e8322e';
const LIGHT = '#ffe9a0';

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- trees

// A crooked trunk from the ground up to (tx, ty, tz), in a few leaning blocks. Returns the top.
function crookedTrunk(v, x, z, s, rand, h, w, colors) {
  let px = x, pz = z, y = 0;
  const steps = 5;
  for (let k = 0; k < steps; k++) {
    const seg = h / steps, wk = w * (1 - k * 0.1);
    const dx = (rand() - 0.5) * 1.6 * s, dz = (rand() - 0.5) * 1.6 * s;
    v.box(px + dx / 2, y, pz + dz / 2, wk, seg + 0.4 * s, wk, pick(rand, colors), { rz: -dx / seg * 0.6, rx: dz / seg * 0.6 });
    px += dx; pz += dz; y += seg;
  }
  return { x: px, y, z: pz };
}

// A sakura: a dark twisted trunk and branches, each ending in a cloud of pink blossom; petals heaped
// on the ground round it.
function sakura(v, x, z, s, rand) {
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand();
    v.box(x + Math.cos(a) * 1.5 * s, 0, z + Math.sin(a) * 1.5 * s, 2.4 * s, 0.9 * s, 0.9 * s, TRUNK[0], { ry: -a });
  }
  const top = crookedTrunk(v, x, z, s, rand, 8 * s, 2.2 * s, TRUNK);
  const clumps = [[0, 0]];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.8, len = (4 + rand() * 2.5) * s;
    const bx = top.x + Math.cos(a) * len / 2, bz = top.z + Math.sin(a) * len / 2;
    v.box(bx, top.y - 0.5 * s + len * 0.25, bz, len, 0.9 * s, 0.9 * s, TRUNK[1], { ry: -a, rz: 0.45 });
    clumps.push([Math.cos(a) * len, Math.sin(a) * len]);
  }
  for (const [ox, oz] of clumps) {
    const cx = top.x + ox, cz = top.z + oz, cy = top.y + (ox || oz ? 2.5 : 4) * s;
    for (let k = 0; k < 14; k++) {
      const a = rand() * Math.PI * 2, r = rand() * 3.4 * s, w = (2 + rand() * 1.5) * s;
      v.box(cx + Math.cos(a) * r, cy + (rand() - 0.4) * 3 * s - w / 2, cz + Math.sin(a) * r, w, w, w, pick(rand, SAKURA), { ry: rand(), rx: (rand() - 0.5) * 0.3 });
    }
    // a few strands of blossom hanging down
    if (rand() < 0.6) for (let k = 0; k < 3; k++) v.box(cx + (rand() - 0.5) * 5 * s, cy - 4 * s, cz + (rand() - 0.5) * 5 * s, 0.7 * s, 3 * s, 0.7 * s, pick(rand, SAKURA));
  }
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 11 * s;
    v.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, (2 + rand() * 2.5) * s, 0.12, (2 + rand() * 2.5) * s, rand() < 0.5 ? '#f590c4' : '#ffa8d4', { ry: rand() });
  }
}

// A red and orange maple: a crooked trunk under a round crown of autumn leaves.
function maple(v, x, z, s, rand) {
  const top = crookedTrunk(v, x, z, s, rand, 7 * s, 2 * s, TRUNK);
  for (let k = 0; k < 34; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 6 * s, w = (2.2 + rand() * 1.6) * s;
    v.box(top.x + Math.cos(a) * r, top.y + 3 * s + (rand() - 0.5) * 5 * s * (1 - r / (7 * s)) - w / 2, top.z + Math.sin(a) * r, w, w, w, pick(rand, MAPLE), { ry: rand() });
  }
}

// A pine clipped like a bonsai: a crooked trunk with long bare branches, each holding a flat cloud
// of needles in two layers, and a pad on top.
function bonsaiPine(v, x, z, s, rand) {
  const top = crookedTrunk(v, x, z, s, rand, 9 * s, 1.8 * s, ['#6a4a3a', '#5a3e30']);
  const pad = (px, py, pz, r) => {
    v.box(px, py, pz, r * 2, 1.1 * s, r * 1.7, pick(rand, PINE), { ry: rand() });
    v.box(px, py + 1 * s, pz, r * 1.4, 0.9 * s, r * 1.2, shade(pick(rand, PINE), 1.12), { ry: rand() });
  };
  pad(top.x, top.y, top.z, 3.2 * s);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + rand() * 0.6, len = (4 + rand() * 3) * s, y = (3 + i * 1.6) * s;
    const ex = x + Math.cos(a) * len, ez = z + Math.sin(a) * len;
    v.box(x + Math.cos(a) * len / 2, y, z + Math.sin(a) * len / 2, len, 0.7 * s, 0.7 * s, '#5a3e30', { ry: -a, rz: 0.15 });
    pad(ex, y + 0.4 * s, ez, (2.4 + rand()) * s);
  }
}

function bush(v, x, z, s, rand) {
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 2 * s, w = (1.8 + rand() * 1.4) * s;
    v.box(x + Math.cos(a) * r, rand() * s, z + Math.sin(a) * r, w, w * 0.85, w, pick(rand, ['#3fbf3a', '#4cd046', '#36a838']), { ry: rand() });
  }
}

// ---------------------------------------------------------------- lanterns

// A stone lantern (toro): a stepped foot, a post, the light box with its lit window, a wide roof with
// turned-up corners and a knob on top.
function stoneLantern(v, glow, x, z, s = 1) {
  v.box(x, 0, z, 2.6 * s, 0.6 * s, 2.6 * s, STONE[2]);
  v.box(x, 0.6 * s, z, 1.8 * s, 0.5 * s, 1.8 * s, STONE[0]);
  v.box(x, 1.1 * s, z, 0.9 * s, 3 * s, 0.9 * s, STONE[1]);
  v.box(x, 4.1 * s, z, 2.2 * s, 0.5 * s, 2.2 * s, STONE[0]);
  v.box(x, 4.6 * s, z, 1.8 * s, 1.8 * s, 1.8 * s, STONE[1]);
  glow.box(x, 4.9 * s, z, 1.9 * s, 1.1 * s, 0.8 * s, LIGHT);
  glow.box(x, 4.9 * s, z, 0.8 * s, 1.1 * s, 1.9 * s, LIGHT);
  addLamp(x, 5.45 * s, z, '#ffd890', { r: 11 });
  v.box(x, 6.4 * s, z, 3.4 * s, 0.6 * s, 3.4 * s, STONE[0]);
  v.box(x, 7 * s, z, 2.2 * s, 0.6 * s, 2.2 * s, STONE[1]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(x + dx * 1.55 * s, 6.7 * s, z + dz * 1.55 * s, 0.5 * s, 0.5 * s, 0.5 * s, STONE[0]);
  v.box(x, 7.6 * s, z, 0.8 * s, 0.8 * s, 0.8 * s, STONE[2]);
}

// Two posts with a rope strung between them, sagging, hung with red and white paper lanterns.
function lanternRope(v, glow, x0, x1, z) {
  for (const x of [x0, x1]) {
    v.box(x, 0, z, 1.2, 14, 1.2, WOOD);
    v.box(x, 14, z, 1.6, 0.6, 1.6, DARK_WOOD);
  }
  const N = 24, sag = 3.2;
  const yAt = (t) => 13.4 - sag * 4 * t * (1 - t);
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N;
    const ax = x0 + (x1 - x0) * t0, bx = x0 + (x1 - x0) * t1, ay = yAt(t0), by = yAt(t1);
    v.box((ax + bx) / 2, (ay + by) / 2 - 0.12, z, Math.hypot(bx - ax, by - ay) + 0.05, 0.25, 0.25, '#3a2a1a', { rz: Math.atan2(by - ay, bx - ax) });
  }
  const n = 6;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, lx = x0 + (x1 - x0) * t, ly = yAt(t);
    const c = i % 2 ? '#ffffff' : RED;
    v.box(lx, ly - 0.9, z, 0.15, 0.9, 0.15, '#3a2a1a');
    v.box(lx, ly - 1.3, z, 1.5, 0.4, 1.5, '#1a1a1a');
    glow.box(lx, ly - 3.9, z, 2.2, 2.6, 2.2, c);
    glow.box(lx, ly - 3.6, z, 2.4, 2, 2.4, shade(c, 0.97));
    addLamp(lx, ly - 2.6, z, c, { r: 8, size: 0.8 });
    v.box(lx, ly - 4.3, z, 1.5, 0.4, 1.5, '#1a1a1a');
    v.box(lx, ly - 3.2, z + 1.22, 0.5, 1.2, 0.05, c === RED ? '#1a1a1a' : RED);
  }
}

// ---------------------------------------------------------------- buildings (each built facing +z)

// A stepped roof over w x d from height y: layers of tiles drawing in to a ridge, with eaves that
// overhang and turn up at the corners. pointed: a square roof rising to a point instead of a ridge.
function steppedRoof(v, y, w, d, colors, { layers = 5, over = 2, rise = 1.1, pointed = false, cap = DARK_WOOD } = {}) {
  for (let k = 0; k < layers; k++) {
    const t = k / layers;
    const ww = (w + 2 * over) * (1 - t * (pointed ? 0.92 : 0.6)), dd = (d + 2 * over) * (1 - t * 0.92);
    v.box(0, y + k * rise, 0, ww, rise + 0.1, dd, colors[k % colors.length]);
  }
  const W = w + 2 * over, D = d + 2 * over;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * (W / 2 - 0.3), y + rise * 0.6, sz * (D / 2 - 0.3), 1.2, 0.6, 1.2, colors[0], { rz: -sx * 0.4, rx: sz * 0.4 });
  v.box(0, y + layers * rise, 0, pointed ? 1 : (w + 2 * over) * 0.4, 0.8, pointed ? 1 : 1.2, cap);
}

// A tea house on a wooden deck: dark posts, white paper walls in a grid of thin frames, an open front
// with a step, and a stepped brown roof.
function buildTeaHouse(rand) {
  const v = new Voxels();
  const W = 14, D = 11, H = 8;
  v.box(0, 0, 0, W + 2, 1, D + 2, '#8a5a32');
  v.box(0, 0, D / 2 + 2, 5, 0.5, 2, '#a8703a');
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * W / 2, 1, sz * D / 2, 0.9, H, 0.9, DARK_WOOD);
  // paper walls with their frames: back, sides, and the front either side of the opening
  const wall = (cx, cz, len, alongX) => {
    v.box(cx, 1.2, cz, alongX ? len : 0.3, H - 1.4, alongX ? 0.3 : len, PAPER);
    const n = Math.round(len / 1.6);
    for (let i = 0; i <= n; i++) {
      const a = -len / 2 + (len * i) / n;
      v.box(alongX ? cx + a : cx, 1.2, alongX ? cz : cz + a, alongX ? 0.18 : 0.42, H - 1.4, alongX ? 0.42 : 0.18, DARK_WOOD);
    }
    for (const y of [1.2, 3.6, 6, H - 0.4]) v.box(cx, y, cz, alongX ? len : 0.42, 0.2, alongX ? 0.42 : len, DARK_WOOD);
  };
  wall(0, -D / 2, W - 0.9, true);
  for (const sx of [-1, 1]) wall(sx * W / 2, 0, D - 0.9, false);
  for (const sx of [-1, 1]) wall(sx * (W / 2 - 2.2), D / 2, 3.5, true);
  v.box(0, H, 0, W + 1, 0.8, D + 1, DARK_WOOD);
  // a scroll and a little table inside
  v.box(0, 2.5, -D / 2 + 0.3, 2, 3.4, 0.1, '#f0e0b0');
  for (let k = 0; k < 4; k++) v.box(-0.5 + k * 0.33, 3.5, -D / 2 + 0.36, 0.12, 1.4, 0.05, '#6a8a3a');
  v.box(0, 1, 0, 4, 1.2, 3, '#8a5228');
  steppedRoof(v, H + 0.8, W, D, ['#8a5a32', '#7a4e2a', '#9a6838'], { layers: 6, over: 2.4, rise: 1.15, pointed: true });
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A food stall (front +z): a wooden counter with a red front, posts holding up a red roof, a dark
// blue curtain hanging over the counter, bowls and a teapot, a paper lantern, red stools in front.
function buildStall(rand) {
  const v = new Voxels(), glow = new Voxels();
  const W = 11, D = 5;
  v.box(0, 0, 0, W, 3.6, D, '#b07a44');
  v.box(0, 0.4, D / 2 + 0.05, W - 0.6, 2.6, 0.2, RED);
  v.box(0, 3.6, 0.4, W + 0.6, 0.4, D + 1.4, '#8a5228');
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * (W / 2 - 0.3), 3.6, sz * (D / 2 - 0.3), 0.5, 5.4, 0.5, WOOD);
  v.box(0, 9, 0, W + 1.6, 0.5, D + 2.6, RED, { rx: 0.18 });
  v.box(0, 9.4, -0.6, W + 1.6, 0.6, 0.8, '#ffffff');
  for (let i = 0; i < 5; i++) v.box(-W / 2 + 1.1 + i * (W - 2.2) / 4, 6.6, D / 2 + 0.2, (W - 2.4) / 5, 2.2, 0.1, '#1f3f7a');
  for (let i = 0; i < 4; i++) {
    const bx = -3.6 + i * 2.4;
    v.box(bx, 4, 1.4, 1.1, 0.5, 1.1, '#f0f0ec');
    v.box(bx, 4.5, 1.4, 1.2, 0.12, 1.2, i % 2 ? '#e8a040' : '#f4d070');
  }
  v.box(3.8, 4, -0.8, 1, 1, 1, '#3a5a3a');
  glow.box(-W / 2 - 0.4, 6.2, D / 2 + 0.6, 1.4, 1.8, 1.4, RED);
  for (let i = 0; i < 4; i++) {
    const sx = -3.9 + i * 2.6;
    v.box(sx, 0, D / 2 + 2.4, 0.9, 2.2, 0.9, '#c8281e');
    v.box(sx, 2.2, D / 2 + 2.4, 1.4, 0.35, 1.4, RED);
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  g.add(glow.mesh({ flat: true, castShadow: false, material: lit() }));
  return g;
}

// A torii: two red posts on black feet, a red beam across, and the black top beam with its ends
// turned up; a black plaque in the middle. span: between the posts.
function buildTorii(span, H) {
  const v = new Voxels();
  for (const sx of [-1, 1]) {
    v.box(sx * span / 2, 0, 0, 2, 1.6, 2, '#1a1a1a');
    v.box(sx * span / 2, 1.6, 0, 1.6, H - 1.6, 1.6, RED);
  }
  v.box(0, H * 0.72, 0, span + 4, 1.3, 1.1, RED);
  v.box(0, H - 0.2, 0, span + 6, 1.2, 1.8, RED);
  v.box(0, H + 1, 0, span + 8, 1.2, 2.2, '#1a1a1a');
  for (const sx of [-1, 1]) v.box(sx * (span / 2 + 3.6), H + 1.3, 0, 2.4, 1.1, 2.2, '#1a1a1a', { rz: sx * 0.25 });
  v.box(0, H * 0.72 + 1.3, 0.1, 2.2, H * 0.28 - 1.5, 1.4, '#1a1a1a');
  v.box(0, H * 0.72 + 2, 0.82, 1, 1.5, 0.05, '#ffc928');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A white castle (front +z) on a base of sloping stone with steps up the front: three storeys of
// white walls with dark beams and windows, each under a dark tiled roof with flared eaves, gold
// fish on the top ridge.
function buildCastle(rand) {
  const v = new Voxels();
  const BW = 36, BD = 28, BH = 9;
  for (let k = 0; k < 6; k++) {
    const t = k / 6;
    v.box(0, k * 1.5, 0, BW - t * 4, 1.55, BD - t * 4, pick(rand, STONE));
  }
  // stones on the base's faces
  for (let i = 0; i < 70; i++) {
    const side = Math.floor(rand() * 4), y = rand() * (BH - 1.5), t = y / BH;
    const a = (rand() - 0.5) * (BW - 4 - t * 4);
    const hw = (BW - t * 4) / 2, hd = (BD - t * 4) / 2;
    if (side === 0 && Math.abs(a) < 5) continue;
    const [px, pz] = [[a, hd + 0.1], [a, -hd - 0.1], [hw + 0.1, a * BD / BW], [-hw - 0.1, a * BD / BW]][side];
    v.box(px, y, pz, side < 2 ? 2.4 : 0.3, 1.2, side < 2 ? 0.3 : 2.4, pick(rand, ['#9aa0a7', '#d0d4d8', '#a8acb2']));
  }
  // the steps up the front
  for (let k = 0; k < 10; k++) v.box(0, 0, BD / 2 + 4 - k * 0.9 - 0.45, 8, (k + 1) * 0.9, 1, k % 2 ? STONE[0] : STONE[1]);
  for (const sx of [-1, 1]) v.box(sx * 4.6, 0, BD / 2, 1.2, BH * 0.7, 6, STONE[2]);
  // three storeys
  let y = BH, w = 28, d = 20;
  for (let s = 0; s < 3; s++) {
    const h = 7 - s;
    v.box(0, y, 0, w, h, d, '#f6f4ee');
    v.box(0, y, 0, w + 0.3, 0.6, d + 0.3, '#3a3a40');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * w / 2, y, sz * d / 2, 0.7, h, 0.7, '#3a3a40');
    const nWin = Math.max(2, Math.round(w / 6));
    for (let i = 0; i < nWin; i++) {
      const a = -w / 2 + (w * (i + 0.5)) / nWin;
      for (const sz of [-1, 1]) {
        v.box(a, y + h * 0.4, sz * (d / 2 + 0.1), 2, h * 0.35, 0.2, '#2a2a30');
        for (let k = 0; k < 3; k++) v.box(a - 0.6 + k * 0.6, y + h * 0.4, sz * (d / 2 + 0.2), 0.15, h * 0.35, 0.1, '#f6f4ee');
      }
    }
    for (const sx of [-1, 1]) {
      v.box(sx * (w / 2 + 0.1), y + h * 0.4, 0, 0.2, h * 0.35, 2.4, '#2a2a30');
    }
    if (s === 0) v.box(0, y, d / 2 + 0.15, 3.2, 4.6, 0.3, '#6a4428');
    // the roof: flared eaves, then rows drawing in
    const ry = y + h;
    v.box(0, ry, 0, w + 6, 0.8, d + 6, ROOF[0]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * (w / 2 + 2.8), ry + 0.4, sz * (d / 2 + 2.8), 1.6, 0.8, 1.6, ROOF[1], { rz: -sx * 0.45, rx: sz * 0.45 });
    v.box(0, ry + 0.8, 0, w + 3, 0.9, d + 3, ROOF[1]);
    v.box(0, ry + 1.7, 0, w + 0.5, 0.9, d, ROOF[2]);
    if (s < 2) {
      // a little gable over the middle of the front
      v.box(0, ry + 0.8, d / 2 + 1, 8, 1.8, 3, ROOF[0]);
      v.box(0, ry + 2.6, d / 2 + 1, 5, 1, 2.6, '#f6f4ee');
      v.box(0, ry + 3.6, d / 2 + 1, 6, 0.8, 3.2, ROOF[1]);
    }
    y = ry + 2.6; w -= 8; d -= 6;
  }
  // the top ridge and its golden fish
  v.box(0, y, 0, w + 10, 1.4, 1.6, ROOF[0]);
  for (const sx of [-1, 1]) {
    v.box(sx * (w / 2 + 4.6), y + 1.2, 0, 1, 1.6, 0.9, '#ffc928', { rz: sx * 0.3 });
    v.box(sx * (w / 2 + 4.2), y + 2.6, 0, 0.6, 0.8, 0.7, '#ffc928', { rz: -sx * 0.5 });
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A five-storey pagoda: a stone foot, then storeys of red posts and white walls, each under a wide
// dark roof, getting smaller to the top, and a gold spire of rings.
function buildPagoda() {
  const v = new Voxels();
  v.box(0, 0, 0, 18, 1.5, 18, STONE[0]);
  v.box(0, 0, 10, 6, 0.8, 3, STONE[1]);
  let y = 1.5, w = 12;
  for (let s = 0; s < 5; s++) {
    const h = 5.2 - s * 0.4;
    v.box(0, y, 0, w, h, w, '#f6f4ee');
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * (w / 2 - 0.2), y, sz * (w / 2 - 0.2), 0.8, h, 0.8, '#c8281e');
    for (const sz of [-1, 1]) v.box(0, y, sz * (w / 2 + 0.05), w * 0.3, h * 0.75, 0.2, sz > 0 ? '#c8281e' : '#2a2a30');
    for (const sx of [-1, 1]) v.box(sx * (w / 2 + 0.05), y + h * 0.3, 0, 0.2, h * 0.4, w * 0.3, '#2a2a30');
    v.box(0, y + h, 0, w + 7, 0.8, w + 7, ROOF[0]);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * (w / 2 + 3.2), y + h + 0.4, sz * (w / 2 + 3.2), 1.4, 0.7, 1.4, ROOF[1], { rz: -sx * 0.45, rx: sz * 0.45 });
    v.box(0, y + h + 0.8, 0, w + 3.5, 0.8, w + 3.5, ROOF[1]);
    y += h + 1.6; w -= 1.6;
  }
  v.box(0, y, 0, 2.4, 1, 2.4, ROOF[2]);
  v.box(0, y + 1, 0, 0.5, 7, 0.5, '#d8a828');
  for (let k = 0; k < 6; k++) v.box(0, y + 1.6 + k * 0.9, 0, 1.4 - k * 0.12, 0.3, 1.4 - k * 0.12, '#ffc928');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the pond

function pond(v, flat, p, rand) {
  const { x, z, rx, rz } = p;
  for (let dz = -rz; dz <= rz; dz += 1.2) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2)) * (0.92 + rand() * 0.1);
    if (half < 0.6) continue;
    v.box(x, 0, z + dz, half * 2, 0.12, 1.25, '#6af0f0');
    v.box(x, 0, z + dz, Math.max(0, half * 2 - 5), 0.13, 1.25, '#3ad8e8');
  }
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2;
    const px = x + Math.cos(a) * (rx + 0.9), pz = z + Math.sin(a) * (rz + 0.9);
    v.box(px, 0, pz, 1.6 + rand(), 0.5 + rand() * 0.6, 1.4 + rand() * 0.8, pick(rand, STONE), { ry: rand() * 3 });
  }
  // stepping stones across, and koi
  for (let k = 0; k < 7; k++) v.box(x + rx * 0.5 - k * rx * 0.16 + (rand() - 0.5), 0.1, z - rz * 0.6 + k * rz * 0.2, 2.6, 0.35, 2.2, pick(rand, STONE), { ry: rand() });
  for (let i = 0; i < 6; i++) {
    const kx = x + (rand() - 0.5) * rx, kz = z + (rand() - 0.5) * rz * 1.4, ry = rand() * 6;
    flat.box(kx, 0.14, kz, 1.6, 0.12, 0.6, i % 2 ? '#ff8a2a' : '#ffffff', { ry });
    flat.box(kx + Math.cos(ry) * 0.3, 0.15, kz - Math.sin(ry) * 0.3, 0.5, 0.12, 0.5, RED, { ry });
  }
}

// ---------------------------------------------------------------- the paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.8, 3.8, 0.8, '#c8201e', { ry });
  }
  for (const y of [1.3, 2.8]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.55, 0.4, RED, { ry });
}

// Raked white sand behind a red fence, open in the middle of the side by the path.
function paddock(v, p, rand) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 1.2, 0.1, z1 - z0 + 1.2, '#d8d8d4');
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, '#f6f6f2');
  for (let z = z0 + 2; z < z1 - 1; z += 2.2) v.box((x0 + x1) / 2, 0.14, z, x1 - x0 - 2, 0.05, 0.4, '#e4e4e0');
  for (let i = 0; i < 3; i++) v.box(x0 + 10 + rand() * (x1 - x0 - 20), 0, z0 + 8 + rand() * (z1 - z0 - 16), 2.2, 1 + rand(), 1.8, pick(rand, STONE), { ry: rand() });
  fenceRun(v, x0, z0, x1, z0);
  fenceRun(v, x0, z1, x1, z1);
  fenceRun(v, x1, z0, x1, z1);
  fenceRun(v, x0, z0, x0, cz - 7);
  fenceRun(v, x0, cz + 7, x0, z1);
}

const signLines = (need) => [
  { text: `💪 ${need}`, size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
  { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
];

// ---------------------------------------------------------------- the stage

export function buildEastAsia(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(4404);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 24, x1: 84, z0: Z(312), z1: Z(250) };
  const POND = { x: -116, z: Z(382), rx: 22, rz: 38 };
  const free = (x, z, r) => Math.abs(x) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 4 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(s);
    scene.add(obj);
  };

  // the pink ground and the grey path
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GROUND);
  scene.add(ground.mesh({ castShadow: false }));
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) stud.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, ['#c8ccd2', '#d8dce0', '#b8bcc4', '#e2e4e8']));
    z -= depth;
  }

  // the rope of lanterns over the path at the start, and stone lanterns down both sides
  lanternRope(stud, glow, -14, 14, Z(26));
  for (const x of [-14, 14]) { physics.addCircle(x, Z(26), 0.8); take(x, Z(26), 3); }
  for (let d = 54, i = 0; d < zone.depth - 20; d += 42, i++) {
    for (const side of [-1, 1]) {
      if ((i + (side > 0 ? 1 : 0)) % 2) continue;
      const x = side * 12.5;
      stoneLantern(stud, glow, x, Z(d), 1.6);
      physics.addCircle(x, Z(d), 2);
      take(x, Z(d), 3);
    }
  }

  // tea houses (big, about as tall as the walls), the food stall
  for (const [x, d, s] of [[-112, 72, 2.6], [-114, 262, 2.4]]) {
    place(buildTeaHouse(rand), x, Z(d), Math.PI / 2, s);
    physics.addBox(x - 6.5 * s, x + 6.5 * s, Z(d) - 8 * s, Z(d) + 8 * s);
    take(x, Z(d), 12 * s);
  }
  place(buildStall(rand), 50, Z(222), -Math.PI / 2, 1.8);
  physics.addBox(50 - 3.5 * 1.8, 50 + 3.8 * 1.8, Z(222) - 6 * 1.8, Z(222) + 6 * 1.8);
  take(50, Z(222), 12);

  // the paddock, its sign
  paddock(stud, PADDOCK, rand);
  const sx = PADDOCK.x0 - 4, sz = PADDOCK.z1 - 5;
  for (const dz of [-2.4, 2.4]) stud.box(sx, 0, sz + dz, 0.8, 5.6, 0.8, '#a05a26');
  stud.box(sx, 3.2, sz, 0.6, 3.8, 7, '#f0a030');
  stud.box(sx, 7, sz, 0.8, 0.35, 7.4, '#c87a1a');
  stud.box(sx, 3, sz, 0.8, 0.35, 7.4, '#c87a1a');
  physics.addCircle(sx, sz, 1);
  let label = null;
  const putLabel = (need) => {
    if (label) scene.remove(label);
    label = makeTextPlane(signLines(need), 3.2);
    label.position.set(sx - 0.34, 5.1, sz);
    label.rotation.y = -Math.PI / 2;
    scene.add(label);
  };
  putLabel('?');

  // the far end: the big torii over the path, the castle, the pagoda, the pond and its torii
  // (torii ~44 tall, castle ~78, pagoda ~90: the castle and pagoda stand well above the walls)
  const TS = 2;
  place(buildTorii(24, 20), 0, Z(404), 0, TS);
  for (const x of [-12 * TS, 12 * TS]) physics.addCircle(x, Z(404), 1.1 * TS);
  take(0, Z(404), 32);
  const CS = 2.1, CX = -60;
  place(buildCastle(rand), CX, Z(458), 0, CS);
  physics.addBox(CX - 18 * CS, CX + 18 * CS, Z(458) - 14 * CS, Z(458) + 18 * CS);
  take(CX, Z(458), 40);
  const PS = 2.3, PX = 100;
  place(buildPagoda(), PX, Z(446), 0, PS);
  physics.addBox(PX - 9 * PS, PX + 9 * PS, Z(446) - 9 * PS, Z(446) + 11.5 * PS);
  take(PX, Z(446), 24);
  pond(stud, flat, POND, rand);
  take(POND.x, POND.z, POND.rz + 4);
  place(buildTorii(10, 13), POND.x + POND.rx - 2, POND.z, Math.PI / 2, 1.8);
  take(POND.x + POND.rx, POND.z, 12);

  // trees
  // big trees: a sakura is ~15.5s tall with a crown ~12s across, a maple ~14s / 8s, a pine ~11s /
  // 10s; each stands far enough out that its crown stays off the path and inside the walls
  const trees = [
    [sakura, 62, 100, 3], [sakura, 118, 205, 2.3], [sakura, 118, 282, 2.4], [sakura, 60, 360, 3],
    [sakura, -55, 125, 3.2], [sakura, -118, 185, 2.6], [sakura, -55, 262, 2.4], [sakura, -50, 318, 2], [sakura, -60, 372, 2.6],
    [maple, 118, 40, 3.2], [maple, 118, 345, 3.4], [maple, -60, 30, 3], [maple, -60, 205, 3],
    [bonsaiPine, 118, 140, 2.8], [bonsaiPine, 40, 474, 2.2], [bonsaiPine, 130, 395, 1.8], [bonsaiPine, -125, 128, 2.2], [bonsaiPine, -128, 310, 2], [bonsaiPine, -128, 462, 1.9],
  ];
  for (const [fn, x, d, s] of trees) {
    fn(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 1.2 * s);
    take(x, Z(d), 6 * s);
  }
  for (let n = 0, tries = 0; n < 22 && tries < 400; tries++) {
    const x = (rand() * 2 - 1) * (HX - 8), z = Z(10 + rand() * (zone.depth - 20));
    if (!free(x, z, 3) || ((x - POND.x) / (POND.rx + 4)) ** 2 + ((z - POND.z) / (POND.rz + 4)) ** 2 < 1) continue;
    n++;
    bush(stud, x, z, 1.2 + rand() * 0.6, rand);
    take(x, z, 4);
  }
  for (let n = 0, tries = 0; n < 160 && tries < 1600; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1) || ((x - POND.x) / (POND.rx + 3)) ** 2 + ((z - POND.z) / (POND.rz + 3)) ** 2 < 1) continue;
    n++;
    if (rand() < 0.55) addGrassTuft(flat, x, z, 1.4, rand);
    else flat.box(x, 0, z, 1.4 + rand() * 2, 0.1, 1.4 + rand() * 2, pick(rand, ['#f590c4', '#ffd0e6', '#ffffff']), { ry: rand() });
  }

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: lit() }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: () => {},
    inWater: (x, z) => ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < 1,
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    // the paddock's guard: a ninja asleep in its back corner, under the Japanese flag
    guard: { x: 76, z: Z(305), facing: Math.PI / 2, country: 'japan', costume: 'ninja' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
