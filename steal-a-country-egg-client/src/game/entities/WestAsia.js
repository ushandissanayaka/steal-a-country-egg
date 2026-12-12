// Stage 10, West Asia, after the reference video: pale desert sand, studded like the rest of the
// world, with a path of sandstone tiles down the middle.
//  - ropes strung over the path between wooden posts, hung with coloured paper lanterns and stars;
//  - street lamps down both sides: a black post with a curled cross-arm hanging yellow and blue
//    lanterns that glow;
//  - sandstone houses with crenellated roofs, blue doors and windows and a band of turquoise tiles; a
//    tall watchtower with a blue dome; a fort wall with two towers and a blue gate; a long house with
//    little white domes on its roof and flags strung over its door;
//  - a well under a blue domed canopy; palms and grey-green olive trees; camels; market carts under
//    striped awnings hung with rugs; dark pines;
//  - the egg paddock: pale sand behind a wooden fence, its sign, and a man in a white robe and checked
//    head cloth asleep in it.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng } from '../util/geometry.js';
import { palm } from './NorthAfrica.js';
import { buildPaddock, tilePath } from './paddockKit.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const SAND = '#fae6a8';
const STONE = ['#f0dcb0', '#e8d0a0', '#f6e4bc', '#e4c894'];
const BLUE = '#2a6ad8';
const TEAL = '#3ac8d8';

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- lamps and lanterns

// A street lamp: a stone foot, a black post, a cross-arm curling up at both ends, three lanterns of
// yellow and blue glass hanging from it.
function streetLamp(v, glow, x, z, ry, S = 1) {
  const c = Math.cos(ry) * S, s = Math.sin(ry) * S;
  v.box(x, 0, z, 2 * S, 0.8 * S, 2 * S, STONE[3]);
  v.box(x, 0.8 * S, z, 0.6 * S, 10 * S, 0.6 * S, '#1e1e24');
  v.box(x, 10.6 * S, z, 6 * S, 0.4 * S, 0.4 * S, '#1e1e24', { ry });
  for (const k of [-1, 1]) v.box(x + c * k * 3, 10.8 * S, z - s * k * 3, 0.35 * S, 1.2 * S, 0.35 * S, '#1e1e24', { ry, rz: -k * 0.5 });
  for (const k of [-1, 0, 1]) {
    const lx = x + c * k * 2.4, lz = z - s * k * 2.4;
    v.box(lx, 9.6 * S, lz, 0.1 * S, 1 * S, 0.1 * S, '#1e1e24');
    v.box(lx, 9.4 * S, lz, 1.2 * S, 0.3 * S, 1.2 * S, '#c8962a');
    glow.box(lx, 7.4 * S, lz, 1 * S, 2 * S, 1 * S, '#ffd23a');
    glow.box(lx, 7.9 * S, lz, 1.05 * S, 0.9 * S, 1.05 * S, '#6ac8ff');
    addLamp(lx, 8.4 * S, lz, '#ffd23a', { r: 12 * S });
    v.box(lx, 7.1 * S, lz, 1.2 * S, 0.3 * S, 1.2 * S, '#c8962a');
  }
}

// Two wooden posts either side of the path, a rope sagging between them hung with coloured lanterns
// and little stars.
function lanternRope(v, glow, x0, x1, z) {
  for (const x of [x0, x1]) { v.box(x, 0, z, 1, 12, 1, '#8a5a32'); v.box(x, 12, z, 1.4, 0.5, 1.4, '#6a4428'); }
  const yAt = (t) => 11.5 - 3 * 4 * t * (1 - t);
  const N = 22;
  for (let i = 0; i < N; i++) {
    const t0 = i / N, t1 = (i + 1) / N, ax = x0 + (x1 - x0) * t0, bx = x0 + (x1 - x0) * t1;
    v.box((ax + bx) / 2, (yAt(t0) + yAt(t1)) / 2 - 0.1, z, Math.hypot(bx - ax, yAt(t1) - yAt(t0)) + 0.05, 0.22, 0.22, '#4a3a2a', { rz: Math.atan2(yAt(t1) - yAt(t0), bx - ax) });
  }
  const cols = ['#ff6ab8', '#3ad8c8', '#ffd23a', '#ff8a3a', '#8a6aff'];
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7, lx = x0 + (x1 - x0) * t, ly = yAt(t);
    addLamp(lx, ly - 2.4, z, cols[i % cols.length], { r: 7, size: 0.7 });
    v.box(lx, ly - 1.2, z, 0.1, 1.2, 0.1, '#4a3a2a');
    if (i % 2) {
      glow.box(lx, ly - 3.4, z, 1, 2.2, 1, cols[i % cols.length]);
      v.box(lx, ly - 1.4, z, 1.2, 0.3, 1.2, '#c8962a');
    } else {
      glow.box(lx, ly - 2.6, z, 1.4, 1.4, 0.3, cols[i % cols.length], { rz: 0.78 });
      glow.box(lx, ly - 2.6, z, 1.4, 1.4, 0.3, cols[i % cols.length]);
    }
  }
}

// ---------------------------------------------------------------- buildings (each facing +z)

// Crenellations along the top of a w x d block at height y.
function crenel(v, y, w, d, rand) {
  for (let x = -w / 2 + 0.6; x <= w / 2 - 0.5; x += 1.6) for (const sz of [-1, 1]) v.box(x, y, sz * (d / 2 - 0.4), 0.9, 1, 0.8, pick(rand, STONE));
  for (let z = -d / 2 + 0.6; z <= d / 2 - 0.5; z += 1.6) for (const sx of [-1, 1]) v.box(sx * (w / 2 - 0.4), y, z, 0.8, 1, 0.9, pick(rand, STONE));
}

// A sandstone block with a band of turquoise tiles, blue windows and an arched blue door.
function stoneBlock(v, cx, y, cz, w, h, d, rand, { door = true, windows = 2 } = {}) {
  v.box(cx, y, cz, w, h, d, STONE[0]);
  for (let i = 0; i < Math.round(w * h / 8); i++) v.box(cx + (rand() - 0.5) * (w - 1), y + rand() * (h - 0.6), cz + d / 2 + 0.04, 1.4, 0.6, 0.1, pick(rand, STONE));
  v.box(cx, y + h - 1.6, cz, w + 0.1, 0.5, d + 0.1, TEAL);
  for (let i = 0; i < Math.floor(w / 1.2); i++) v.box(cx - w / 2 + 0.6 + i * 1.2, y + h - 1.5, cz + d / 2 + 0.08, 0.4, 0.3, 0.05, '#ffffff');
  if (door) {
    v.box(cx, y, cz + d / 2 + 0.06, 2.6, 4.4, 0.2, BLUE);
    v.box(cx, y + 4.4, cz + d / 2 + 0.06, 1.8, 0.5, 0.2, BLUE);
    v.box(cx, y, cz + d / 2 + 0.12, 3.2, 5.2, 0.1, '#ffffff');
    v.box(cx, y, cz + d / 2 + 0.14, 2.6, 4.4, 0.1, BLUE);
  }
  for (let i = 0; i < windows; i++) {
    const wx = cx + (i - (windows - 1) / 2) * (w / (windows + 0.5)) + (door && windows % 2 === 1 && i === (windows - 1) / 2 ? w / 4 : 0);
    v.box(wx, y + h * 0.55, cz + d / 2 + 0.06, 1.2, 1.8, 0.2, '#2a8ae8');
    v.box(wx, y + h * 0.55 - 0.2, cz + d / 2 + 0.12, 1.6, 0.2, 0.2, '#ffffff');
  }
}

function buildHouse(rand, tall) {
  const v = new Voxels();
  const W = 14 + rand() * 6, D = 11, H = tall ? 12 : 7.5;
  stoneBlock(v, 0, 0, 0, W, H, D, rand, { windows: tall ? 3 : 2 });
  if (tall) for (const x of [-W / 4, W / 4]) { v.box(x, 7, D / 2 + 0.06, 1.2, 1.8, 0.2, '#2a8ae8'); }
  crenel(v, H, W, D, rand);
  v.box(0, H, 0, W - 1.6, 0.2, D - 1.6, STONE[2]);
  if (rand() < 0.6) { v.box(W / 2 - 2.5, H, -1, 3, 0.15, 4, '#d8302a'); v.box(W / 2 - 2.5, H + 0.1, -1, 2, 0.15, 3, '#ffd23a'); }
  const g = new THREE.Group();
  g.add(v.mesh());
  g.userData.W = W;
  return g;
}

// A tall watchtower: a square sandstone shaft with tile bands and blue windows up it, crenellations,
// and a blue dome with a gold point on a little drum at the top.
function buildTower(rand) {
  const v = new Voxels();
  const W = 10, H = 26;
  stoneBlock(v, 0, 0, 0, W, H, W, rand, { windows: 0 });
  for (const y of [7, 13, 19]) for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
    v.box(nx * (W / 2 + 0.06), y, nz * (W / 2 + 0.06), nx ? 0.2 : 1.4, 2.2, nz ? 0.2 : 1.4, '#2a8ae8');
  }
  v.box(0, 10, 0, W + 0.1, 0.5, W + 0.1, TEAL);
  v.box(0, H, 0, W + 1.2, 0.8, W + 1.2, STONE[3]);
  crenel(v, H + 0.8, W + 1.2, W + 1.2, rand);
  v.box(0, H + 0.8, 0, 5, 2.4, 5, '#f8f4ea');
  for (let k = 0; k < 6; k++) v.box(0, H + 3.2 + k * 0.8, 0, 6 - k * 1, 0.85, 6 - k * 1, k % 2 ? '#2a6ad8' : '#3a7ae8');
  v.box(0, H + 8, 0, 0.4, 1.6, 0.4, '#ffc928');
  v.box(0, H + 9.6, 0, 0.8, 0.6, 0.8, '#ffc928');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A fort wall: a long crenellated wall with a blue gate in the middle between two square towers.
function buildFort(rand) {
  const v = new Voxels();
  const L = 40, H = 9, D = 4;
  for (const sx of [-1, 1]) {
    v.box(sx * L / 4 + sx * 2, 0, 0, L / 2 - 4, H, D, STONE[0]);
    crenel(v, H, L / 2 - 4, D, rand);
    v.box(sx * L / 4 + sx * 2, H - 1.6, 0, L / 2 - 4 + 0.1, 0.5, D + 0.1, TEAL);
    v.box(sx * (L / 2 + 2), 0, 0, 8, H + 5, 8, STONE[1]);
    crenel(v, H + 5, 8, 8, rand);
    v.box(sx * (L / 2 + 2), H + 1, 4.06, 1.4, 2.4, 0.2, '#2a8ae8');
    v.box(sx * 4, 0, 0.5, 3.2, H + 3, D + 1, STONE[2]);
    crenel(v, H + 3, 3.2, D + 1, rand);
  }
  v.box(0, 0, 0, 5, H, D, STONE[0]);
  v.box(0, 0, D / 2 + 0.06, 4.4, 7, 0.2, BLUE);
  v.box(0, 7, D / 2 + 0.06, 3, 0.8, 0.2, BLUE);
  v.box(0, 0, D / 2 + 0.12, 0.2, 7, 0.1, '#1a4aa8');
  v.box(0, 8.6, D / 2 + 0.1, 5, 0.6, 0.2, TEAL);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A long low house with three little white domes on its roof and a line of red flags over its door.
function buildDomedHall(rand) {
  const v = new Voxels();
  const W = 30, D = 10, H = 6;
  stoneBlock(v, 0, 0, 0, W, H, D, rand, { windows: 4 });
  crenel(v, H, W, D, rand);
  for (const x of [-9, 0, 9]) {
    v.box(x, H, 0, 4.4, 1, 4.4, '#f8f4ea');
    for (let k = 0; k < 4; k++) v.box(x, H + 1 + k * 0.7, 0, 4 - k * 1, 0.75, 4 - k * 1, '#ffffff');
    v.box(x, H + 3.8, 0, 0.3, 1, 0.3, '#ffc928');
  }
  for (const sx of [-1, 1]) v.box(sx * 6, 0, D / 2 + 4, 0.3, 4.6, 0.3, '#8a5a32');
  for (let i = 0; i < 8; i++) v.box(-5.2 + i * 1.5, 3.6, D / 2 + 4, 0.9, 1, 0.08, i % 2 ? '#ffffff' : '#e8302a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A well under a blue domed canopy: a round stone wall, four posts, a stepped blue dome.
function buildWell(rand) {
  const v = new Voxels();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    v.box(Math.cos(a) * 2.4, 0, Math.sin(a) * 2.4, 1.7, 2, 0.9, pick(rand, STONE), { ry: -a + Math.PI / 2 });
  }
  v.box(0, 0, 0, 3.6, 1.8, 3.6, '#2a5a8a');
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * 2.8, 0, sz * 2.8, 0.5, 6, 0.5, '#f8f4ea');
  for (let k = 0; k < 6; k++) v.box(0, 6 + k * 0.7, 0, 8 - k * 1.3, 0.75, 8 - k * 1.3, k % 2 ? '#2a6ad8' : '#3a8ae8');
  v.box(0, 10.2, 0, 0.3, 1, 0.3, '#ffc928');
  v.box(0, 4.6, 0, 5.4, 0.25, 0.25, '#8a5a32');
  v.box(0, 2.8, 0, 0.1, 1.8, 0.1, '#5a4a3a');
  v.box(0, 2.4, 0, 0.8, 0.8, 0.8, '#8a5a32');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A market cart: a wooden cart on two wheels, a red and white striped awning on posts, rugs hung on
// its sides, goods piled in it.
function buildCart(rand) {
  const v = new Voxels();
  v.box(0, 1.4, 0, 6, 1.6, 3.6, '#a8683a');
  for (const sz of [-1, 1]) {
    v.box(0, 0, sz * 2, 2.6, 2.6, 0.4, '#6a4428');
    v.box(0, 1, sz * 2.25, 0.8, 0.8, 0.2, '#c8a060');
  }
  v.box(4.5, 1.6, 0, 3.5, 0.3, 0.3, '#6a4428');
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(sx * 2.8, 3, sz * 1.6, 0.25, 3.4, 0.25, '#6a4428');
  for (let i = 0; i < 6; i++) v.box(-2.9 + i * 1.16 + 0.58, 6.4, 0, 1.16, 0.35, 4.4, i % 2 ? '#ffffff' : '#e0282a', { rx: 0.08 });
  for (const [c, x] of [['#d8282a', -1.6], [BLUE, 0], ['#ffc21a', 1.6]]) {
    v.box(x, 1.4, 1.9, 1.4, 2.6, 0.1, c);
    v.box(x, 2, 1.95, 1, 0.3, 0.05, '#ffffff');
  }
  for (let i = 0; i < 6; i++) v.box(-2 + rand() * 4, 3, -1 + rand() * 2, 0.8, 0.6, 0.8, pick(rand, ['#ff9a1a', '#e8302a', '#ffd23a', '#7ac83a', '#a85a32']));
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- plants and animals

// An olive tree: a short twisted grey trunk and a wide, flat, silvery-green crown in clumps.
function olive(v, x, z, s, rand) {
  for (let k = 0; k < 3; k++) v.box(x + (rand() - 0.5) * 0.6, k * 1.4 * s, z + (rand() - 0.5) * 0.6, (1.6 - k * 0.2) * s, 1.5 * s, (1.4 - k * 0.2) * s, pick(rand, ['#8a8478', '#7a7468']), { ry: rand(), rz: (rand() - 0.5) * 0.3 });
  for (let k = 0; k < 26; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 5 * s, w = (1.8 + rand() * 1.4) * s;
    v.box(x + Math.cos(a) * r, 4.2 * s + rand() * 1.6 * s, z + Math.sin(a) * r, w, w * 0.6, w, pick(rand, ['#a8b878', '#98a868', '#b8c888', '#8a9a60']), { ry: rand() });
  }
}

// A pine shaped like a cone of dark green layers, a star of gold on top.
function pine(v, x, z, s, rand) {
  v.box(x, 0, z, 0.9 * s, 2 * s, 0.9 * s, '#6a4a2a');
  for (let k = 0; k < 6; k++) v.box(x, (1.8 + k * 1.6) * s, z, (6 - k * 0.9) * s, 1.7 * s, (6 - k * 0.9) * s, k % 2 ? '#2f8a3a' : '#3a9a44', { ry: k * 0.4 });
  v.box(x, 11.6 * s, z, 0.8 * s, 0.8 * s, 0.8 * s, '#ffd23a');
}

// A camel (facing +z): long legs, a humped body, a long curved neck, a blanket over its back.
function camel(v, x, z, ry, s) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, lz) => [x + c * lx + sn * lz, z - sn * lx + c * lz];
  const box = (lx, y, lz, w, h, d, col, rx = 0) => { const [px, pz] = at(lx * s, lz * s); v.box(px, y * s, pz, w * s, h * s, d * s, col, { ry, rx }); };
  const C = '#d8a868', C2 = '#c89858';
  for (const [lx, lz] of [[-0.9, -2.2], [0.9, -2.2], [-0.9, 2.2], [0.9, 2.2]]) box(lx, 0, lz, 0.7, 5, 0.7, C2);
  box(0, 5, 0, 2.4, 2.2, 6, C);
  box(0, 7.2, -0.4, 1.8, 1.4, 2.4, C);
  box(0, 8.6, -0.4, 1.2, 0.6, 1.4, C2);
  box(0, 6.6, -0.4, 2.6, 0.9, 3, '#d8302a');
  box(0, 6.5, -0.4, 2.7, 0.3, 3.1, '#ffd23a');
  box(0, 6, 3.3, 1, 1.2, 1.4, C, -0.6);
  box(0, 6.8, 3.9, 0.9, 2.6, 0.9, C, 0.2);
  box(0, 9, 4.3, 1, 1, 2, C);
  for (const sx of [-0.35, 0.35]) box(sx, 9.6, 3.8, 0.2, 0.5, 0.2, C2);
  box(0, 5.6, -3.2, 0.3, 1.8, 0.3, C2, -0.3);
}

// ---------------------------------------------------------------- the stage

export function buildWestAsia(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(10110);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const P = { x0: 26, x1: 88, z0: Z(902), z1: Z(840) };
  const pad = buildPaddock(stud, scene, physics, zone, P, { floor: '#fffaf0', edge: '#f0e4c8', post: '#8a5228', rail: '#a8683a' });
  const free = (x, z, r) => Math.abs(x) > 9 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r) && !pad.contains(x, z, r);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.multiplyScalar(s);
    scene.add(obj);
    return obj;
  };

  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, SAND);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 4 + rand() * 8, rand() < 0.5 ? '#fff0c4' : '#f0d890', { ry: rand() });
  }
  tilePath(stud, zone, rand, ['#f4dca0', '#ecd090', '#fbe8b8', '#e8c888']);

  // a rectangle of ground marked taken, as a row of circles down its long (z) side
  const takeRect = (cx, cz, hx, hz) => {
    const n = Math.max(1, Math.ceil(hz / hx));
    for (let i = -n; i <= n; i++) take(cx, cz + (i / n) * Math.max(0, hz - hx * 0.5), hx * 1.15);
  };

  // lantern ropes over the path, street lamps down both sides
  for (let d = 30; d < zone.depth; d += 130) {
    lanternRope(stud, glow, -12, 12, Z(d));
    for (const x of [-12, 12]) physics.addCircle(x, Z(d), 0.7);
    take(0, Z(d), 13);
  }
  const LAMP = 1.8;
  for (let d = 60, i = 0; d < zone.depth - 10; d += 52, i++) {
    const side = i % 2 ? 1 : -1, x = side * 11.5;
    if (!free(x, Z(d), 1) && taken.some((t) => Math.abs(t.z - Z(d)) < 4)) continue;
    streetLamp(stud, glow, x, Z(d), Math.PI / 2, LAMP);
    physics.addCircle(x, Z(d), 0.8 * LAMP);
    take(x, Z(d), 4 * LAMP);
  }

  // buildings as tall as the walls or taller, set back by the walls with their doors to the path:
  // houses (W long down z, 11 deep across x), the watchtower, the fort, the domed hall, the well
  for (const [x, d, tall] of [[-122, 60, true], [-124, 150, false], [-120, 290, true], [-124, 390, false], [-122, 645, true], [-124, 760, false], [126, 560, false], [124, 940, true]]) {
    const ry = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const s = tall ? 3.8 : 4; // tall houses ~50 to the crenellations, short ones ~34
    const house = place(buildHouse(rand, tall), x, Z(d), ry, s);
    const hx = 5.5 * s, hz = (house.userData.W / 2) * s;
    physics.addBox(x - hx, x + hx, Z(d) - hz, Z(d) + hz);
    takeRect(x, Z(d), hx + 2, hz + 2);
  }
  {
    const s = 2.4; // ~87 tall to the tip of its dome
    place(buildTower(rand), 104, Z(190), -Math.PI / 2, s);
    physics.addBox(104 - 5 * s, 104 + 5 * s, Z(190) - 5 * s, Z(190) + 5 * s);
    take(104, Z(190), 6 * s + 2);
  }
  {
    const s = 3; // towers ~45 tall, the wall ~30
    place(buildFort(rand), -128, Z(520), Math.PI / 2, s);
    physics.addBox(-128 - 4 * s, -128 + 4 * s, Z(520) - 26 * s, Z(520) + 26 * s);
    takeRect(-128, Z(520), 4 * s + 2, 26 * s + 2);
  }
  {
    const s = 2.8; // ~30 tall to its domes
    place(buildDomedHall(rand), 118, Z(720), -Math.PI / 2, s);
    physics.addBox(118 - 5 * s, 118 + 5 * s, Z(720) - 15 * s, Z(720) + 15 * s);
    takeRect(112, Z(720), 5 * s + 6, 15 * s + 2);
  }
  {
    const s = 2.6; // its dome ~29 tall
    place(buildWell(rand), 46, Z(120), 0, s);
    physics.addCircle(46, Z(120), 3.4 * s);
    take(46, Z(120), 4.4 * s);
  }

  // market carts, camels
  for (const [x, d, ry] of [[-70, 230, 0.5], [70, 330, -2.4], [-60, 700, 2.8]]) {
    const s = 1.8;
    place(buildCart(rand), x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 3.1 * s);
    take(x, Z(d), 6.4 * s);
  }
  for (const [x, d, ry, s] of [[-50, 120, 1.2, 1.5], [90, 420, -2, 1.6], [-84, 600, 0.3, 1.5], [70, 800, 2.6, 1.6]]) {
    if (!free(x, Z(d), 3 * s)) continue;
    camel(stud, x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 2.4 * s);
    take(x, Z(d), 5 * s);
  }

  // palms (~35-45 tall), olives (~30 tall with wide crowns), pines (~37-49 tall)
  for (const [x, d, s] of [[30, 150, 3], [-34, 330, 2.6], [130, 300, 3.2], [36, 500, 2.8], [-30, 560, 2.6], [130, 840, 3], [-44, 900, 3.2], [60, 640, 2.6]]) {
    if (!free(x, Z(d), 3)) continue;
    palm(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.75 * s);
    take(x, Z(d), 8);
  }
  for (const [x, d, s] of [[-75, 40, 4.2], [80, 60, 4.6], [70, 250, 4], [-80, 470, 4.6], [80, 625, 4.2], [-90, 860, 4.4], [50, 960, 4]]) {
    if (!free(x, Z(d), 4)) continue;
    olive(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.8 * s);
    take(x, Z(d), 4 * s);
  }
  for (const [x, d, s] of [[-30, 800, 3.6], [40, 760, 3.2], [-130, 960, 4], [116, 880, 3.8], [-70, 980, 3.4]]) {
    if (!free(x, Z(d), 3)) continue;
    pine(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.5 * s);
    take(x, Z(d), 3 * s);
  }
  for (let n = 0, tries = 0; n < 60 && tries < 900; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1.2)) continue;
    n++;
    stud.box(x, 0, z, 0.8 + rand() * 1.4, 0.4 + rand() * 0.7, 0.8 + rand() * 1.2, pick(rand, STONE), { ry: rand() * 3 });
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
    inWater: () => false,
    spots: pad.spots,
    // the paddock's guard: a man in a white robe and checked head cloth, asleep under Saudi Arabia's flag
    guard: { x: 80, z: Z(895), facing: Math.PI / 2, country: 'saudiarabia', costume: 'arab' },
    labelSigns: pad.labelSigns,
  };
}
