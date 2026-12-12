// Stage 1, Europe: a countryside farm, after the reference video. Down the middle runs a path of pale
// stone slabs. Either side lie sandy paddocks with orange wooden fences round their corners and a
// "Recommended" sign, where the country eggs sit in their nests. Round them: a stone farmhouse with a
// dark blue roof, a chimney and shuttered windows; a tall stone windmill with a wooden balcony and
// turning lattice sails; a stone well under a little red roof; broken tree stumps with fallen pieces
// of trunk; cut logs lying in the grass with red mushrooms growing on them and ferns round them; a
// pond; a group of pines and two groups of white birches by the walls; flowers and grass. The ground
// is the video's: one even bright green of studded grass, not the checker of the Starting Place.
//
// Everything is built in blocks. Stone, wood and the path are studded like the rest of the world;
// leaves, flowers and ferns are smooth.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';
import { addSmallFlower, addGrassTuft, PETALS } from './GardenDecor.js';
import { addFlower, addLilyPad } from './Trees.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const STONE = ['#c9ced3', '#b9bfc5', '#d6dadd', '#aeb4ba'];
const STONE_DARK = ['#8e949b', '#9aa0a7', '#838990', '#a3a9af'];
const BARK = ['#6e4426', '#7a4c2a', '#5f3a20'];
const WOOD = '#d9b27a';
const WOOD_DARK = '#b88a52';
const PINE = ['#2f8a3a', '#3a9a40', '#277a36', '#35923c'];
const BIRCH_LEAF = ['#8fe05a', '#7ad04a', '#9ee86a'];
const FENCE = '#f39a2b';
const FENCE_DARK = '#d97a1a';

// ---------------------------------------------------------------- the layout (world units)

// The paddock the eggs sit in: [minX, maxX, minZ, maxZ]. The sign stands at the corner nearest the path.
export const PADDOCKS = [
  { x0: -96, x1: -26, z0: -102, z1: -40 },
];
// Trees stand by the walls in groups: big pines (some about as tall as the walls, some well above
// them) and three groups of three white birches, the leader of each towering over the walls.
// A pine is about 21.7 * size tall. [x, z, size, height]
const PINES = [[130, -62, 3.2], [112, -84, 2.2], [124, -36, 2.5], [-132, -34, 2.3], [136, -232, 2.4], [-132, -300, 3]];
const TALL = WORLD.trackWallHeight + 20;
const BIRCHES = [
  [[-134, -214, 2.8, TALL], [-122, -232, 2, 40], [-138, -248, 2.2, 50]],
  [[134, -268, 2.8, TALL - 2], [121, -284, 2, 36], [137, -300, 2.2, 46]],
  [[135, -126, 2.6, TALL - 10], [123, -142, 2, 40], [138, -153, 1.8, 30]],
];
const HOUSE = { x: -118, z: -158, ry: Math.PI / 2, scale: 2.6 }; // its door looks east, at the path (~62 tall)
const WINDMILL = { x: 112, z: -176, ry: -Math.PI / 2, scale: 1.35 }; // door and sails look west, at the path (~84 to the cap)
const WELL = { x: -36, z: -140, scale: 1.6 };
const POND = { x: 66, z: -196, rx: 12, rz: 8 };

const pathX = () => 0; // the path runs straight up the middle

// ---------------------------------------------------------------- small pieces

// A fern: fronds arching out from the middle, each a chain of leaflets.
export function fern(v, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.5;
    const len = (0.8 + rand() * 0.4) * s;
    const c = rand() < 0.5 ? '#3cae3a' : '#2f9a34';
    for (let k = 0; k < 5; k++) {
      const d = (0.2 + k * 0.42) * len;
      const y = (0.15 + Math.sin((k / 4) * Math.PI * 0.8) * 2.1) * len;
      const w = (0.75 - k * 0.12) * s;
      v.box(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.55 * len, 0.14 * s, w, k % 2 ? c : shade(c, 1.12), { ry: -a, rz: 0.9 - k * 0.45 });
    }
  }
}

// A big red mushroom with white spots, standing at height y.
function mushroom(v, x, y, z, s, rand) {
  v.box(x, y, z, 0.5 * s, 1.1 * s, 0.5 * s, '#f4efe4');
  v.box(x, y + 0.95 * s, z, 1.7 * s, 0.4 * s, 1.7 * s, '#e8322e');
  v.box(x, y + 1.3 * s, z, 1.2 * s, 0.3 * s, 1.2 * s, '#f0443a');
  v.box(x, y + 1.55 * s, z, 0.6 * s, 0.15 * s, 0.6 * s, '#f0443a');
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = (0.35 + rand() * 0.4) * s;
    v.box(x + Math.cos(a) * r, y + 1.32 * s + (r < 0.5 * s ? 0.25 * s : 0), z + Math.sin(a) * r, 0.22 * s, 0.06 * s, 0.22 * s, '#ffffff');
  }
  for (const sx of [-1, 1]) v.box(x + sx * 0.82 * s, y + 1.05 * s, z, 0.1 * s, 0.18 * s, 0.25 * s, '#ffffff');
}

// A grey rock of a few blocks.
export function rock(v, x, z, s, rand) {
  v.box(x, 0, z, 1.6 * s, 0.9 * s, 1.3 * s, pick(rand, STONE_DARK), { ry: rand() * 3 });
  v.box(x + 0.4 * s, 0.5 * s, z - 0.2 * s, 0.9 * s, 0.6 * s, 0.8 * s, pick(rand, STONE), { ry: rand() * 3 });
}

// A log lying on its side along angle ry (its length on local x), its cut ends pale with rings.
export function log(v, x, z, len, r, ry, rand, { y = 0, hollow = false } = {}) {
  const bark = pick(rand, BARK);
  v.box(x, y + r * 0.1, z, len, r * 1.7, r * 2, bark, { ry });
  v.box(x, y, z, len, r * 2, r * 1.7, shade(bark, 0.9), { ry });
  // bark ridges along it
  for (let k = 0; k < 4; k++) v.box(x, y + r * (0.3 + k * 0.4), z, len * (0.6 + rand() * 0.35), 0.2, r * 2.08, shade(bark, 0.8 + rand() * 0.3), { ry });
  const cx = Math.cos(ry), cz = -Math.sin(ry);
  for (const e of [-1, 1]) {
    const ex = x + cx * e * len / 2, ez = z + cz * e * len / 2;
    v.box(ex, y + r * 0.15, ez, 0.12, r * 1.6, r * 1.6, WOOD, { ry });
    v.box(ex + cx * e * 0.03, y + r * 0.55, ez + cz * e * 0.03, 0.12, r * 0.8, r * 0.8, WOOD_DARK, { ry });
    if (hollow && e > 0) v.box(ex + cx * e * 0.06, y + r * 0.45, ez + cz * e * 0.06, 0.12, r * 1.05, r * 1.05, '#2a1a10', { ry });
  }
}

// ---------------------------------------------------------------- trees

function pine(v, x, z, s, rand) {
  v.box(x, 0, z, 1.3 * s, 4 * s, 1.3 * s, pick(rand, BARK));
  const tiers = 7;
  for (let t = 0; t < tiers; t++) {
    const k = 1 - t / tiers;
    const w = (1.6 + 8 * k) * s;
    const y = (3 + t * 2.1) * s;
    const turn = (t % 2) * Math.PI / 4 + (rand() - 0.5) * 0.3;
    const c = pick(rand, PINE);
    v.box(x, y - 0.5 * s, z, w * 0.82, 0.6 * s, w * 0.82, shade(c, 0.78), { ry: turn });
    v.box(x, y, z, w, 1.5 * s, w, c, { ry: turn });
    v.box(x, y + 1.4 * s, z, w * 0.55, 0.9 * s, w * 0.55, shade(c, 1.08), { ry: turn + Math.PI / 4 });
  }
  v.box(x, (3 + tiers * 2.1) * s, z, 0.6 * s, 2 * s, 0.6 * s, PINE[0]);
}

function birch(v, x, z, s, rand, height = 0) {
  const h = height || (11 + rand() * 3) * s;
  v.box(x, 0, z, 1.1 * s, h, 1.1 * s, '#f2f2ee');
  for (let y = 0.8 * s; y < h - s; y += (0.9 + rand() * 1.1) * s) {
    const side = Math.floor(rand() * 4);
    const [dx, dz] = [[0.56, 0], [-0.56, 0], [0, 0.56], [0, -0.56]][side];
    v.box(x + dx * s, y, z + dz * s, (dx ? 0.1 : 0.5 + rand() * 0.4) * s, 0.22 * s, (dz ? 0.1 : 0.5 + rand() * 0.4) * s, '#2a2a2a');
  }
  // two thin branches
  for (const sd of [-1, 1]) v.box(x + sd * 1.2 * s, h * 0.62, z, 2.2 * s, 0.35 * s, 0.35 * s, '#e8e8e2', { rz: sd * 0.6 });
  for (let i = 0; i < 9; i++) {
    const a = rand() * Math.PI * 2, r = (rand() * 2.4) * s;
    const w = (2.6 + rand() * 2) * s;
    v.box(x + Math.cos(a) * r, h - 3 * s + rand() * 4.5 * s, z + Math.sin(a) * r, w, w * 0.9, w, pick(rand, BIRCH_LEAF), { ry: rand() });
  }
}

// ---------------------------------------------------------------- the stone path

function stonePath(v, zone, rand) {
  const W = 12;
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.3 + rand() * 0.8;
    const cx = pathX(z);
    let x = cx - W / 2;
    while (x < cx + W / 2 - 0.5) {
      const w = Math.min(cx + W / 2 - x, 2.8 + rand() * 3.4);
      if (rand() > 0.06) v.box(x + w / 2, 0, z - depth / 2, w - 0.3, 0.16 + rand() * 0.06, depth - 0.3, pick(rand, ['#e4e8ec', '#d6dbe0', '#cfd5db', '#eef0f2']));
      x += w;
    }
    // now and then a stepping stone off to the side
    if (rand() < 0.12) v.box(cx + (rand() < 0.5 ? -1 : 1) * (W / 2 + 1.4), 0, z - depth / 2, 1.8, 0.14, 1.6, '#d6dbe0', { ry: rand() });
    z -= depth;
  }
}

// ---------------------------------------------------------------- the paddocks

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
    v.box(px, 0, pz, 0.75, 3.4, 0.75, FENCE_DARK, { ry });
    v.box(px, 3.4, pz, 0.85, 0.2, 0.85, FENCE, { ry });
  }
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  for (const y of [1.1, 2.4]) v.box(mx, y, mz, len + 0.4, 0.6, 0.35, FENCE, { ry });
}

function paddock(v, flat, p, rand) {
  const { x0, x1, z0, z1 } = p;
  // the sand, with a slightly darker rim and a few darker patches
  v.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0 + 1.2, 0.1, z1 - z0 + 1.2, '#e9c870');
  v.box((x0 + x1) / 2, 0, (z0 + z1) / 2, x1 - x0, 0.14, z1 - z0, '#f6dd8c');
  for (let i = 0; i < 14; i++) {
    const x = x0 + 3 + rand() * (x1 - x0 - 6), z = z0 + 3 + rand() * (z1 - z0 - 6);
    v.box(x, 0, z, 2 + rand() * 4, 0.17, 2 + rand() * 4, rand() < 0.5 ? '#f0d47e' : '#fae6a0');
  }
  // fences round the corners only, open in between, as in the video
  const fx = (x1 - x0) * 0.34, fz = (z1 - z0) * 0.34;
  for (const [cx, sx] of [[x0, 1], [x1, -1]]) {
    for (const [cz, sz] of [[z0, 1], [z1, -1]]) {
      fenceRun(v, cx, cz, cx + sx * fx, cz);
      fenceRun(v, cx, cz, cx, cz + sz * fz);
    }
  }
  // grass tufts and flowers round the outside
  for (let i = 0; i < 16; i++) {
    const t = rand();
    const side = Math.floor(rand() * 4);
    const x = side < 2 ? x0 + t * (x1 - x0) : side === 2 ? x0 - 2 : x1 + 2;
    const z = side >= 2 ? z0 + t * (z1 - z0) : side === 0 ? z0 - 2 : z1 + 2;
    if (rand() < 0.5) addGrassTuft(flat, x, z, 1.4, rand);
    else addSmallFlower(flat, x, z, pick(rand, PETALS), 1.3, rand);
  }
}

// The "Recommended" sign at a paddock's corner by the path: an orange board on two posts.
function paddockSign(scene, v, p) {
  const nearX = Math.abs(p.x0) < Math.abs(p.x1) ? p.x0 : p.x1;
  const out = Math.sign(nearX); // -1: the path is towards +x... (the side away from the paddock)
  const x = nearX - out * 3.5, z = p.z1 + 2.5;
  for (const dz of [-2.2, 2.2]) v.box(x, 0, z + dz, 0.7, 5.4, 0.7, FENCE_DARK);
  v.box(x, 3.2, z, 0.6, 3.6, 6.4, FENCE);
  v.box(x, 6.8, z, 0.8, 0.3, 6.8, FENCE_DARK);
  const face = -out; // the board faces the path
  const label = makeTextPlane([
    { text: '💪 ?', size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
    { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
  ], 3.2);
  label.position.set(x + face * 0.34, 5, z);
  label.rotation.y = face * Math.PI / 2;
  scene.add(label);
  return { label, x, z, face };
}

// ---------------------------------------------------------------- the farmhouse

// A wall of grey bricks from a0 to a1 along local x (at local z = zf, facing out), with openings
// cut out of it ({ a0, a1, y0, y1 }).
function brickWall(v, rand, a0, a1, zf, H, holes, { alongZ = false } = {}) {
  const ROW = 1.1;
  for (let r = 0, y = 0.8; y < H; r++, y += ROW) {
    let a = a0 + (r % 2 ? -0.9 : 0);
    while (a < a1) {
      const len = 1.6 + rand() * 1.2;
      // the brick, cut round any opening in this row
      let segs = [[Math.max(a, a0), Math.min(a + len, a1)]];
      for (const h of holes) {
        if (y + ROW <= h.y0 || y >= h.y1) continue;
        segs = segs.flatMap(([p, q]) => (q <= h.a0 || p >= h.a1 ? [[p, q]] : [[p, Math.min(q, h.a0)], [Math.max(p, h.a1), q]]));
      }
      const c = pick(rand, ['#d5d9dd', '#c4c9ce', '#b8bec4', '#e0e3e6', '#cdd2d6']);
      for (const [s, e] of segs) {
        if (e - s <= 0.15) continue;
        const m = (s + e) / 2, w = e - s - 0.12;
        if (alongZ) v.box(zf, y, m, 1.0, ROW - 0.1, w, c);
        else v.box(m, y, zf, w, ROW - 0.1, 1.0, c);
      }
      a += len;
    }
  }
  // the mortar behind the bricks
  const mid = (a0 + a1) / 2, len = a1 - a0;
  if (alongZ) v.box(zf, 0.8, mid, 0.7, H - 0.8, len, '#8e949b');
  else v.box(mid, 0.8, zf, len, H - 0.8, 0.7, '#8e949b');
}

function windowAt(v, x, y, z, w, h, out, alongZ) {
  // glass, a white frame and cross, brown shutters either side, a sill
  const B = (dx, dy, dz, bw, bh, bd, c) => (alongZ ? v.box(x + dz * out, y + dy, z + dx, bd, bh, bw, c) : v.box(x + dx, y + dy, z + dz * out, bw, bh, bd, c));
  B(0, 0, 0, w, h, 0.5, '#8fcdf5');
  B(0, 0, 0.3, w + 0.5, 0.35, 0.3, '#f0f0ec');
  B(0, h - 0.35, 0.3, w + 0.5, 0.35, 0.3, '#f0f0ec');
  B(-w / 2, 0, 0.3, 0.35, h, 0.3, '#f0f0ec');
  B(w / 2, 0, 0.3, 0.35, h, 0.3, '#f0f0ec');
  B(0, 0, 0.3, 0.25, h, 0.25, '#f0f0ec');
  B(0, h / 2 - 0.12, 0.3, w, 0.25, 0.25, '#f0f0ec');
  for (const sd of [-1, 1]) {
    B(sd * (w / 2 + 1.05), 0, 0.55, 1.7, h + 0.3, 0.3, '#7a4a24');
    for (let k = 1; k < 4; k++) B(sd * (w / 2 + 1.05), (h / 4) * k, 0.72, 1.5, 0.12, 0.1, '#5e361a');
  }
  B(0, -0.3, 0.6, w + 1.2, 0.35, 0.9, '#9aa0a7');
}

function barrel(v, x, z, s = 1) {
  const n = 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    v.box(x + Math.cos(a) * 1.05 * s, 0, z + Math.sin(a) * 1.05 * s, 0.7 * s, 2.6 * s, 0.35 * s, i % 2 ? '#9a6232' : '#8a5428', { ry: -a - Math.PI / 2 });
  }
  v.box(x, 0.2, z, 1.9 * s, 2.3 * s, 1.9 * s, '#7a4a24');
  for (const y of [0.4, 1.9]) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      v.box(x + Math.cos(a) * 1.15 * s, y * s, z + Math.sin(a) * 1.15 * s, 0.75 * s, 0.25 * s, 0.12 * s, '#4a4a52', { ry: -a - Math.PI / 2 });
    }
  }
  v.box(x, 2.55 * s, z, 1.8 * s, 0.1, 1.8 * s, '#b07a44');
}

function buildHouse(rand) {
  const v = new Voxels();
  const W = 28, D = 18, H = 11, R = 8; // front (door) faces +z
  const hw = W / 2, hd = D / 2;
  v.box(0, 0, 0, W + 1.4, 0.8, D + 1.4, '#7f868d');
  const door = { a0: -2.2, a1: 2.2, y0: 0, y1: 7.8 };
  const winF = [{ a0: -10.5, a1: -5.5, y0: 3.4, y1: 8 }, { a0: 5.5, a1: 10.5, y0: 3.4, y1: 8 }];
  brickWall(v, rand, -hw, hw, hd, H, [door, ...winF]);
  brickWall(v, rand, -hw, hw, -hd, H, [{ a0: -9.5, a1: -5.5, y0: 3.4, y1: 8 }, { a0: 5.5, a1: 9.5, y0: 3.4, y1: 8 }]);
  for (const sx of [-1, 1]) brickWall(v, rand, -hd + 0.5, hd - 0.5, sx * hw, H, [{ a0: -2, a1: 2, y0: 3.4, y1: 8 }], { alongZ: true });
  // stone quoins up the corners
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    for (let y = 0.8, k = 0; y < H; y += 1.1, k++) {
      const long = k % 2 ? 1.2 : 2;
      v.box(sx * (hw - long / 2 + 0.3), y, sz * (hd + 0.1), long, 1.0, 1.4, '#9aa0a7');
      v.box(sx * (hw + 0.1), y, sz * (hd - (k % 2 ? 2 : 1.2) / 2 + 0.3), 1.4, 1.0, k % 2 ? 2 : 1.2, '#a3a9af');
    }
  }
  // the gables at both ends: rows of bricks narrowing to the ridge
  const rows = Math.round(R / 1.1);
  for (const sx of [-1, 1]) {
    for (let k = 0; k < rows; k++) {
      const half = (hd + 0.5) * (1 - (k + 0.5) / rows);
      v.box(sx * hw, H + k * 1.1, 0, 1.0, 1.0, half * 2, pick(rand, ['#d5d9dd', '#c4c9ce', '#b8bec4']));
    }
  }
  // the roof: strips of dark blue tiles down both slopes, and a ridge
  const run = hd + 2, slope = Math.hypot(run, R), ang = Math.atan2(R, run);
  const strips = 7;
  for (const sz of [-1, 1]) {
    for (let k = 0; k < strips; k++) {
      const t = (k + 0.5) / strips;
      const y = H + R - t * R, z = sz * t * run;
      v.box(0, y - 0.5, z, W + 3.2, 0.7, slope / strips + 0.15, k % 2 ? '#2f4a8a' : '#36528f', { rx: sz * ang });
      v.box(0, y - 0.85, z + sz * 0.1, W + 3.4, 0.25, slope / strips * 0.25, '#22355f', { rx: sz * ang });
    }
  }
  v.box(0, H + R - 0.3, 0, W + 3.6, 0.9, 1.4, '#22355f');
  // the chimney
  v.box(hw - 6, H + 2, -hd * 0.45, 2.8, R + 3, 2.8, '#9aa0a7');
  v.box(hw - 6, H + R + 4.8, -hd * 0.45, 3.4, 0.6, 3.4, '#7f868d');
  v.box(hw - 6, H + R + 5.2, -hd * 0.45, 1.8, 0.3, 1.8, '#3a3a40');
  // the door: planks in a frame, a handle, a lintel and a step
  for (let i = 0; i < 4; i++) v.box(-1.5 + i, 0.8, hd + 0.35, 0.95, 7, 0.3, i % 2 ? '#7a4a24' : '#865230');
  v.box(1.2, 4, hd + 0.6, 0.3, 0.3, 0.3, '#ffd23a');
  v.box(0, 7.8, hd + 0.4, 5.4, 0.7, 0.8, '#6b4325');
  for (const sx of [-1, 1]) v.box(sx * 2.4, 0.8, hd + 0.4, 0.5, 7, 0.7, '#6b4325');
  v.box(0, 0, hd + 1.6, 6, 0.6, 2.4, '#9aa0a7');
  // windows
  for (const wx of [-8, 8]) windowAt(v, wx, 3.4, hd + 0.1, 4.4, 4.6, 1, false);
  for (const wx of [-7.5, 7.5]) windowAt(v, wx, 3.4, -hd - 0.1, 3.6, 4.6, -1, false);
  for (const sx of [-1, 1]) windowAt(v, sx * (hw + 0.1), 3.4, 0, 3.6, 4.6, sx, true);
  // barrels and a crate by the door
  barrel(v, -hw + 3.5, hd + 3);
  barrel(v, -hw + 6, hd + 2.6, 0.85);
  v.box(hw - 4, 0, hd + 3, 2.6, 2.4, 2.6, '#c08a4a', { ry: 0.3 });
  v.box(hw - 4, 2.4, hd + 3, 2.7, 0.25, 2.7, '#9a6a34', { ry: 0.3 });
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the windmill

export function ringOf(v, rand, y, r, h, depth, sides, colors, off = 0) {
  for (let i = 0; i < sides; i++) {
    const a = ((i + off) / sides) * Math.PI * 2;
    const w = 2 * r * Math.sin(Math.PI / sides) + 0.25;
    v.box(Math.cos(a) * r, y, Math.sin(a) * r, w, h, depth, pick(rand, colors), { ry: -a - Math.PI / 2 });
  }
}

function buildWindmill(rand) {
  const v = new Voxels();
  const LAYERS = 34, LH = 1.6, R0 = 9.5, R1 = 6.6;
  const H = LAYERS * LH;
  const rAt = (y) => R0 + (R1 - R0) * (y / H);
  v.box(0, 0, 0, R0 * 2 + 2, 0.8, R0 * 2 + 2, '#8e949b', { ry: Math.PI / 8 });
  for (let k = 0; k < LAYERS; k++) {
    const y = 0.6 + k * LH;
    ringOf(v, rand, y, rAt(y) - 0.7, LH - 0.08, 1.6, 18, [...STONE, ...STONE_DARK.slice(0, 2)], k % 2 ? 0.5 : 0);
  }
  v.box(0, H - 1, 0, R1 * 2, 1.2, R1 * 2, '#8e949b'); // a lid under the cap (hidden)
  // the door (towards +z), with a stone arch
  const rd = rAt(2) + 0.25;
  for (let i = 0; i < 3; i++) v.box(-1.1 + i * 1.1, 0.8, rd, 1.0, 6, 0.4, i % 2 ? '#7a4a24' : '#865230');
  v.box(0, 6.8, rd, 4.2, 0.9, 0.8, '#7f868d');
  for (const sx of [-1, 1]) v.box(sx * 1.9, 0.8, rd - 0.1, 0.6, 6, 0.8, '#7f868d');
  v.box(0, 0, rd + 1.1, 4.4, 0.5, 2, '#9aa0a7');
  // small windows up the tower
  for (const [a, y] of [[Math.PI / 2, 30], [Math.PI / 2, 42], [0.2, 10], [Math.PI + 0.4, 22], [-0.9, 36], [2.4, 46]]) {
    const r = rAt(y) + 0.1;
    v.box(Math.cos(a) * r, y, Math.sin(a) * r, 1.8, 2.6, 0.5, '#3a3040', { ry: -a + Math.PI / 2 });
    v.box(Math.cos(a) * (r + 0.1), y - 0.4, Math.sin(a) * (r + 0.1), 2.6, 0.4, 0.7, '#e8e8e4', { ry: -a + Math.PI / 2 });
  }
  // the wooden balcony round it
  const BY = 18, rb = rAt(BY);
  ringOf(v, rand, BY, rb + 1.4, 0.5, 3.4, 22, ['#a0632e', '#ad6c34', '#93592a']);
  ringOf(v, rand, BY - 0.6, rb + 3, 0.6, 0.5, 22, ['#7a4a24']);
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2;
    const r = rb + 2.9;
    v.box(Math.cos(a) * r, BY + 0.5, Math.sin(a) * r, 0.4, 2.6, 0.4, '#7a4a24');
    // braces under the floor
    if (i % 2 === 0) v.box(Math.cos(a) * (rb + 1), BY - 2.6, Math.sin(a) * (rb + 1), 0.4, 3, 0.4, '#6b4325', { rz: Math.cos(a) * 0.6, rx: -Math.sin(a) * 0.6 });
  }
  ringOf(v, rand, BY + 3, rb + 2.9, 0.4, 0.5, 22, ['#a0632e']);
  ringOf(v, rand, BY + 1.7, rb + 2.9, 0.3, 0.3, 22, ['#b8763c']);
  // the balcony door
  v.box(0, BY + 0.5, rb + 0.2, 2.2, 4, 0.4, '#6b4325');
  // the cap: rings of dark wooden boards rising to a point
  for (let k = 0; k < 7; k++) {
    const r = R1 + 0.9 - k * 1.05;
    ringOf(v, rand, H + k * 1.1, Math.max(0.6, r), 1.15, 1.6, 14, ['#7a4a2a', '#6a3e22', '#83502c'], k % 2 ? 0.5 : 0);
  }
  v.box(0, H + 7.6, 0, 1.2, 1.4, 1.2, '#5a3420');
  // the axle out of the cap towards +z
  const hubY = H + 1.6, hubZ = R1 + 2.2;
  v.box(0, hubY - 0.8, hubZ - 1.6, 1.6, 1.6, 3.6, '#5a3420');
  const g = new THREE.Group();
  g.add(v.mesh());
  // the sails: four lattice arms on a hub, turning
  const s = new Voxels();
  s.box(0, -1.1, 0, 2.2, 2.2, 1.2, '#4a2a18');
  const L = 26;
  for (let i = 0; i < 4; i++) {
    const ca = Math.round(Math.cos((i / 4) * Math.PI * 2)), sa = Math.round(Math.sin((i / 4) * Math.PI * 2));
    // a box by its extent along the arm and across it (arms lie along x or along y)
    const B = (along, side, z, lenAlong, lenSide, d, c) => {
      const cx = ca * along - sa * side, cy = sa * along + ca * side;
      const w = ca ? lenAlong : lenSide, h = ca ? lenSide : lenAlong;
      s.box(cx, cy - h / 2, z, w, h, d, c);
    };
    B(L / 2, 0, 0, L, 0.8, 0.8, '#7a4a24');                                   // the spar
    for (const side of [0.9, 4.2]) B(L / 2 + 2, side, 0.1, L - 4, 0.4, 0.4, '#8a5a32'); // rails
    for (let k = 0; k <= 11; k++) B(4 + k * 2, 2.55, 0.15, 0.35, 3.5, 0.35, '#c89a5a'); // bars
    B(L / 2 + 2, 2.55, -0.2, L - 4, 3.2, 0.12, '#efe4c8');                    // the cloth
  }
  const sails = s.mesh();
  sails.position.set(0, hubY, hubZ + 0.5);
  g.add(sails);
  g.userData.sails = sails;
  return g;
}

// ---------------------------------------------------------------- the well

function buildWell(rand) {
  const v = new Voxels();
  const R = 3.4;
  for (let k = 0; k < 3; k++) ringOf(v, rand, k * 1.05, R, 1.0, 1.3, 12, [...STONE, ...STONE_DARK], k % 2 ? 0.5 : 0);
  ringOf(v, rand, 3.15, R, 0.4, 1.6, 12, ['#d6dadd', '#e0e3e6']);
  v.box(0, 0, 0, R * 1.6, 2.6, R * 1.6, '#2a5a8a', { ry: Math.PI / 12 });
  v.box(0, 2.6, 0, R * 1.5, 0.1, R * 1.5, '#3a8ad0', { ry: Math.PI / 12 });
  // posts, the beam with its crank, the rope and the bucket
  for (const sx of [-1, 1]) v.box(sx * (R + 0.2), 0, 0, 0.8, 8.2, 0.8, '#7a4a24');
  v.box(0, 6.4, 0, R * 2 + 2.4, 0.7, 0.7, '#8a5428');
  v.box(R + 1.3, 5.4, 0.6, 0.3, 1.6, 0.3, '#5e361a');
  v.box(R + 1.3, 5.3, 1.2, 0.3, 0.3, 1.2, '#5e361a');
  v.box(0, 4.2, 0, 0.12, 2.2, 0.12, '#e8d8a8');
  v.box(0, 3.3, 0, 1.3, 1.1, 1.3, '#9a6232');
  v.box(0, 3.9, 0, 1.4, 0.15, 1.4, '#4a4a52');
  // the red tiled roof, ridge along x
  const run = R + 1.6, rise = 2.6, ang = Math.atan2(rise, run), slope = Math.hypot(run, rise);
  for (const sz of [-1, 1]) {
    for (let k = 0; k < 4; k++) {
      const t = (k + 0.5) / 4;
      v.box(0, 8.2 + rise - t * rise - 0.3, sz * t * run, R * 2 + 3, 0.5, slope / 4 + 0.1, k % 2 ? '#d8442e' : '#e2543a', { rx: sz * ang });
    }
  }
  v.box(0, 8.2 + rise - 0.2, 0, R * 2 + 3.4, 0.6, 0.9, '#b8321e');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- stumps and logs

// A tree snapped off: a thick stump with a jagged, splintered top, roots, and its trunk lying broken
// beside it in pieces, with stones and ferns round about.
function brokenStump(v, flat, x, z, s, rand, fallAng) {
  const cell = 0.9 * s, R = 2.8 * s;
  for (let i = -4; i <= 4; i++) {
    for (let k = -4; k <= 4; k++) {
      const px = i * cell, pz = k * cell, d = Math.hypot(px, pz);
      if (d > R) continue;
      const lean = (Math.cos(fallAng) * px + Math.sin(fallAng) * pz) / R; // taller on the side away from the fall
      const h = (4.2 + rand() * 2.6 - lean * 1.8) * s;
      const edge = d > R - cell * 1.1;
      v.box(x + px, 0, z + pz, cell, h, cell, edge ? pick(rand, BARK) : WOOD);
      if (!edge) v.box(x + px, h, z + pz, cell * 0.6, (0.4 + rand() * 1.2) * s, cell * 0.6, rand() < 0.5 ? WOOD : '#c89a5a');
    }
  }
  for (let r = 0; r < 4; r++) {
    const a = r * Math.PI / 2 + 0.4;
    v.box(x + Math.cos(a) * R, 0, z + Math.sin(a) * R, 2.6 * s, 1.1 * s, 1.1 * s, BARK[1], { ry: -a, rz: -0.25 });
  }
  // the fallen trunk, in two pieces, and a splinter
  const fx = Math.cos(fallAng), fz = Math.sin(fallAng);
  log(v, x + fx * 9 * s, z + fz * 9 * s, 9 * s, 2 * s, -fallAng, rand);
  log(v, x + fx * 19 * s + fz * 1.5, z + fz * 19 * s - fx * 1.5, 7 * s, 1.8 * s, -fallAng + 0.25, rand);
  v.box(x + fx * 4 * s, 0.5, z + fz * 4 * s, 3 * s, 0.6 * s, 0.6 * s, WOOD, { ry: -fallAng + 0.8 });
  for (let i = 0; i < 4; i++) rock(v, x + (rand() - 0.5) * 14 * s, z + (rand() - 0.5) * 14 * s, 0.8 + rand() * 0.6, rand);
  for (let i = 0; i < 5; i++) {
    const a = rand() * Math.PI * 2, r = R + 1.5 + rand() * 4;
    fern(flat, x + Math.cos(a) * r, z + Math.sin(a) * r, 1.6 + rand() * 0.6, rand);
  }
}

// A cut log lying in the grass, hollow at one end, mossy on top, with red mushrooms growing out of it
// and ferns all round.
function mushroomLog(v, flat, x, z, ry, rand) {
  const len = 16, r = 2.4;
  log(v, x, z, len, r, ry, rand, { hollow: true });
  const cx = Math.cos(ry), cz = -Math.sin(ry);
  for (let i = 0; i < 6; i++) {
    const t = (rand() - 0.5) * (len - 2);
    v.box(x + cx * t, r * 2 - 0.05, z + cz * t, 2 + rand() * 2.5, 0.35, 2 + rand(), '#5cc23a', { ry });
  }
  for (const t of [-5, -1.5, 2.5, 5.5]) {
    mushroom(flat, x + cx * t + (rand() - 0.5), r * 2 + 0.2, z + cz * t + (rand() - 0.5), 1 + rand() * 0.5, rand);
  }
  for (let i = 0; i < 7; i++) {
    const t = (rand() - 0.5) * (len + 4), side = rand() < 0.5 ? -1 : 1;
    fern(flat, x + cx * t - cz * side * (r + 2.5), z + cz * t + cx * side * (r + 2.5), 1.5 + rand() * 0.7, rand);
  }
  mushroom(flat, x + cx * (len / 2 + 2.5), 0, z + cz * (len / 2 + 2.5) + 2, 1.4, rand);
}

// ---------------------------------------------------------------- the pond

function pond(v, flat, rand) {
  const { x, z, rx, rz } = POND;
  for (let dz = -rz; dz <= rz; dz += 1.2) {
    const half = rx * Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2)) * (0.9 + rand() * 0.15);
    if (half < 0.6) continue;
    v.box(x, 0, z + dz, half * 2, 0.12, 1.25, '#4ab8f0');
    v.box(x, 0, z + dz, Math.max(0, half * 2 - 4), 0.13, 1.25, '#3aa0e0');
  }
  // stones and reeds round the edge, lily pads on it
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2 + rand() * 0.1;
    const px = x + Math.cos(a) * (rx + 0.8), pz = z + Math.sin(a) * (rz + 0.8);
    if (rand() < 0.6) v.box(px, 0, pz, 1.4 + rand(), 0.5 + rand() * 0.4, 1.2 + rand() * 0.6, pick(rand, STONE), { ry: rand() * 3 });
    else {
      for (let k = 0; k < 3; k++) {
        const h = 2.4 + rand() * 1.6;
        flat.box(px + (rand() - 0.5), 0, pz + (rand() - 0.5), 0.2, h, 0.2, '#3fae3a', { rz: (rand() - 0.5) * 0.3 });
        if (rand() < 0.6) flat.box(px, h - 0.2, pz, 0.36, 0.9, 0.36, '#7a4a24');
      }
    }
  }
  for (let i = 0; i < 6; i++) addLilyPad(flat, x + (rand() - 0.5) * rx * 1.2, 0.13, z + (rand() - 0.5) * rz * 1.2, rand);
}

// ---------------------------------------------------------------- lamp posts

// A country lamp post: a foot of grey fieldstones, a dark oak post with an iron band, a bracket
// reaching over the path and an iron lantern hanging from it under a little pitched cap, its four
// panes warm with light. side: which side of the path it stands (the bracket reaches the other way).
function countryLamp(v, glow, x, z, side) {
  const IRON = '#2a2a30', OAK = '#5a3c24';
  v.box(x, 0, z, 2.6, 0.6, 2.6, '#a8a49a');
  v.box(x + 0.2, 0.6, z - 0.1, 1.9, 0.5, 1.9, '#bcb8ae');
  v.box(x, 1.1, z, 1, 10.4, 1, OAK);
  v.box(x, 4, z, 1.15, 0.35, 1.15, IRON);
  v.box(x, 11.5, z, 1.3, 0.5, 1.3, '#4a3020');
  const lx = x - side * 2.8;
  v.box(x - side * 1.4, 10.6, z, 3.2, 0.45, 0.45, OAK);
  v.box(x - side * 0.7, 9.4, z, 0.3, 1.8, 0.3, IRON, { rz: side * 0.7 });
  v.box(lx, 9.6, z, 0.14, 1, 0.14, IRON);
  v.box(lx, 9.2, z, 1.9, 0.4, 1.9, IRON);
  v.box(lx, 9.6, z, 1.1, 0.35, 1.1, IRON);
  glow.box(lx, 7.1, z, 1.4, 2.1, 1.4, '#ffd98a');
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(lx + dx * 0.72, 7, z + dz * 0.72, 0.2, 2.2, 0.2, IRON);
  v.box(lx, 6.8, z, 1.7, 0.3, 1.7, IRON);
  v.box(lx, 6.4, z, 0.5, 0.4, 0.5, IRON);
  addLamp(lx, 8.1, z, '#ffd98a');
}

// ---------------------------------------------------------------- the stage

export function buildEuropeFarm(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const rand = rng(1919);
  const H = WORLD.halfX;
  const taken = []; // { x, z, r } already used, so nothing grows into anything else
  const take = (x, z, r) => taken.push({ x, z, r });
  const free = (x, z, r) => Math.abs(x - pathX(z)) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !PADDOCKS.some((p) => x > p.x0 - r - 3 && x < p.x1 + r + 3 && z > p.z0 - r - 3 && z < p.z1 + r + 3);
  const updaters = [];

  // the ground: studded bright green grass over the whole stage, just above the track's checker
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, H * 2, 0.27, zone.depth, '#56d636');
  const groundMesh = ground.mesh({ castShadow: false });
  scene.add(groundMesh);

  stonePath(stud, zone, rand);

  // country lamp posts down both sides of the path, facing each other
  const glow = new Voxels();
  for (let d = 20; d < zone.depth - 10; d += 38) {
    for (const side of [-1, 1]) {
      const x = side * 11, z = zone.maxZ - d;
      if (!free(x, z, 1.5)) continue;
      countryLamp(stud, glow, x, z, side);
      physics.addCircle(x, z, 1.2);
      take(x, z, 3);
    }
  }

  // the paddocks and their signs
  const signs = PADDOCKS.map((p) => {
    paddock(stud, flat, p, rand);
    const sign = paddockSign(scene, stud, p);
    physics.addCircle(sign.x, sign.z, 1);
    return sign;
  });

  // the farmhouse, the windmill and the well
  const house = buildHouse(rand);
  house.position.set(HOUSE.x, 0, HOUSE.z);
  house.rotation.y = HOUSE.ry;
  house.scale.setScalar(HOUSE.scale);
  scene.add(house);
  physics.addBox(HOUSE.x - 9.5 * HOUSE.scale, HOUSE.x + 9.5 * HOUSE.scale, HOUSE.z - 14.5 * HOUSE.scale, HOUSE.z + 14.5 * HOUSE.scale);
  take(HOUSE.x, HOUSE.z, 20 * HOUSE.scale);

  const mill = buildWindmill(rand);
  mill.position.set(WINDMILL.x, 0, WINDMILL.z);
  mill.rotation.y = WINDMILL.ry;
  mill.scale.setScalar(WINDMILL.scale);
  scene.add(mill);
  physics.addCircle(WINDMILL.x, WINDMILL.z, 9.7 * WINDMILL.scale);
  take(WINDMILL.x, WINDMILL.z, 16 * WINDMILL.scale);
  updaters.push((dt) => { mill.userData.sails.rotation.z += dt * 0.45; });

  const well = buildWell(rand);
  well.position.set(WELL.x, 0, WELL.z);
  well.rotation.y = Math.PI / 2;
  well.scale.setScalar(WELL.scale);
  scene.add(well);
  physics.addCircle(WELL.x, WELL.z, 4.2 * WELL.scale);
  take(WELL.x, WELL.z, 7 * WELL.scale);
  // flowers and a big mushroom round the well
  for (let i = 0; i < 16; i++) {
    const a = rand() * Math.PI * 2, r = (5 + rand() * 3) * WELL.scale;
    if (rand() < 0.6) addFlower(flat, WELL.x + Math.cos(a) * r, WELL.z + Math.sin(a) * r, pick(rand, ['#ff5fa8', '#ffffff', '#ffd21f', '#e8322e']));
    else addGrassTuft(flat, WELL.x + Math.cos(a) * r, WELL.z + Math.sin(a) * r, 1.6, rand);
  }
  mushroom(flat, WELL.x - 2, 0, WELL.z + 10, 2.2, rand);

  // the pond
  pond(stud, flat, rand);
  take(POND.x, POND.z, POND.rx + 3);

  // broken stumps and the mushroom logs
  for (const [x, z, s, fall] of [[64, -40, 1.4, 0.3], [-66, -262, 1.5, 2.6], [124, -100, 1.2, 3.6]]) {
    brokenStump(stud, flat, x, z, s, rand, fall);
    physics.addCircle(x, z, 3 * s);
    take(x, z, 14 * s);
  }
  for (const [x, z, ry] of [[100, -226, 0.5], [-124, -70, 1.7], [-30, -300, -0.2]]) {
    mushroomLog(stud, flat, x, z, ry, rand);
    const cx = Math.cos(ry), cz = -Math.sin(ry);
    for (const t of [-6, -2, 2, 6]) physics.addCircle(x + cx * t, z + cz * t, 2.4);
    take(x, z, 11);
  }

  // the trees, in their groups by the walls
  for (const [x, z, s] of PINES) {
    pine(flat, x, z, s, rand);
    physics.addCircle(x, z, 0.8 * s);
    take(x, z, 4.5 * s);
  }
  for (const group of BIRCHES) {
    for (const [x, z, s, h] of group) {
      birch(flat, x, z, s, rand, h);
      physics.addCircle(x, z, 0.7 * s);
      take(x, z, 3 * s);
    }
  }

  // flowers, ferns, grass, rocks and the odd mushroom scattered over the grass
  for (let n = 0, tries = 0; n < 260 && tries < 2000; tries++) {
    const x = (rand() * 2 - 1) * (H - 4), z = zone.maxZ - 4 - rand() * (zone.depth - 8);
    if (!free(x, z, 1)) continue;
    n++;
    const r = rand();
    if (r < 0.35) addSmallFlower(flat, x, z, pick(rand, ['#ffe14a', '#ff8fd0', '#ffffff', '#ffd21f']), 1.3, rand);
    else if (r < 0.62) addGrassTuft(flat, x, z, 1.5, rand);
    else if (r < 0.74) fern(flat, x, z, 1.3 + rand() * 0.6, rand);
    else if (r < 0.84) rock(stud, x, z, 0.6 + rand() * 0.6, rand);
    else if (r < 0.9) mushroom(flat, x, 0, z, 0.8 + rand() * 0.5, rand);
    else for (let k = 0; k < 5; k++) addFlower(flat, x + (rand() - 0.5) * 3, z + (rand() - 0.5) * 3, rand() < 0.5 ? '#ffe14a' : '#ff8fd0');
  }

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: (dt, t) => updaters.forEach((fn) => fn(dt, t)),
    inWater: (x, z) => ((x - POND.x) / POND.rx) ** 2 + ((z - POND.z) / POND.rz) ** 2 < 1,
    // where an egg may sit: somewhere inside a paddock, clear of its fences
    // the paddock's guard: asleep at the back of it, in an alpine outfit under the German flag
    guard: { x: -86, z: -95, facing: Math.PI / 2, country: 'germany', costume: 'alpine' },
    spots: (r) => {
      const p = PADDOCKS[Math.floor(r() * PADDOCKS.length)];
      return { x: p.x0 + 7 + r() * (p.x1 - p.x0 - 14), z: p.z0 + 7 + r() * (p.z1 - p.z0 - 14) };
    },
    // once the eggs are out: each paddock's sign shows the Strength its eggs need
    labelSigns(eggs) {
      PADDOCKS.forEach((p, i) => {
        const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
        const need = inside.length ? inside[Math.floor(inside.length / 2)] : 10;
        const s = signs[i];
        scene.remove(s.label);
        s.label = makeTextPlane([
          { text: `💪 ${need}`, size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
          { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
        ], 3.2);
        s.label.position.set(s.x + s.face * 0.34, 5, s.z);
        s.label.rotation.y = s.face * Math.PI / 2;
        scene.add(s.label);
      });
    },
  };
}
