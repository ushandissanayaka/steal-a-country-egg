// Stage 11, the Arctic, after the reference video: deep white snow, studded like the rest of the world,
// a path of pale grey tiles down the middle, slate-blue walls topped with snow.
//  - a giant Christmas tree near the start: drooping green boughs wound with gold garland, baubles,
//    a big gold star turning on top, presents under it and a ring of candy-cane posts and red rope;
//  - Victorian street lamps down both sides: a black post, two curled arms with glowing lanterns, a
//    holly wreath with a red bow;
//  - wrecked wooden ships stuck fast in the snow by the left wall: one tipped over with its mast
//    leaning and torn sails hanging, a long hull broken in the middle, and a bow with its bowsprit;
//    crates and ice lying round them;
//  - an igloo camp: snow-block igloos, a campfire with log seats and lanterns on posts, a canvas tent,
//    a sled and two huskies;
//  - an ice swan sculpture behind gold posts and red velvet rope;
//  - ice crystals, frosted birches, bare ice trees, snowy pines, snowmen and drifts along the walls;
//  - the egg paddock: pale floor behind a wooden fence, a candy cane, and a guard in a blue parka
//    asleep in it under Norway's flag.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng } from '../util/geometry.js';
import { buildPaddock, tilePath } from './paddockKit.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const SNOW = '#f8fbff';
const SNOWS = ['#ffffff', '#f4f8fe', '#eaf2fc', '#f8fbff'];
const ICE = ['#a8e0ff', '#c4ecff', '#88d0f8', '#d8f4ff'];
const WOOD = ['#8a5a32', '#7a4e2a', '#9a6a3a', '#6e4626'];
const IRON = '#262a36';
const GOLD = '#f0c030';

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// A rope sagging from a to b at height y, drawn as a chain of little cubes.
function sagRope(v, ax, az, bx, bz, y, sag, col, size = 0.35) {
  const len = Math.hypot(bx - ax, bz - az), n = Math.max(2, Math.round(len / (size * 1.1)));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, y - sag * 4 * t * (1 - t), az + (bz - az) * t, size, size, size, col);
  }
}

// A straight beam from (ax, ay) to (bx, by) in the x-y plane at z.
function beam(v, ax, ay, bx, by, z, t, col) {
  const dx = bx - ax, dy = by - ay;
  v.box((ax + bx) / 2, (ay + by) / 2 - t / 2, z, Math.hypot(dx, dy), t, t, col, { rz: Math.atan2(dy, dx) });
}

function candyCane(v, x, z, h = 5) {
  for (let i = 0; i * 0.7 < h; i++) v.box(x, i * 0.7, z, 0.7, 0.7, 0.7, i % 2 ? '#ffffff' : '#e8202a');
  const y = Math.ceil(h / 0.7) * 0.7;
  v.box(x, y, z, 0.7, 0.7, 0.7, '#ffffff');
  v.box(x + 0.6, y + 0.4, z, 0.7, 0.7, 0.7, '#e8202a');
  v.box(x + 1.3, y, z, 0.7, 0.7, 0.7, '#ffffff');
  v.box(x + 1.4, y - 0.7, z, 0.7, 0.7, 0.7, '#e8202a');
}

// ---------------------------------------------------------------- lamps

// A Victorian lamp: a black post on a square foot, two arms curling out to hanging lanterns that glow,
// a finial on top and a holly wreath with a red bow facing the path.
function streetLamp(v, glow, x, z, S = 1) {
  const face = x < 0 ? 1 : -1;
  // every offset from the lamp's foot and every size scaled by S
  const b = (vv, dx, y, dz, w, h, d, col) => vv.box(x + dx * S, y * S, z + dz * S, w * S, h * S, d * S, col);
  b(v, 0, 0, 0, 1.6, 1, 1.6, IRON);
  b(v, 0, 1, 0, 0.6, 9.4, 0.6, IRON);
  b(v, 0, 10.4, 0, 0.9, 0.5, 0.9, IRON);
  b(v, 0, 10.9, 0, 0.3, 0.9, 0.3, IRON);
  for (const k of [-1, 1]) {
    const lz = k * 2.4;
    b(v, 0, 9.7, k * 1.2, 0.3, 0.3, 2.6, IRON);
    b(v, 0, 9.7, lz, 0.3, 1.1, 0.3, IRON);
    b(v, 0, 8.9, k * 1.8, 0.25, 0.25, 0.9, IRON);
    b(v, 0, 9.2, lz, 1.5, 0.45, 1.5, IRON);
    b(glow, 0, 7.2, lz, 1.1, 2, 1.1, '#ffe08a');
    addLamp(x, 8.2 * S, z + lz * S, '#ffe08a', { r: 9 * S });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b(v, sx * 0.6, 7.2, lz + sz * 0.6, 0.15, 2, 0.15, IRON);
    b(v, 0, 6.9, lz, 1.4, 0.3, 1.4, IRON);
  }
  // the wreath
  const wx = face * 0.4;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    b(v, wx, 3.6 + Math.sin(a) * 0.85, Math.cos(a) * 0.85, 0.45, 0.6, 0.6, i % 3 ? '#2a8a3a' : '#1e7a30');
  }
  for (const k of [-1, 1]) b(v, wx + face * 0.1, 2.6, k * 0.3, 0.2, 0.45, 0.45, '#d8202a');
  b(v, wx + face * 0.12, 2.4, 0, 0.2, 0.9, 0.25, '#d8202a');
}

// ---------------------------------------------------------------- the Christmas tree

// A giant Christmas tree, built round the origin: a red skirt, a trunk, layers of drooping boughs
// narrowing to the top, gold garland wound round it, baubles, presents, and a ring of candy-cane
// posts joined by red rope. Its star is returned as its own mesh so it can turn.
function buildChristmasTree(rand) {
  const v = new Voxels();
  const glow = new Voxels();
  v.box(0, 0, 0, 18, 0.35, 18, '#c8202a');
  v.box(0, 0, 0, 4.4, 5, 4.4, '#6a4022');
  const LAYERS = 17;
  let topY = 0;
  for (let k = 0; k < LAYERS; k++) {
    const y = 4 + k * 2.6, r = 20 * (1 - k / (LAYERS + 1)) + 1.4;
    topY = y + 2.8;
    v.box(0, y, 0, r * 1.5, 2.8, r * 1.5, '#2a8a3a', { ry: k * 0.35 });
    v.box(0, y + 0.4, 0, r * 1.4, 2.6, r * 1.4, '#34a044', { ry: k * 0.35 + 0.78 });
    // boughs drooping out round the edge
    const n = Math.max(6, Math.round(r * 1.3));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.4, rr = r * 0.82;
      v.box(Math.cos(a) * rr, y - 0.4, Math.sin(a) * rr, 2.6, 1.3, 2.2, i % 2 ? '#2f9a40' : '#238030', { ry: -a, rz: -0.35 });
      // the gold garland spirals down the tree
      if ((i + k * 3) % n < Math.max(2, n / 3)) v.box(Math.cos(a) * (rr + 0.9), y + 0.6, Math.sin(a) * (rr + 0.9), 1.5, 0.5, 0.6, GOLD, { ry: -a + Math.PI / 2 });
      if (rand() < 0.28) {
        const c = pick(rand, ['#e8202a', '#2a6ad8', '#ffd23a', '#e8202a', '#ffffff']);
        (rand() < 0.4 ? glow : v).box(Math.cos(a) * (rr + 1.2), y - 0.6, Math.sin(a) * (rr + 1.2), 0.9, 0.9, 0.9, c);
      }
    }
  }
  // presents
  for (let i = 0; i < 12; i++) {
    const a = rand() * Math.PI * 2, r = 9 + rand() * 4, s = 1.6 + rand() * 1.6;
    const px = Math.cos(a) * r, pz = Math.sin(a) * r, ry = rand();
    const c = pick(rand, ['#d8202a', '#2a8a3a', '#2a6ad8', '#ffd23a', '#ffffff', '#c83ad8']);
    const rib = c === '#ffd23a' || c === '#ffffff' ? '#d8202a' : '#ffd23a';
    v.box(px, 0.3, pz, s, s * 0.8, s, c, { ry });
    v.box(px, 0.3, pz, s + 0.06, s * 0.8 + 0.06, 0.35, rib, { ry });
    v.box(px, 0.3, pz, 0.35, s * 0.8 + 0.06, s + 0.06, rib, { ry });
  }
  // the fence of candy-cane posts and red rope
  const R = 22, N = 18;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
    const x = Math.cos(a) * R, z = Math.sin(a) * R;
    for (let j = 0; j < 6; j++) v.box(x, j * 0.6, z, 0.6, 0.6, 0.6, j % 2 ? '#ffffff' : '#e8202a');
    v.box(x, 3.6, z, 0.8, 0.4, 0.8, GOLD);
    sagRope(v, x, z, Math.cos(b) * R, Math.sin(b) * R, 3.2, 0.9, '#d8202a', 0.32);
  }
  // the star: five crossed points of gold
  const star = new Voxels();
  for (let k = 0; k < 5; k++) star.box(0, -4, 0, 1.6, 8, 1.2, '#ffd83a', { rz: (k * Math.PI) / 5 });
  star.box(0, -1.5, 0, 3, 3, 1.6, '#fff4a0');
  const g = new THREE.Group();
  g.add(v.mesh());
  g.add(glow.mesh({ flat: true, castShadow: false, material: lit() }));
  const starMesh = star.mesh({ flat: true, castShadow: false, material: lit() });
  starMesh.position.y = topY + 3.6;
  g.add(starMesh);
  return { group: g, star: starMesh };
}

// ---------------------------------------------------------------- wrecked ships

// A wooden ship's hull along x (stern at -L/2, bow at +L/2), W wide, H to the deck. Options: a stern
// castle with ice-blue windows, a mast with a cross-yard and torn sails and its ropes, a bowsprit, a
// gap broken out of the middle, a ragged broken stern.
function buildShip(rand, { L = 44, W = 13, H = 10, castle = true, mastH = 26, sails = true, bowsprit = true, gap = null, ragged = false, flag = false } = {}) {
  const v = new Voxels();
  const step = 1.6;
  let i = 0;
  for (let x = -L / 2; x < L / 2; x += step, i++) {
    const t = (x + L / 2) / L, cx = x + step / 2;
    if (gap && t > gap[0] && t < gap[1]) {
      v.box(cx, 0, 0, step, H * 0.25, W * 0.45, '#4a3020');
      for (const s of [-1, 1]) if (rand() < 0.6) v.box(cx, 0, s * W * 0.34, 0.6, H * (0.35 + rand() * 0.55), 0.6, '#5a3a22', { rz: (rand() - 0.5) * 0.4 });
      continue;
    }
    const f = t > 0.72 ? Math.max(0.16, 1 - ((t - 0.72) / 0.28) * 0.84) : t < 0.04 ? 0.92 : 1;
    let h = H + (t > 0.82 ? (t - 0.82) * 16 : 0);
    if (ragged && t < 0.14) h *= 0.45 + rand() * 0.5;
    if (gap && (Math.abs(t - gap[0]) < 0.05 || Math.abs(t - gap[1]) < 0.05)) h *= 0.6 + rand() * 0.3;
    const w = W * f;
    v.box(cx, 0, 0, step + 0.05, H * 0.42, w * 0.62, '#5a3a22');
    v.box(cx, H * 0.42, 0, step + 0.05, h - H * 0.42, w, pick(rand, WOOD));
    for (const s of [-1, 1]) {
      if (rand() < 0.55) v.box(cx, H * 0.42 + rand() * (h - H * 0.42 - 0.9), s * (w / 2 + 0.03), step, 0.8, 0.1, pick(rand, WOOD));
      if (rand() < 0.1) v.box(cx, H * 0.45 + rand() * H * 0.3, s * (w / 2 + 0.05), step * 0.8, 1, 0.1, '#2a1a10');
      if (i % 3 === 1 && t > 0.12 && t < 0.7) v.box(cx, H * 0.62, s * (w / 2 + 0.06), 0.9, 0.9, 0.1, '#1e140c');
      // the rail along the deck's edge
      v.box(cx, h + 1.3, s * (w / 2 - 0.3), step + 0.05, 0.3, 0.3, '#6e4626');
      if (i % 2 === 0) v.box(cx, h, s * (w / 2 - 0.3), 0.35, 1.4, 0.35, '#6e4626');
    }
    v.box(cx, h, 0, step - 0.12, 0.1, w - 1.4, i % 2 ? '#d8a868' : '#c89458');
    if (rand() < 0.35) v.box(cx, h + 0.1, (rand() - 0.5) * (w - 3), step, 0.4, 1.5 + rand() * 3, pick(rand, SNOWS));
  }
  if (castle) {
    const cx = -L / 2 + 4.6;
    v.box(cx, H, 0, 9, 6, W * 0.9, '#7a4e2a');
    v.box(cx, H + 6, 0, 9.3, 0.5, W * 0.9 + 0.3, '#e8b830');
    v.box(cx, H + 6.5, 0, 8, 0.4, W * 0.8, pick(rand, SNOWS));
    for (const z of [-W * 0.28, 0, W * 0.28]) {
      v.box(-L / 2 - 0.08, H + 1.6, z, 0.2, 2.6, 2, '#a8e8ff');
      v.box(-L / 2 - 0.1, H + 4.3, z, 0.2, 0.3, 2.3, '#e8b830');
    }
    for (const s of [-1, 1]) for (const dx of [-2, 2]) v.box(cx + dx, H + 2, s * (W * 0.45 + 0.08), 1.8, 2.2, 0.2, '#a8e8ff');
  }
  if (mastH) {
    const mx = L * 0.06, top = H + mastH;
    v.box(mx, H, 0, 1.3, mastH, 1.3, '#a8784a');
    v.box(mx, H + mastH * 0.72, 0, 0.9, 0.9, W * 1.25, '#8a5a32');
    v.box(mx, H + mastH * 0.92, 0, 0.7, 0.7, W * 0.7, '#8a5a32');
    if (sails) for (let k = 0; k < 6; k++) {
      const z = -W * 0.55 + (k + 0.5) * (W * 1.1) / 6, len = 2.5 + rand() * 8;
      v.box(mx + 0.6, H + mastH * 0.72 - len, z, 0.2, len, W * 0.17, k % 2 ? '#f4f4ee' : '#e4eaf0');
    }
    if (flag) for (let k = 0; k < 4; k++) v.box(mx + 1 + k * 0.9, top - 2 - (k % 2) * 0.4, 0, 0.9, 1.8 - k * 0.2, 0.15, '#f0f0ea');
    beam(v, mx, top, -L / 2 + 1, H + (castle ? 6.5 : 1), 0, 0.22, '#c8a878');
    beam(v, mx, top, L / 2 - 1, H + 4, 0, 0.22, '#c8a878');
  }
  if (bowsprit) v.box(L / 2 + 3.5, H + 3.2, 0, 10, 0.8, 0.8, '#8a5a32', { rz: 0.35 });
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the igloo camp

// An igloo of snow blocks in rings, narrowing to the top, with an entrance tunnel facing +z.
function buildIgloo(R = 8) {
  const v = new Voxels();
  const rows = 6, rowH = (R * 1.05) / rows;
  v.box(0, 0, 0, R * 1.3, rows * rowH - 0.6, R * 1.3, '#eef4fa');
  for (let k = 0; k < rows; k++) {
    const frac = (k + 0.5) / rows, r = R * Math.sqrt(1 - frac * frac) + 0.4;
    const n = Math.max(6, Math.round((2 * Math.PI * r) / 2.6));
    for (let i = 0; i < n; i++) {
      const a = ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
      v.box(Math.cos(a) * r, k * rowH, Math.sin(a) * r, (2 * Math.PI * r) / n - 0.12, rowH - 0.1, 1.6, i % 2 ? '#ffffff' : '#f0f6fc', { ry: -a + Math.PI / 2 });
    }
  }
  v.box(0, rows * rowH - 0.3, 0, R * 0.5, 0.8, R * 0.5, '#ffffff');
  // the entrance tunnel
  for (let k = 0; k < 3; k++) for (const s of [-1, 1]) v.box(s * 1.8, k * 1.4, R + 0.6, 1, 1.35, 4.2, k % 2 ? '#ffffff' : '#f0f6fc');
  v.box(0, 4.2, R + 0.6, 4.6, 1, 4.2, '#ffffff');
  v.box(0, 0, R + 2.6, 2.6, 4.2, 0.2, '#3a5a7a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// Half a ring of snow blocks, a wall the camp is building.
function snowWall(v, x, z, R, ry) {
  for (let k = 0; k < 3; k++) {
    const n = 9 - k;
    for (let i = 0; i <= n; i++) {
      const a = ry + (i / n) * Math.PI;
      v.box(x + Math.cos(a) * R, k * 1.4, z + Math.sin(a) * R, 2.6, 1.3, 1.6, i % 2 ? '#ffffff' : '#f0f6fc', { ry: -a + Math.PI / 2 });
    }
  }
}

// A canvas A-frame tent along z, centred on its group.
function buildTent() {
  const v = new Voxels();
  v.box(0, 0, 0, 3, 0.12, 5, '#c83a2a');
  for (const s of [-1, 1]) v.box(s * 1.25, 0.05, 0, 0.25, 4.4, 5.2, '#f0dca8', { rz: s * 0.62 });
  v.box(0, 3.6, 0, 0.3, 0.3, 6, '#8a5a32');
  for (const z of [-2.8, 2.8]) v.box(0, 0, z, 0.3, 3.8, 0.3, '#8a5a32');
  for (const s of [-1, 1]) v.box(s * 2.8, 0, 2.9, 0.2, 0.5, 0.2, '#6a4428');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

function sled(v, x, z) {
  for (const s of [-1, 1]) {
    v.box(x + s * 0.9, 0, z, 0.25, 0.3, 4.4, '#5a3a22');
    v.box(x + s * 0.9, 0.2, z + 2.3, 0.25, 0.9, 0.25, '#5a3a22');
    v.box(x + s * 0.9, 0.3, z, 0.2, 0.4, 0.2, '#5a3a22');
    v.box(x + s * 0.9, 0.6, z - 1.9, 0.2, 1.4, 0.2, '#5a3a22');
  }
  for (let k = 0; k < 5; k++) v.box(x, 0.65, z - 1.4 + k * 0.75, 2.2, 0.2, 0.6, '#b8783a');
  v.box(x, 1.9, z - 1.9, 2, 0.2, 0.2, '#5a3a22');
}

// A grey and white husky (facing +z).
function husky(v, x, z, ry, s = 1) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, lz) => [x + c * lx + sn * lz, z - sn * lx + c * lz];
  const box = (lx, y, lz, w, h, d, col, rx = 0) => { const [px, pz] = at(lx * s, lz * s); v.box(px, y * s, pz, w * s, h * s, d * s, col, { ry, rx }); };
  const G = '#8a909c', W = '#eef2f6';
  for (const [lx, lz] of [[-0.45, -1.1], [0.45, -1.1], [-0.45, 1.1], [0.45, 1.1]]) box(lx, 0, lz, 0.45, 1.4, 0.45, G);
  box(0, 1.4, 0, 1.4, 1.2, 3, G);
  box(0, 1.3, 0.1, 1.2, 0.45, 2.6, W);
  box(0, 2.3, 1.8, 1.2, 1.1, 1.3, G);
  box(0, 2.3, 2.6, 0.7, 0.55, 0.7, W);
  box(0, 2.6, 3, 0.3, 0.25, 0.1, '#1a1a1a');
  for (const sx of [-0.35, 0.35]) box(sx, 3.4, 1.7, 0.3, 0.5, 0.3, G);
  box(0, 2.5, -1.9, 0.45, 0.45, 1.2, W, -0.6);
}

// ---------------------------------------------------------------- the ice swan

// An ice sculpture of a swan, wings raised, on a pedestal, behind gold posts and red velvet rope.
function buildSwan() {
  const v = new Voxels();
  const A = '#e4f6ff', B = '#c8ecff', C = '#b4e2fa';
  v.box(0, 0, 0, 9, 1, 7, '#dceefa');
  v.box(0, 1, 0, 7, 2.6, 4, A);
  v.box(-0.4, 3.4, 0, 5, 1.4, 3.4, B);
  v.box(-3.8, 3, 0, 2, 2.4, 2.6, A, { rz: -0.5 });
  for (const s of [-1, 1]) {
    v.box(-0.8, 3.2, s * 2.2, 5.6, 3.4, 0.7, C, { rz: -0.35 });
    v.box(-2, 5.2, s * 2.3, 3.6, 2, 0.6, B, { rz: -0.55 });
  }
  v.box(2.9, 3, 0, 1.4, 2.2, 1.4, A);
  v.box(3.4, 5, 0, 1.3, 2.2, 1.3, B);
  v.box(3.5, 7, 0, 1.2, 2, 1.2, A);
  v.box(3.1, 8.8, 0, 1.3, 1.6, 1.3, B);
  v.box(3.6, 10.2, 0, 2.2, 1.5, 1.5, A);
  v.box(5.1, 10.4, 0, 1.6, 0.7, 0.9, '#6ab0e0');
  for (const s of [-1, 1]) v.box(4, 10.9, s * 0.78, 0.3, 0.3, 0.05, '#2a4a7a');
  // the barrier
  const P = [[-8, -6], [8, -6], [8, 6], [-8, 6]];
  for (const [x, z] of P) {
    v.box(x, 0, z, 1, 0.3, 1, GOLD);
    v.box(x, 0, z, 0.4, 3.2, 0.4, GOLD);
    v.box(x, 3.2, z, 0.7, 0.6, 0.7, GOLD);
  }
  for (let i = 0; i < 4; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % 4];
    sagRope(v, ax, az, bx, bz, 2.9, 0.9, '#c8102a', 0.35);
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- trees, ice, snowmen

// A snowy pine: a cone of drooping dark green layers, each dusted white on top.
function snowyPine(v, x, z, s, rand) {
  v.box(x, 0, z, 1 * s, 2.4 * s, 1 * s, '#6a4022');
  for (let k = 0; k < 7; k++) {
    const y = (2 + k * 1.75) * s, w = (7.4 - k * 0.95) * s;
    v.box(x, y, z, w, 1.6 * s, w, k % 2 ? '#2a8a3e' : '#32984a', { ry: k * 0.5 });
    v.box(x, y + 1.6 * s, z, w * 0.72, 0.3 * s, w * 0.72, '#ffffff', { ry: k * 0.5 });
    for (let i = 0; i < 4; i++) {
      const a = k * 0.5 + (i / 4) * Math.PI * 2 + 0.4;
      v.box(x + Math.cos(a) * w * 0.48, y - 0.5 * s, z + Math.sin(a) * w * 0.48, 1.6 * s, 1.2 * s, 1.6 * s, '#24803a', { ry: -a, rz: -0.4 });
    }
  }
  v.box(x, 14.4 * s, z, 0.9 * s, 1.2 * s, 0.9 * s, '#ffffff');
}

// A frosted birch: a white trunk with black marks and a crown of snow-white and ice-blue cubes.
function frostedBirch(v, x, z, s, rand) {
  for (let k = 0; k < 5; k++) {
    v.box(x, k * 2 * s, z, 1 * s, 2 * s, 1 * s, '#f4f4f0');
    if (rand() < 0.8) v.box(x + (rand() - 0.5) * 0.4 * s, (k * 2 + 0.6 + rand()) * s, z + 0.52 * s, 0.6 * s, 0.25 * s, 0.05, '#2a2a2a');
    if (rand() < 0.6) v.box(x + 0.52 * s, (k * 2 + 0.6 + rand()) * s, z, 0.05, 0.25 * s, 0.6 * s, '#2a2a2a');
  }
  for (let k = 0; k < 26; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 4.6 * s, w = (1.6 + rand() * 1.6) * s;
    v.box(x + Math.cos(a) * r, (9 + rand() * 6 - (r / s) * 0.6) * s, z + Math.sin(a) * r, w, w * 0.8, w, pick(rand, ['#ffffff', '#f0f8ff', '#e0f0fc', '#d0e8f8', '#ffffff']), { ry: rand() });
  }
}

// A bare tree of clear blue ice: a trunk forking into angled branches with icy tips.
function iceTree(v, x, z, s, rand) {
  v.box(x, 0, z, 2.4 * s, 0.8 * s, 2.4 * s, '#c8e8f8');
  v.box(x, 0, z, 1.4 * s, 7 * s, 1.4 * s, '#a8d8f4');
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + rand(), len = (3 + rand() * 3) * s, y = (5 + rand() * 3) * s;
    const dx = Math.cos(a), dz = Math.sin(a);
    v.box(x + dx * len * 0.45, y, z + dz * len * 0.45, len, 0.7 * s, 0.7 * s, '#b8e4fa', { ry: -a, rz: 0.6 });
    v.box(x + dx * len * 0.85, y + len * 0.55, z + dz * len * 0.85, 0.9 * s, 2 * s, 0.9 * s, '#d8f4ff');
  }
}

// A cluster of ice crystals on a grey rock.
function iceCrystals(v, x, z, s, rand) {
  for (let k = 0; k < 4; k++) v.box(x + (rand() - 0.5) * 3 * s, 0, z + (rand() - 0.5) * 3 * s, (2 + rand() * 2) * s, (0.6 + rand() * 0.8) * s, (2 + rand() * 2) * s, pick(rand, ['#8a909c', '#9aa0ac', '#7a808c']), { ry: rand() });
  for (let k = 0; k < 9; k++) {
    const a = rand() * Math.PI * 2, r = rand() * 1.8 * s, h = (2.5 + rand() * 6) * s, w = (0.8 + rand() * 1.1) * s;
    v.box(x + Math.cos(a) * r, 0.4 * s, z + Math.sin(a) * r, w, h, w, pick(rand, ICE), { ry: rand(), rx: Math.sin(a) * 0.45, rz: -Math.cos(a) * 0.45 });
  }
}

// A snowman of three balls (facing +z): a black top hat with a red band, coal eyes and buttons, a
// carrot nose, a red scarf and stick arms.
function snowman(v, x, z, ry, s = 1) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, lz) => [x + c * lx + sn * lz, z - sn * lx + c * lz];
  const box = (lx, y, lz, w, h, d, col, extra = {}) => { const [px, pz] = at(lx * s, lz * s); v.box(px, y * s, pz, w * s, h * s, d * s, col, { ry: ry + (extra.ry || 0), rz: extra.rz || 0 }); };
  box(0, 0, 0, 5, 4.4, 5, '#ffffff');
  box(0, 4.2, 0, 3.8, 3.4, 3.8, '#f8fbff');
  box(0, 7.4, 0, 3, 2.8, 3, '#ffffff');
  box(0, 10.1, 0, 3.4, 0.3, 3.4, '#1a1a1a');
  box(0, 10.4, 0, 2.2, 2.2, 2.2, '#1a1a1a');
  box(0, 10.5, 0, 2.26, 0.45, 2.26, '#d8202a');
  for (const ex of [-0.6, 0.6]) box(ex, 8.9, 1.52, 0.4, 0.4, 0.1, '#1a1a1a');
  box(0, 8.3, 2.1, 0.45, 0.45, 1.4, '#ff8a1a');
  for (const by of [5, 6.1, 7.0]) box(0, by, 1.92, 0.45, 0.45, 0.1, '#1a1a1a');
  box(0, 7.1, 0, 3.6, 0.6, 3.6, '#d8202a');
  box(0.9, 5.6, 1.85, 0.7, 1.6, 0.3, '#d8202a');
  for (const sx of [-1, 1]) box(sx * 2.8, 6.4, 0, 2.6, 0.3, 0.3, '#6a4428', { rz: sx * 0.5 });
}

// ---------------------------------------------------------------- the stage

export function buildArctic(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(11220);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const P = { x0: 26, x1: 88, z0: Z(982), z1: Z(920) };
  const pad = buildPaddock(stud, scene, physics, zone, P, { floor: '#fffaf0', edge: '#f4dc98', post: '#8a5228', rail: '#a8683a' });
  const free = (x, z, r) => Math.abs(x) > 9 + r && Math.abs(x) < HX - r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r) && !pad.contains(x, z, r);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.multiplyScalar(s);
    scene.add(obj);
    return obj;
  };

  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, SNOW);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 4 + rand() * 8, pick(rand, ['#eef4fc', '#ffffff', '#e6eef8']), { ry: rand() });
  }
  tilePath(stud, zone, rand, ['#d4d8e2', '#dcdfe8', '#cacfda', '#e4e7ee']);

  // the giant Christmas tree near the start (~84 tall to the tip of its star), and a smaller one
  // further on about as tall as the walls
  const XS = 1.5;
  const xmas = buildChristmasTree(rand);
  place(xmas.group, 56, Z(90), 0, XS);
  physics.addCircle(56, Z(90), 10.4 * XS);
  take(56, Z(90), 23 * XS);
  const XS2 = 0.8;
  const xmasSmall = buildChristmasTree(rng(4411));
  place(xmasSmall.group, -64, Z(760), 0.4, XS2);
  physics.addCircle(-64, Z(760), 10.4 * XS2);
  take(-64, Z(760), 23 * XS2);

  // lamps down both sides
  const LAMP = 1.8;
  for (let d = 30, i = 0; d < zone.depth - 10; d += 52, i++) {
    const x = (i % 2 ? 1 : -1) * 12;
    if (!free(x, Z(d), 1.5)) continue;
    streetLamp(stud, glow, x, Z(d), LAMP);
    physics.addCircle(x, Z(d), 0.8 * LAMP);
    take(x, Z(d), 4 * LAMP);
  }

  // the wrecks by the left wall: one tipped over (its mast ~65 up, leaning to the wall), a long hull
  // broken in two, a lone bow
  {
    const s = 1.8;
    const ship = buildShip(rand, { L: 46, W: 14, H: 10, mastH: 28 });
    const tilt = new THREE.Group();
    ship.rotation.set(-0.32, 0, 0.18);
    ship.position.y = -1.6;
    tilt.add(ship);
    place(tilt, -114, Z(190), Math.PI / 2, s);
    physics.addBox(-114 - 7 * s, -114 + 7 * s, Z(190) - 23 * s, Z(190) + 23 * s);
    take(-114, Z(190), 23 * s);
  }
  {
    const s = 1.7;
    place(buildShip(rand, { L: 44, W: 13, H: 9, mastH: 18, sails: false, flag: true, gap: [0.42, 0.56], bowsprit: false }), -110, Z(330), Math.PI / 2, s);
    physics.addBox(-110 - 6.5 * s, -110 + 6.5 * s, Z(330) - 22 * s, Z(330) + 22 * s);
    take(-110, Z(330), 22 * s);
  }
  {
    const s = 1.8;
    const bow = buildShip(rand, { L: 28, W: 13, H: 9, castle: false, mastH: 0, ragged: true });
    bow.position.y = -0.8;
    place(bow, -104, Z(410), Math.PI / 2 + 0.12, s);
    physics.addBox(-104 - 6.5 * s, -104 + 6.5 * s, Z(410) - 15 * s, Z(410) + 14 * s);
    take(-104, Z(410), 15 * s);
  }
  // snow banked against the wrecks, crates and broken ice round them
  for (const [x, d, w, l] of [[-114, 190, 32, 84], [-110, 330, 26, 76], [-104, 410, 26, 50]]) {
    for (let k = 0; k < 10; k++) {
      const side = rand() < 0.5 ? -1 : 1;
      stud.box(x + side * (w / 2 - 1 + rand() * 3), 0, Z(d) + (rand() - 0.5) * l, 4 + rand() * 6, 1.4 + rand() * 3, 4 + rand() * 7, pick(rand, SNOWS), { ry: rand() * 0.4 });
    }
  }
  for (let n = 0, tries = 0; n < 14 && tries < 300; tries++) {
    const x = -84 + rand() * 40, d = 160 + rand() * 280;
    if (!free(x, Z(d), 2.6)) continue;
    n++;
    if (rand() < 0.6) {
      const s = 2.2 + rand() * 1.8;
      stud.box(x, 0, Z(d), s, s, s, '#a8743e', { ry: rand() });
      stud.box(x, s * 0.4, Z(d), s + 0.06, 0.3 * s / 1.6, s + 0.06, '#6a4428', { ry: 0 });
      physics.addCircle(x, Z(d), s * 0.6);
    } else {
      stud.box(x, 0, Z(d), 3 + rand() * 4, 0.8 + rand() * 1, 2.4 + rand() * 3, pick(rand, ICE), { ry: rand(), rz: (rand() - 0.5) * 0.4 });
    }
    take(x, Z(d), 4);
  }

  // the igloo camp: two big igloos by the right wall (~22 and ~14 tall), their tunnels to the path
  {
    const s = 2.6;
    place(buildIgloo(8), 125, Z(500), -Math.PI / 2, s);
    physics.addCircle(125, Z(500), 8.4 * s);
    physics.addBox(125 - 10.7 * s, 125 - 6 * s, Z(500) - 2.4 * s, Z(500) + 2.4 * s);
    take(122, Z(500), 9.6 * s);
  }
  {
    const s = 2.2;
    place(buildIgloo(6), 126, Z(554), -Math.PI / 2 - 0.4, s);
    physics.addCircle(126, Z(554), 6.4 * s);
    take(124, Z(554), 7.6 * s);
  }
  snowWall(stud, 106, Z(452), 7, Math.PI / 2);
  physics.addCircle(106, Z(452), 7);
  take(106, Z(452), 10);
  place(buildTent(), 78, Z(462), 0.3, 2.2);
  physics.addCircle(78, Z(462), 6);
  take(78, Z(462), 9);
  const fx = 80, fz = Z(500);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    stud.box(fx + Math.cos(a) * 2, 0, fz + Math.sin(a) * 2, 1.1, 0.7, 1.1, pick(rand, ['#8a909c', '#7a808c']), { ry: a });
  }
  for (const a of [0.3, 1.9]) stud.box(fx, 0.4, fz, 3.4, 0.7, 0.7, '#6a4022', { ry: a });
  const flame = new Voxels();
  flame.box(0, 0, 0, 1.8, 1.4, 1.8, '#ff6a1a');
  flame.box(0, 1.2, 0, 1.2, 1.4, 1.2, '#ffa82a', { ry: 0.6 });
  flame.box(0, 2.4, 0, 0.6, 1, 0.6, '#ffe04a');
  const flameMesh = flame.mesh({ flat: true, castShadow: false, material: lit() });
  flameMesh.position.set(fx, 0.6, fz);
  scene.add(flameMesh);
  for (const [lx, lz, ry] of [[fx, fz + 6, 0], [fx, fz - 6, 0], [fx + 6, fz, Math.PI / 2], [fx - 5.5, fz + 3, 0.6]]) stud.box(lx, 0, lz, 4, 1, 1.1, '#7a4a26', { ry });
  for (const k of [-1, 1]) {
    const px = fx - 4, pz = fz + k * 9;
    stud.box(px, 0, pz, 0.5, 6.4, 0.5, '#7a4a26');
    stud.box(px + 0.8, 6, pz, 1.8, 0.3, 0.3, '#7a4a26');
    stud.box(px + 1.4, 4.6, pz, 1.1, 0.3, 1.1, IRON);
    glow.box(px + 1.4, 4.9, pz, 0.9, 1.2, 0.9, '#ffd06a');
    stud.box(px + 1.4, 6.1, pz, 1.1, 0.3, 1.1, IRON);
    physics.addCircle(px, pz, 0.5);
  }
  physics.addCircle(fx, fz, 2.4);
  take(fx, fz, 11);
  sled(stud, 68, Z(484));
  husky(stud, 64, Z(500), 0.5, 1.1);
  husky(stud, 70, Z(514), -2.2, 1);
  for (const [x, d] of [[68, 484], [64, 500], [70, 514]]) { physics.addCircle(x, Z(d), 1.4); take(x, Z(d), 3); }

  // the ice swan, a giant sculpture (~41 tall) behind its posts and rope
  {
    const s = 3.5;
    place(buildSwan(), 50, Z(650), Math.PI, s);
    physics.addBox(50 - 8.3 * s, 50 + 8.3 * s, Z(650) - 6.3 * s, Z(650) + 6.3 * s);
    take(50, Z(650), 9 * s);
  }

  // candy canes
  candyCane(stud, 84, Z(923), 5);
  candyCane(stud, 22, Z(64), 5);
  candyCane(stud, 22, Z(116), 5);

  // snowmen (~22 tall)
  for (const [x, d, ry] of [[-32, 140, Math.PI / 2], [34, 250, -Math.PI / 2], [-36, 700, Math.PI / 2], [64, 840, -Math.PI / 2]]) {
    const s = 1.8;
    if (!free(x, Z(d), 3)) continue;
    snowman(stud, x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 2.4 * s);
    take(x, Z(d), 5 * s);
  }

  // ice crystals (~25-40 tall), frosted birches (~40-55), ice trees (~40-48), snowy pines (~37-56)
  for (const [x, d, s] of [[-60, 232, 4], [62, 290, 3.6], [30, 540, 3.2], [-40, 590, 4.2], [-30, 1010, 3.6], [126, 400, 4.4], [-130, 860, 4], [40, 1040, 3.4]]) {
    if (!free(x, Z(d), 4)) continue;
    iceCrystals(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 2.2 * s);
    take(x, Z(d), 3 * s);
  }
  for (const [x, d, s] of [[-70, 100, 3], [-132, 40, 3.2], [132, 190, 3.4], [-60, 480, 2.8], [-132, 620, 3.4], [124, 720, 3], [-44, 880, 2.8], [112, 940, 3.2], [130, 1060, 2.8]]) {
    if (!free(x, Z(d), 4)) continue;
    frostedBirch(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.8 * s);
    take(x, Z(d), 3 * s);
  }
  for (const [x, d, s] of [[-50, 800, 3.2], [124, 610, 3], [-110, 520, 3.4]]) {
    if (!free(x, Z(d), 4)) continue;
    iceTree(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 1 * s);
    take(x, Z(d), 3 * s);
  }
  for (const [x, d, s] of [[100, 30, 3.2], [-90, 60, 2.8], [96, 170, 3.6], [130, 270, 2.8], [80, 350, 3], [-70, 610, 3.4], [70, 720, 3], [-120, 720, 3.6], [96, 810, 3.4], [-90, 920, 3], [-30, 960, 2.6], [130, 1040, 2.8], [-130, 1010, 3.2], [-40, 280, 2.6], [30, 440, 2.6], [-40, 1060, 2.4]]) {
    if (!free(x, Z(d), 4)) continue;
    snowyPine(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 1.2 * s);
    take(x, Z(d), 4 * s);
  }

  // big drifts banked along the walls, and a few lumps of snow about the field
  for (const side of [-1, 1]) for (let d = 10; d < zone.depth; d += 30 + rand() * 30) {
    const x = side * (HX - 6 - rand() * 4), z = Z(d);
    if (taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + 6)) continue;
    const w = 8 + rand() * 8, l = 12 + rand() * 14;
    stud.box(x, 0, z, w, 2.4 + rand() * 3, l, pick(rand, SNOWS));
    stud.box(x + side * 2, 2.2, z, w * 0.6, 2 + rand() * 3, l * 0.6, pick(rand, SNOWS));
  }
  for (let n = 0, tries = 0; n < 50 && tries < 900; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1.4)) continue;
    n++;
    stud.box(x, 0, z, 1 + rand() * 2, 0.4 + rand() * 0.8, 1 + rand() * 2, pick(rand, rand() < 0.2 ? ICE : SNOWS), { ry: rand() * 3 });
  }

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: lit() }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: (dt, t) => {
      xmas.star.rotation.y = t * 0.8;
      xmasSmall.star.rotation.y = -t * 0.8;
      const f = 1 + Math.sin(t * 9) * 0.12 + Math.sin(t * 23) * 0.06;
      flameMesh.scale.set(1 + Math.sin(t * 13) * 0.06, f, 1 + Math.cos(t * 11) * 0.06);
    },
    inWater: () => false,
    spots: pad.spots,
    // the paddock's guard: a man in a blue parka and bobble hat, asleep under Norway's flag
    guard: { x: 80, z: Z(975), facing: Math.PI / 2, country: 'norway', costume: 'parka' },
    labelSigns: pad.labelSigns,
  };
}
