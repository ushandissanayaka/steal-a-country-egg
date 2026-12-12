// Stage 2, North America: an American farm, after the reference video. The grass is one even bright
// mint green. Down the middle runs a straight path of pale stone slabs, with black iron lamp posts
// (two hanging lanterns each, ivy up the pole, a white stone foot) along both sides.
//  - on the left, near the start: a sandy paddock behind a brown wooden fence, with a "Recommended"
//    sign, where the country eggs sit in their nests; a big oak behind it;
//  - on the right: a pumpkin patch with a scarecrow in a straw hat standing in the middle;
//  - further on, left: a two-storey farmhouse (a grey stone ground floor, white half-timbered upper
//    floor, red roof, stone chimney, a porch with a little red roof, green shutters, flower boxes),
//    a chicken coop on legs with its wire run and hens, and a woodpile with a hanging lantern;
//  - right: a big red barn with white trim, a gambrel roof, a cupola, its doors swung open on bales
//    of hay; a big oak by the wall with a hay cart under it;
//  - by the walls: tall yellow autumn trees, tall green column trees, bushes; ferns, hay bales and a
//    second pumpkin patch out in the grass.
//
// Everything is built in blocks and studded like the rest of the world; ferns and grass are smooth.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';
import { addSmallFlower, addGrassTuft } from './GardenDecor.js';
import { rock, log } from './EuropeFarm.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GROUND = '#30e27e';
const BARK = ['#6e4426', '#7a4c2a', '#5f3a20'];
const OAK_LEAF = ['#4cc83a', '#5cd844', '#3fb432', '#6ae04e'];
const YELLOW_LEAF = ['#ffe24a', '#fff07a', '#f6d03a', '#ffea60'];
const COLUMN_LEAF = ['#7ad84a', '#8ee25a', '#62c63c', '#9aea66'];
const BUSH_LEAF = ['#3fbf3a', '#4cd046', '#36a838', '#58d850'];
const STONE = ['#c9ced3', '#b9bfc5', '#d6dadd', '#aeb4ba', '#a3a9af'];
const FENCE = '#c8763a';
const FENCE_DARK = '#a05a26';
const PUMPKIN = ['#ff9a1a', '#f58a12', '#ffab2e'];
const HAY = ['#f4d35a', '#ecc848', '#f8de70'];
const ROOF_RED = ['#e8402e', '#f05238'];
const WHITE = '#f6f2ea';
const TIMBER = '#6b4325';
const IRON = '#26262c';

// ---------------------------------------------------------------- trees and bushes

// A big oak: a thick trunk on spreading roots, forking into branches, under a wide, lumpy crown of
// green cubes.
function oak(v, x, z, s, rand) {
  const bark = pick(rand, BARK);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2 + rand() * 0.5;
    v.box(x + Math.cos(a) * 1.9 * s, 0, z + Math.sin(a) * 1.9 * s, 2.6 * s, 1.1 * s, 1.3 * s, shade(bark, 0.88), { ry: -a });
  }
  v.box(x, 0, z, 3.3 * s, 2.2 * s, 3.3 * s, shade(bark, 0.92));
  v.box(x, 0, z, 2.7 * s, 9 * s, 2.7 * s, bark);
  for (const sd of [-1, 1]) v.box(x + sd * 1.7 * s, 7.6 * s, z, 1.6 * s, 4.6 * s, 1.6 * s, shade(bark, 1.06), { rz: -sd * 0.6 });
  v.box(x, 7.8 * s, z + 1.4 * s, 1.5 * s, 4 * s, 1.5 * s, bark, { rx: 0.55 });
  const cy = 13 * s;
  v.box(x, cy - 3 * s, z, 12 * s, 5.5 * s, 12 * s, shade(OAK_LEAF[2], 0.9), { ry: rand() });
  for (let i = 0; i < 50; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 8.6 * s;
    const y = cy + (rand() - 0.45) * 6.5 * s * (1 - r / (11 * s));
    const w = (2.8 + rand() * 1.7) * s;
    const c = pick(rand, OAK_LEAF);
    v.box(x + Math.cos(a) * r, y - w / 2, z + Math.sin(a) * r, w, w, w, y < cy - s ? shade(c, 0.85) : c,
      { ry: rand(), rx: (rand() - 0.5) * 0.3, rz: (rand() - 0.5) * 0.3 });
  }
}

// A tall narrow tree: a short trunk under a tall column of leafy cubes (yellow ones for the autumn
// trees, green ones for the others). top: how tall, in units of s.
function columnTree(v, x, z, s, rand, leaves, top = 16) {
  const bark = pick(rand, BARK);
  v.box(x, 0, z, 1.5 * s, 5 * s, 1.5 * s, bark);
  v.box(x + 0.5 * s, 0, z, 2.4 * s, 0.9 * s, 1.2 * s, shade(bark, 0.9), { ry: rand() * 3 });
  const y0 = 3.6 * s, y1 = top * s;
  v.box(x, y0 + 0.6 * s, z, 3.4 * s, (y1 - y0) * 0.78, 3.4 * s, shade(leaves[0], 0.86));
  const n = Math.round(top * 2.6);
  for (let i = 0; i < n; i++) {
    const t = rand();
    const y = y0 + t * (y1 - y0);
    const rmax = 3.8 * s * Math.pow(Math.sin(Math.PI * (0.1 + t * 0.8)), 0.8);
    const a = rand() * Math.PI * 2, r = (0.4 + rand() * 0.6) * rmax;
    const w = (1.9 + rand() * 1.2) * s;
    v.box(x + Math.cos(a) * r, y - w / 2, z + Math.sin(a) * r, w, w, w, pick(rand, leaves),
      { ry: rand(), rx: (rand() - 0.5) * 0.5, rz: (rand() - 0.5) * 0.5 });
  }
}

// A low bush: a heap of green cubes.
function bush(v, x, z, s, rand) {
  for (let i = 0; i < 10; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 2.4 * s, w = (2 + rand() * 1.5) * s;
    v.box(x + Math.cos(a) * r, rand() * 1.2 * s, z + Math.sin(a) * r, w, w * 0.85, w, pick(rand, BUSH_LEAF), { ry: rand() });
  }
}

// A light green fern, flatter and brighter than the Europe ones.
function limeFern(flat, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.5;
    const len = (0.8 + rand() * 0.4) * s;
    const c = rand() < 0.5 ? '#8ee05a' : '#7ad04a';
    for (let k = 0; k < 5; k++) {
      const d = (0.25 + k * 0.45) * len;
      const y = (0.1 + Math.sin((k / 4) * Math.PI * 0.8) * 1.2) * len;
      flat.box(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.6 * len, 0.12 * s, (0.8 - k * 0.13) * s, k % 2 ? c : shade(c, 1.1), { ry: -a, rz: 0.6 - k * 0.35 });
    }
  }
}

// ---------------------------------------------------------------- the path and the lamps

function stonePath(v, zone, rand) {
  const W = 13;
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8;
    // each row in two slabs, split at a different place each time
    const split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-W / 2, split], [split, W / 2]]) {
      v.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, ['#eceef0', '#dde0e3', '#f4f5f6', '#d4d8dc']));
    }
    z -= depth;
  }
}

// A black iron lamp post on a white stone foot, two lanterns hanging off its arms (along x), ivy
// winding up the pole. The lanterns' glass goes in glow (lit, unshaded).
function lampPost(v, glow, x, z, rand) {
  v.box(x, 0, z, 2.8, 0.7, 2.8, '#e8e8e6');
  v.box(x, 0.7, z, 2.1, 0.9, 2.1, '#d6d6d4');
  v.box(x, 1.6, z, 1.3, 0.5, 1.3, IRON);
  v.box(x, 2.1, z, 0.6, 9.4, 0.6, IRON);
  for (const y of [3.2, 8.6]) v.box(x, y, z, 0.95, 0.4, 0.95, '#34343c');
  v.box(x, 11.5, z, 0.9, 0.6, 0.9, IRON);
  v.box(x, 12.1, z, 0.4, 1, 0.4, IRON);
  for (const sd of [-1, 1]) {
    v.box(x + sd * 1.5, 10.6, z, 3, 0.32, 0.32, IRON);
    v.box(x + sd * 0.9, 9.4, z, 0.3, 1.4, 0.3, IRON, { rz: sd * 0.75 });
    const lx = x + sd * 2.9, ly = 7.2;
    v.box(lx, 9.9, z, 0.25, 0.8, 0.25, IRON);
    v.box(lx, ly + 2.1, z, 1.7, 0.35, 1.7, IRON);
    v.box(lx, ly + 2.45, z, 1, 0.3, 1, IRON);
    glow.box(lx, ly + 0.3, z, 1.2, 1.8, 1.2, '#ffe9a0');
    addLamp(lx, ly + 1.2, z, '#ffe2a0');
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(lx + dx * 0.62, ly + 0.2, z + dz * 0.62, 0.22, 2, 0.22, IRON);
    v.box(lx, ly, z, 1.5, 0.3, 1.5, IRON);
    v.box(lx, ly - 0.35, z, 0.5, 0.35, 0.5, IRON);
  }
  for (let y = 2.2; y < 9.6; y += 0.55) {
    const a = y * 1.6 + rand() * 0.4;
    v.box(x + Math.cos(a) * 0.42, y, z + Math.sin(a) * 0.42, 0.42, 0.5, 0.42, rand() < 0.5 ? '#3fae3a' : '#55c444');
    if (rand() < 0.35) v.box(x + Math.cos(a) * 0.72, y + 0.1, z + Math.sin(a) * 0.72, 0.6, 0.12, 0.45, '#6ad050', { ry: -a });
  }
}

// ---------------------------------------------------------------- the paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
    v.box(px, 0, pz, 0.8, 3.6, 0.8, FENCE_DARK, { ry });
    v.box(px, 3.6, pz, 0.95, 0.25, 0.95, FENCE, { ry });
  }
  const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  for (const y of [1.2, 2.6]) v.box(mx, y, mz, len + 0.4, 0.65, 0.4, FENCE, { ry });
}

// A paddock of pale sand behind a fence all the way round, open in the middle of the side by the path.
function paddock(v, flat, p, rand) {
  const { x0, x1, z0, z1 } = p;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  v.box(cx, 0, cz, x1 - x0 + 1.2, 0.1, z1 - z0 + 1.2, '#e6c878');
  v.box(cx, 0, cz, x1 - x0, 0.14, z1 - z0, '#f6e0a0');
  for (let i = 0; i < 14; i++) {
    const x = x0 + 3 + rand() * (x1 - x0 - 6), z = z0 + 3 + rand() * (z1 - z0 - 6);
    v.box(x, 0, z, 2 + rand() * 4, 0.17, 2 + rand() * 4, rand() < 0.5 ? '#f0d68c' : '#fae9b4');
  }
  const gap = 7;
  fenceRun(v, x0, z0, x1, z0);
  fenceRun(v, x0, z1, x1, z1);
  fenceRun(v, x0, z0, x0, z1);
  fenceRun(v, x1, z0, x1, cz - gap);
  fenceRun(v, x1, cz + gap, x1, z1);
  for (let i = 0; i < 14; i++) {
    const t = rand(), side = Math.floor(rand() * 3);
    const x = side === 0 ? x0 - 2 : x0 + t * (x1 - x0);
    const z = side === 0 ? z0 + t * (z1 - z0) : side === 1 ? z0 - 2 : z1 + 2;
    addGrassTuft(flat, x, z, 1.4, rand);
  }
}

const signLines = (need) => [
  { text: `💪 ${need}`, size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
  { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
];

// The "Recommended" sign by the paddock's gap: an orange board on two posts, facing the path.
function paddockSign(scene, v, p) {
  const x = p.x1 + 4, z = p.z1 - 5;
  for (const dz of [-2.4, 2.4]) v.box(x, 0, z + dz, 0.8, 5.6, 0.8, FENCE_DARK);
  v.box(x, 3.2, z, 0.6, 3.8, 7, '#f0a030');
  v.box(x, 7, z, 0.8, 0.35, 7.4, '#c87a1a');
  v.box(x, 3, z, 0.8, 0.35, 7.4, '#c87a1a');
  const label = makeTextPlane(signLines('?'), 3.2);
  label.position.set(x + 0.34, 5.1, z);
  label.rotation.y = Math.PI / 2;
  scene.add(label);
  return { label, x, z };
}

// ---------------------------------------------------------------- the pumpkin patch and scarecrow

function pumpkin(v, x, y, z, s, rand) {
  const c = pick(rand, PUMPKIN), ry = rand() * 3;
  v.box(x, y, z, 2 * s, 1.6 * s, 2 * s, c, { ry });
  v.box(x, y + 0.2 * s, z, 2.6 * s, 1.15 * s, 1.5 * s, shade(c, 0.93), { ry });
  v.box(x, y + 0.2 * s, z, 1.5 * s, 1.15 * s, 2.6 * s, shade(c, 1.05), { ry });
  v.box(x, y + 1.55 * s, z, 0.35 * s, 0.6 * s, 0.35 * s, '#5a7a2a', { rz: 0.25 });
}

// A square of dark soil in furrows, full of pumpkins on their leaves. keep(x, z): false where nothing
// should grow (the scarecrow's spot).
function pumpkinPatch(v, flat, x0, x1, z0, z1, rand, keep = () => true) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  v.box(cx, 0, cz, x1 - x0 + 1.2, 0.3, z1 - z0 + 1.2, '#5a3a22');
  v.box(cx, 0, cz, x1 - x0, 0.36, z1 - z0, '#7a4a2a');
  for (let z = z0 + 1.8; z < z1 - 1; z += 3.4) v.box(cx, 0.36, z, x1 - x0 - 1, 0.16, 1.1, '#68401f');
  for (let px = x0 + 1.8; px < x1 - 1; px += 3.1) {
    for (let pz = z0 + 1.8; pz < z1 - 1; pz += 3.4) {
      if (!keep(px, pz) || rand() < 0.1) continue;
      const x = px + (rand() - 0.5) * 1.2, z = pz + (rand() - 0.5) * 1.2;
      for (let k = 0; k < 2; k++) flat.box(x + (rand() - 0.5) * 2.4, 0.4, z + (rand() - 0.5) * 2.4, 1.7, 0.14, 1.5, rand() < 0.5 ? '#7fd64a' : '#94e05a', { ry: rand() * 3 });
      pumpkin(v, x, 0.3, z, 0.65 + rand() * 0.5, rand);
    }
  }
}

// A scarecrow on its post (faces +z): blue jeans, a patched brown jacket, arms out along the crossbar
// with straw at the cuffs, a sack head with a stitched face, a straw hat with a red band.
function buildScarecrow() {
  const v = new Voxels();
  const JACKET = '#8a5630', STRAW = '#f0c850';
  v.box(0, 0, -0.7, 0.8, 13, 0.8, '#8a5a32');
  v.box(0, 10.2, -0.7, 12.4, 0.7, 0.7, '#8a5a32');
  for (const sx of [-1, 1]) {
    v.box(sx * 0.8, 3.2, 0, 1.5, 4.6, 1.5, '#3a64b0');
    v.box(sx * 0.8, 3.2, 0, 1.6, 0.4, 1.6, '#2f5494');
    for (let k = 0; k < 3; k++) v.box(sx * 0.8 + (k - 1) * 0.4, 2.4, 0.1, 0.25, 0.9, 0.25, STRAW, { rz: (k - 1) * 0.3 });
    v.box(sx * 3.4, 9.9, 0, 4.4, 1.5, 1.5, JACKET);
    for (let k = 0; k < 3; k++) v.box(sx * 6, 9.9 + k * 0.45, 0, 1.4, 0.3, 0.3, STRAW, { rz: sx * (k - 1) * 0.35 });
  }
  v.box(0, 7.6, 0, 3.6, 4, 2.2, JACKET);
  v.box(0, 7.6, 0, 3.7, 0.45, 2.3, '#c8a060');
  v.box(0.9, 8.6, 1.12, 1.2, 1.2, 0.1, '#4a7ac8');
  for (const y of [9, 10, 11]) v.box(0, y, 1.12, 0.3, 0.3, 0.1, '#3a2414');
  v.box(0, 11.6, 0, 2.6, 2.8, 2.4, '#e8c88a');
  for (const sx of [-1, 1]) v.box(sx * 0.6, 12.9, 1.22, 0.45, 0.45, 0.1, '#1e1e1e');
  v.box(0, 12.3, 1.24, 0.4, 0.4, 0.15, '#e87a2a');
  v.box(0, 11.9, 1.22, 1.5, 0.18, 0.1, '#3a2414');
  for (const dx of [-0.6, 0, 0.6]) v.box(dx, 11.78, 1.23, 0.1, 0.4, 0.1, '#3a2414');
  v.box(0, 14.3, 0, 4.8, 0.35, 4.6, '#e8c050');
  v.box(0, 14.6, 0, 2.8, 1.7, 2.6, '#e0b440');
  v.box(0, 14.65, 0, 2.9, 0.45, 2.7, '#c83a2a');
  for (let k = 0; k < 6; k++) v.box(-1.2 + k * 0.48, 13.8, -1, 0.25, 0.8, 0.25, STRAW);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- hay, carts and woodpiles

function hayBale(v, x, z, ry, rand, y = 0) {
  const c = pick(rand, HAY);
  v.box(x, y, z, 3.4, 2.1, 2.2, c, { ry });
  for (const t of [-0.9, 0.9]) v.box(x + Math.cos(ry) * t, y - 0.02, z - Math.sin(ry) * t, 0.25, 2.16, 2.26, '#c8a038', { ry });
  for (let k = 0; k < 3; k++) v.box(x + (rand() - 0.5) * 2.4, y + 2.1, z + (rand() - 0.5) * 1.4, 0.6, 0.2, 0.2, shade(c, 1.08), { ry: rand() * 3 });
}

// A wooden spoked wheel standing in the x-y plane.
function wheel(v, cx, cy, cz, r) {
  const n = 14;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    v.box(cx + Math.cos(a) * r, cy + Math.sin(a) * r - 0.3, cz, 2 * r * Math.sin(Math.PI / n) + 0.2, 0.6, 0.5, '#7a4a24', { rz: a + Math.PI / 2 });
  }
  for (let i = 0; i < 4; i++) v.box(cx, cy - 0.15, cz, 2 * r, 0.3, 0.3, '#8a5a32', { rz: i * Math.PI / 4 });
  v.box(cx, cy - 0.45, cz, 0.9, 0.9, 0.8, '#5a3420');
}

// A hay cart (front towards +x): a plank bed with rails, four spoked wheels, shafts resting on the
// ground, heaped with hay.
function buildCart(rand) {
  const v = new Voxels();
  v.box(0, 2.6, 0, 8, 0.5, 4.4, '#a8703a');
  for (const sz of [-1, 1]) {
    for (let px = -3.8; px <= 3.81; px += 1.9) v.box(px, 3.1, sz * 2.05, 0.35, 1.9, 0.35, '#8a5a32');
    for (const y of [3.8, 4.7]) v.box(0, y, sz * 2.05, 8, 0.35, 0.3, '#9a6634');
    wheel(v, -1.8, 2.3, sz * 2.75, 2.3);
    wheel(v, 2.4, 1.9, sz * 2.75, 1.9);
    v.box(6.1, 1.05, sz * 1.3, 5.4, 0.35, 0.35, '#8a5a32', { rz: -0.42 });
  }
  for (const sx of [-1, 1]) for (const y of [3.8, 4.7]) v.box(sx * 3.9, y, 0, 0.3, 0.35, 4.1, '#9a6634');
  v.box(-1.8, 1.9, 0, 0.5, 0.5, 5.6, '#5a3420');
  v.box(2.4, 1.5, 0, 0.5, 0.5, 5.6, '#5a3420');
  v.box(8.5, 0.05, 0, 0.35, 0.35, 2.9, '#8a5a32');
  for (let i = 0; i < 14; i++) {
    const w = 1.8 + rand() * 1.6;
    v.box((rand() - 0.5) * 5.6, 3 + rand() * 1.6, (rand() - 0.5) * 2.4, w, 1.4 + rand() * 0.8, w * 0.8, pick(rand, HAY), { ry: rand() * 3 });
  }
  v.box(0, 3.1, 0, 7.2, 2.6, 3.6, HAY[1]);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A woodpile (cut ends towards +x) and beside it a post with an arm and a hanging lantern.
function woodPile(v, glow, x, z, rand) {
  [[-2.2, 0, 2.2], [-1.1, 1.1], [0]].forEach((row, k) => row.forEach((dz) => log(v, x, z + dz, 6.5, 1.1, 0, rand, { y: k * 1.9 })));
  const px = x + 2, pz = z + 4.4;
  v.box(px, 0, pz, 0.6, 6.4, 0.6, '#7a4a24');
  v.box(px + 1.1, 6, pz, 2.6, 0.4, 0.4, '#7a4a24');
  v.box(px + 0.5, 5, pz, 0.3, 1.4, 0.3, '#7a4a24', { rz: 0.75 });
  v.box(px + 2, 4.9, pz, 0.12, 1.1, 0.12, '#3a3a3a');
  v.box(px + 2, 4.6, pz, 1.1, 0.3, 1.1, IRON);
  glow.box(px + 2, 3.4, pz, 0.85, 1.2, 0.85, '#ffe9a0');
  v.box(px + 2, 3.2, pz, 1, 0.25, 1, IRON);
  for (let i = 0; i < 6; i++) v.box(x + 4 + rand() * 3, 0, z + (rand() - 0.5) * 5, 0.6, 0.2, 0.3, '#d9b27a', { ry: rand() * 3 });
}

// ---------------------------------------------------------------- the chicken coop

function chicken(v, x, z, dir, rand) {
  v.box(x, 0, z, 0.15, 0.6, 0.15, '#f0a020');
  v.box(x, 0.5, z, 1.3, 1, 0.9, '#ffffff');
  v.box(x - dir * 0.7, 0.9, z, 0.5, 0.8, 0.6, '#f0f0ea');
  v.box(x + dir * 0.55, 1.3, z, 0.6, 0.7, 0.6, '#ffffff');
  v.box(x + dir * 0.55, 2, z, 0.4, 0.3, 0.2, '#e8322e');
  v.box(x + dir * 0.95, 1.55, z, 0.3, 0.2, 0.25, '#f0b020');
  v.box(x + dir * 0.75, 1.25, z, 0.15, 0.3, 0.15, '#e8322e');
  if (rand() < 0.5) v.box(x, 0.9, z + 0.5, 0.8, 0.5, 0.1, '#e8e8e0');
}

// A little wooden coop on legs (front towards +z) with a red roof, a ramp up to its door and a wire
// run off to one side.
function buildCoop() {
  const v = new Voxels();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * 3.2, 0, sz * 2.2, 0.6, 2.6, 0.6, '#8a5a32');
  v.box(0, 2.4, 0, 7.6, 0.5, 5.4, '#9a6634');
  for (let k = 0, y = 2.9; k < 5; k++, y += 0.8) v.box(0, y, 0, 7, 0.78, 4.8, k % 2 ? '#d8a464' : '#c8945a');
  v.box(-1.4, 3.3, 2.42, 1.4, 1.9, 0.12, '#2a1a10');
  v.box(1.8, 4.2, 2.42, 1.4, 1.1, 0.12, '#2a1a10');
  for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) v.box(sx * 3.5, 6.9 + k * 0.75, 0, 0.78, 0.75, 4.8 * (1 - (k + 0.5) / 3.2), '#d8a464');
  const run = 3.4, rise = 2.4, ang = Math.atan2(rise, run), slope = Math.hypot(run, rise);
  for (const sz of [-1, 1]) {
    for (let k = 0; k < 3; k++) {
      const t = (k + 0.5) / 3;
      v.box(0, 6.9 + rise - t * rise - 0.3, sz * t * run, 8.8, 0.45, slope / 3 + 0.12, k % 2 ? ROOF_RED[0] : ROOF_RED[1], { rx: sz * ang });
    }
  }
  v.box(0, 6.9 + rise - 0.2, 0, 9, 0.5, 0.7, '#c8321e');
  v.box(-1.4, 1.2, 4.1, 1.4, 0.25, 3.6, '#a8703a', { rx: 0.62 });
  // the wire run on the -x side
  const rx0 = -3.8, rx1 = -9;
  for (const [x, z] of [[rx1, -2.4], [rx1, 2.4], [(rx0 + rx1) / 2, 2.4], [(rx0 + rx1) / 2, -2.4]]) v.box(x, 0, z, 0.35, 3.2, 0.35, '#8a5a32');
  for (let y = 0.3; y < 3.2; y += 0.6) {
    v.box((rx0 + rx1) / 2, y, 2.4, rx0 - rx1, 0.08, 0.08, '#e8e8e8');
    v.box((rx0 + rx1) / 2, y, -2.4, rx0 - rx1, 0.08, 0.08, '#e8e8e8');
    v.box(rx1, y, 0, 0.08, 0.08, 4.8, '#e8e8e8');
  }
  for (let x = rx1; x <= rx0; x += 0.6) for (const z of [-2.4, 2.4]) v.box(x, 0, z, 0.08, 3.1, 0.08, '#e8e8e8');
  for (let z = -2.4; z <= 2.4; z += 0.6) v.box(rx1, 0, z, 0.08, 3.1, 0.08, '#e8e8e8');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the farmhouse

// A window on a wall facing (nx, nz) (one of them 0): glass, a white frame and cross, green shutters
// either side, a white sill. (x, z) is on the wall's face, y the window's bottom.
function windowAt(v, x, y, z, w, h, nx, nz) {
  const B = (a, b, o, wa, hb, d, c) => (nz
    ? v.box(x + a, y + b, z + nz * o, wa, hb, d, c)
    : v.box(x + nx * o, y + b, z + a, d, hb, wa, c));
  B(0, 0, 0, w, h, 0.4, '#9fd8ff');
  B(0, 0, 0.25, w + 0.5, 0.35, 0.3, '#ffffff');
  B(0, h - 0.35, 0.25, w + 0.5, 0.35, 0.3, '#ffffff');
  B(-w / 2, 0, 0.25, 0.35, h, 0.3, '#ffffff');
  B(w / 2, 0, 0.25, 0.35, h, 0.3, '#ffffff');
  B(0, 0, 0.25, 0.22, h, 0.25, '#ffffff');
  B(0, h / 2 - 0.1, 0.25, w, 0.22, 0.25, '#ffffff');
  for (const sd of [-1, 1]) {
    B(sd * (w / 2 + 0.85), 0, 0.3, 1.3, h, 0.3, '#2f9a4a');
    for (let k = 1; k < 4; k++) B(sd * (w / 2 + 0.85), (h / 4) * k, 0.48, 1.1, 0.12, 0.1, '#237a38');
  }
  B(0, -0.3, 0.45, w + 0.9, 0.3, 0.8, '#ffffff');
}

function flowerBox(v, x, y, z, w, nz, rand) {
  v.box(x, y, z + nz * 0.7, w, 0.7, 0.9, '#8a5228');
  for (let i = 0; i < 5; i++) {
    v.box(x - w / 2 + 0.5 + i * (w - 1) / 4, y + 0.7, z + nz * 0.7, 0.5, 0.45, 0.5, pick(rand, ['#ff4a6a', '#ffd23a', '#ff8fd0', '#ffffff']));
    v.box(x - w / 2 + 0.3 + i * (w - 1) / 4, y + 0.7, z + nz * 0.8, 0.45, 0.3, 0.4, '#4cc23a');
  }
}

// The farmhouse (front towards +z): stone below, white plaster and dark timbers above, a red roof
// with its ridge along x, a stone chimney up the -x gable, and a porch at the front right.
function buildHouse(rand) {
  const v = new Voxels();
  const W = 26, D = 16, H1 = 8, H2 = 7, H = H1 + H2, R = 7;
  const hw = W / 2, hd = D / 2;
  v.box(0, 0, 0, W + 1, 0.6, D + 1, '#8e949b');
  // the stone ground floor: a grey core with stones standing a little proud of it
  v.box(0, 0.6, 0, W - 0.4, H1 - 0.6, D - 0.4, '#9aa0a7');
  const stones = (half, place) => {
    for (let row = 0, y = 0.6; y < H1 - 0.2; row++, y += 1.25) {
      let a = -half - (row % 2) * 0.8;
      while (a < half) {
        const len = 1.6 + rand() * 1.6;
        const s0 = Math.max(a, -half), s1 = Math.min(a + len, half);
        if (s1 - s0 > 0.3) place((s0 + s1) / 2, y, s1 - s0 - 0.12, pick(rand, STONE));
        a += len;
      }
    }
  };
  for (const sz of [-1, 1]) stones(hw, (m, y, w, c) => v.box(m, y, sz * (hd - 0.05), w, 1.15, 0.5, c));
  for (const sx of [-1, 1]) stones(hd, (m, y, w, c) => v.box(sx * (hw - 0.05), y, m, 0.5, 1.15, w, c));
  // the plastered upper floor and its timbers
  v.box(0, H1, 0, W, H2, D, WHITE);
  const posts = [-hw + 0.2, -6.4, 0, 6.4, hw - 0.2];
  for (const sz of [-1, 1]) {
    const f = sz * (hd + 0.05);
    v.box(0, H1, f, W + 0.4, 0.8, 0.5, TIMBER);
    v.box(0, H - 0.7, f, W + 0.4, 0.7, 0.5, TIMBER);
    for (const a of posts) v.box(a, H1, f, 0.6, H2, 0.5, TIMBER);
    const ang = Math.atan2(H2 - 1.5, 6.4), len = Math.hypot(6.4, H2 - 1.5);
    for (const [cx, sg] of [[-3.2, 1], [3.2, -1]]) v.box(cx, H1 + 0.8 + (H2 - 1.5) / 2 - 0.25, sz * (hd + 0.1), len, 0.5, 0.4, TIMBER, { rz: sg * ang });
  }
  for (const sx of [-1, 1]) {
    const f = sx * (hw + 0.05);
    v.box(f, H1, 0, 0.5, 0.8, D + 0.4, TIMBER);
    v.box(f, H - 0.7, 0, 0.5, 0.7, D + 0.4, TIMBER);
    for (const a of [-hd + 0.2, hd - 0.2]) v.box(f, H1, a, 0.5, H2, 0.6, TIMBER);
  }
  // the gables at both ends, and the roof: strips of red tiles down both slopes, and a ridge
  const rows = R;
  for (const sx of [-1, 1]) {
    for (let k = 0; k < rows; k++) v.box(sx * hw, H + k, 0, 0.9, 1, 2 * (hd + 0.3) * (1 - (k + 0.5) / rows), WHITE);
    v.box(sx * (hw + 0.1), H, 0, 0.5, R - 1, 0.6, TIMBER);
  }
  const run = hd + 1.8, slope = Math.hypot(run, R), ang = Math.atan2(R, run);
  const strips = 8;
  for (const sz of [-1, 1]) {
    for (let k = 0; k < strips; k++) {
      const t = (k + 0.5) / strips;
      v.box(0, H + R - t * R - 0.45, sz * t * run, W + 2.6, 0.7, slope / strips + 0.15, ROOF_RED[k % 2], { rx: sz * ang });
    }
    v.box(0, H - 1.95, sz * (run - 0.1), W + 2.8, 0.4, 0.6, '#c8321e');
  }
  v.box(0, H + R - 0.3, 0, W + 2.8, 0.8, 1.4, '#c8321e');
  // the chimney, up the outside of the -x gable
  const cx = -hw - 1.6;
  for (let k = 0, y = 0; y < H + R + 3; k++, y += 1.2) v.box(cx, y, 0, 3.2 + (k % 2) * 0.3, 1.15, 3.2 - (k % 2) * 0.3, pick(rand, STONE));
  v.box(cx, H + R + 3.6, 0, 3.8, 0.6, 3.8, '#8e949b');
  v.box(cx, H + R + 4.2, 0, 1.8, 0.3, 1.8, '#3a3a40');
  // windows, flower boxes and the door
  windowAt(v, -8.5, 2.6, hd + 0.25, 3.4, 3.6, 0, 1);
  windowAt(v, -2, 2.6, hd + 0.25, 2.6, 3.6, 0, 1);
  windowAt(v, 8, 2.6, -hd - 0.25, 3, 3.6, 0, -1);
  windowAt(v, -6, 2.6, -hd - 0.25, 3, 3.6, 0, -1);
  for (const wx of [-9.6, 9.6]) {
    windowAt(v, wx, H1 + 2.2, hd + 0.25, 2.8, 3.2, 0, 1);
    flowerBox(v, wx, H1 + 1.2, hd + 0.25, 3.6, 1, rand);
    windowAt(v, wx, H1 + 2.2, -hd - 0.25, 2.8, 3.2, 0, -1);
  }
  for (const sx of [-1, 1]) windowAt(v, sx * (hw + 0.25), H1 + 2.2, sx * 3.5, 2.8, 3.2, sx, 0);
  windowAt(v, hw + 0.25, 2.6, -3, 3, 3.6, 1, 0);
  v.box(6, 0.6, hd + 0.15, 3.2, 6.2, 0.4, '#8a5228');
  for (const sd of [-1, 1]) v.box(6 + sd * 1.8, 0.6, hd + 0.2, 0.4, 6.6, 0.5, '#ffffff');
  v.box(6, 6.8, hd + 0.2, 4, 0.4, 0.5, '#ffffff');
  v.box(7.1, 3.4, hd + 0.45, 0.3, 0.3, 0.3, '#ffd23a');
  // the porch: a plank deck with a railing and steps, posts, a little red roof
  const pz = hd + 3.2;
  v.box(5.5, 0, pz, 11, 1, 6.4, '#b0723a');
  for (let i = 0; i < 10; i++) v.box(0.6 + i * 1.1, 1, pz, 0.08, 0.04, 6.4, '#8a5428');
  v.box(5.5, 0, hd + 7, 4, 0.5, 1.4, '#9a6230');
  for (const px of [0.4, 10.6]) for (const qz of [hd + 0.4, hd + 6]) v.box(px, 1, qz, 0.6, 5.4, 0.6, '#7a4a24');
  const rail = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
    v.box((ax + bx) / 2, 3.4, (az + bz) / 2, len, 0.35, 0.35, '#8a5428', { ry });
    const n = Math.round(len / 0.8);
    for (let i = 1; i < n; i++) v.box(ax + (bx - ax) * i / n, 1, az + (bz - az) * i / n, 0.22, 2.4, 0.22, '#9a6234');
  };
  rail(0.4, hd + 6, 3.5, hd + 6);
  rail(7.5, hd + 6, 10.6, hd + 6);
  rail(0.4, hd + 0.4, 0.4, hd + 6);
  rail(10.6, hd + 0.4, 10.6, hd + 6);
  v.box(5.5, 6.9, hd + 3.4, 12.4, 0.5, 7.6, ROOF_RED[0], { rx: 0.2 });
  v.box(5.5, 6.25, hd + 7.05, 12.4, 0.45, 0.4, '#c8321e');
  // a bench, a lantern and a few flowers by the porch
  v.box(2.5, 1, hd + 1.4, 3, 0.4, 1.2, '#8a5428');
  v.box(2.5, 1.4, hd + 0.9, 3, 1.2, 0.3, '#8a5428');
  for (let i = 0; i < 8; i++) v.box(-12 + i * 1.6, 0.6, hd + 1, 0.5, 0.6 + rand() * 0.4, 0.5, pick(rand, ['#ff4a6a', '#ffd23a', '#ffffff', '#4cc23a']));
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the barn

// The big red barn (doors towards +z, ridge along z): board walls with white corner trim, a gambrel
// roof edged in stepped white blocks, a hayloft door, the big doors swung open on the hay inside,
// and a white cupola with a weathervane on top.
function buildBarn(rand) {
  const v = new Voxels();
  const W = 24, D = 30, H = 12, hw = W / 2, hd = D / 2;
  const RED = '#d42a26', RED_D = '#b41e1c', ROOF = ['#a02632', '#b42e38'];
  const knee = 0.62 * hw, R1 = 6.2, R2 = 3.4;
  const half = (y) => (y <= H ? hw : y <= H + R1 ? hw + (knee - hw) * ((y - H) / R1) : knee * (1 - (y - H - R1) / R2));
  v.box(0, 0, 0, W + 1, 0.6, D + 1, '#8e949b');
  v.box(0, 0.6, 0, W - 1, 0.2, D - 1, '#8a5a32');
  // the walls, with the big door's opening in the front
  const DW = 11, DH = 9.4;
  for (const sx of [-1, 1]) v.box(sx * (hw - 0.4), 0.6, 0, 0.8, H - 0.6, D, RED);
  v.box(0, 0.6, -hd + 0.4, W, H - 0.6, 0.8, RED);
  for (const sx of [-1, 1]) v.box(sx * (DW / 2 + (hw - DW / 2) / 2), 0.6, hd - 0.4, hw - DW / 2, H - 0.6, 0.8, RED);
  v.box(0, DH + 0.6, hd - 0.4, DW, H - DH - 0.6, 0.8, RED);
  // inside: dark boards, the loft floor, bales of hay and a ladder
  v.box(0, 0.8, -hd + 0.85, W - 2, H - 1, 0.1, '#4a2e1a');
  for (const sx of [-1, 1]) v.box(sx * (hw - 0.85), 0.8, 0, 0.1, H - 1, D - 2, '#4a2e1a');
  v.box(0, H - 0.4, 0, W - 1.6, 0.4, D - 1.6, '#5a3a22');
  hayBale(v, -1.5, 3, 0.1, rand, 0.8);
  hayBale(v, 2.2, 1, -0.2, rand, 0.8);
  hayBale(v, 0.4, 2, 0.05, rand, 2.9);
  hayBale(v, -6, -6, 1.5, rand, 0.8);
  for (const sx of [-1, 1]) v.box(-8 + sx * 0.8, 0.8, -hd + 1.4, 0.25, H - 1.2, 0.25, '#7a4a24');
  for (let y = 1.6; y < H - 0.6; y += 1.1) v.box(-8, y, -hd + 1.4, 1.6, 0.2, 0.2, '#7a4a24');
  // boards on the outside, and the white trim
  for (const sx of [-1, 1]) for (let z = -hd + 1; z < hd; z += 2) v.box(sx * (hw + 0.02), 0.6, z, 0.1, H - 1.2, 0.2, RED_D);
  for (let x = -hw + 1; x < hw; x += 2) {
    v.box(x, 0.6, -hd - 0.02, 0.2, H - 1.2, 0.1, RED_D);
    if (Math.abs(x) > DW / 2 + 0.6) v.box(x, 0.6, hd + 0.02, 0.2, H - 1.2, 0.1, RED_D);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * (hw + 0.05), 0.6, sz * (hd + 0.05), 1, H - 0.6, 1, WHITE);
  for (const sz of [-1, 1]) v.box(0, H - 0.6, sz * (hd + 0.12), W + 0.8, 0.6, 0.35, WHITE);
  for (const sx of [-1, 1]) v.box(sx * (hw + 0.12), H - 0.6, 0, 0.35, 0.6, D + 0.8, WHITE);
  for (const sx of [-1, 1]) v.box(sx * (DW / 2 + 0.3), 0.6, hd + 0.05, 0.6, DH, 0.9, WHITE);
  v.box(0, DH + 0.6, hd + 0.05, DW + 1.2, 0.6, 0.9, WHITE);
  // the gables, front and back
  for (let y = H; y < H + R1 + R2; y += 1) {
    const h2 = half(y + 0.5);
    if (h2 < 0.4) break;
    for (const sz of [-1, 1]) v.box(0, y, sz * (hd - 0.4), 2 * h2, 1.02, 0.8, RED);
  }
  // the gambrel roof: a steep lower slope and a shallow upper one each side, in strips
  const P = [[hw + 1.1, H - 0.8], [knee + 0.4, H + R1 + 0.3], [0, H + R1 + R2 + 0.3]];
  for (const sx of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      const [ax, ay] = P[i], [bx, by] = P[i + 1];
      const n = i ? 3 : 5;
      for (let k = 0; k < n; k++) {
        const t0 = k / n, t1 = (k + 1) / n;
        const x0 = sx * (ax + (bx - ax) * t0), y0 = ay + (by - ay) * t0;
        const x1 = sx * (ax + (bx - ax) * t1), y1 = ay + (by - ay) * t1;
        const L = Math.hypot(x1 - x0, y1 - y0) + 0.15;
        v.box((x0 + x1) / 2, (y0 + y1) / 2 - 0.4, 0, L, 0.8, D + 2.4, ROOF[k % 2], { rz: Math.atan2(y1 - y0, x1 - x0) });
      }
      // the stepped white edge at both ends
      const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 0.95);
      for (let k = 0; k <= steps; k++) {
        const t = k / steps;
        for (const sz of [-1, 1]) v.box(sx * (ax + (bx - ax) * t), ay + (by - ay) * t - 0.1, sz * (hd + 1.15), 1.05, 1.05, 0.7, WHITE);
      }
    }
  }
  // the hayloft door with its shutters folded back, hay showing, and a beam over it
  v.box(0, H + 0.6, hd + 0.02, 4.6, 4.4, 0.2, '#3a2414');
  v.box(0, H + 0.6, hd - 0.3, 4.2, 1.8, 1.4, HAY[0]);
  for (const sd of [-1, 1]) {
    v.box(sd * 2.5, H + 0.6, hd + 0.1, 0.5, 4.4, 0.4, WHITE);
    v.box(sd * 4.1, H + 0.6, hd + 0.12, 2.4, 4.4, 0.3, RED);
    for (const sg of [-1, 1]) v.box(sd * 4.1, H + 2.8 - 0.15, hd + 0.3, 4.4, 0.3, 0.1, WHITE, { rz: sg * Math.atan2(4.4, 2.4) });
  }
  v.box(0, H + 0.4, hd + 0.1, 5.2, 0.5, 0.4, WHITE);
  v.box(0, H + 5, hd + 0.1, 5.2, 0.5, 0.4, WHITE);
  v.box(0, H + 5.6, hd + 0.6, 0.6, 0.6, 2.4, TIMBER);
  // the big doors, swung open outwards: red, framed in white, with a white X
  const leaf = (hx, ry) => {
    const ux = Math.cos(ry), uz = -Math.sin(ry), w = DW / 2;
    const C = (u, y, bw, bh, d, c, rz = 0) => v.box(hx + ux * u, y, hd + 0.4 + uz * u, bw, bh, d, c, { ry, rz });
    C(w / 2, 0.6, w, DH - 0.2, 0.35, RED);
    C(w / 2, 0.6, w, 0.5, 0.55, WHITE);
    C(w / 2, DH - 0.1, w, 0.5, 0.55, WHITE);
    C(0.25, 0.6, 0.5, DH - 0.2, 0.55, WHITE);
    C(w - 0.25, 0.6, 0.5, DH - 0.2, 0.55, WHITE);
    for (const sg of [-1, 1]) C(w / 2, 0.6 + (DH - 0.2) / 2 - 0.2, Math.hypot(w, DH) - 1, 0.4, 0.55, WHITE, sg * Math.atan2(DH - 0.2, w));
  };
  leaf(-DW / 2, -2.2);
  leaf(DW / 2, -0.95);
  // windows down the sides
  for (const sx of [-1, 1]) for (const z of [-9, -3, 3, 9]) {
    v.box(sx * (hw + 0.1), 5.6, z, 0.2, 2.6, 2.6, WHITE);
    v.box(sx * (hw + 0.2), 6, z, 0.1, 1.8, 1.8, '#3a2a2a');
    v.box(sx * (hw + 0.25), 5.6, z, 0.1, 2.6, 0.25, WHITE, { rx: 0.75 });
  }
  // the cupola and weathervane
  const cy = H + R1 + R2;
  v.box(0, cy - 0.6, 0, 3.4, 3.4, 3.4, WHITE);
  for (let k = 0; k < 3; k++) {
    v.box(0, cy + 0.3 + k * 0.75, 0, 3.5, 0.2, 2.2, '#9a9a9a');
    v.box(0, cy + 0.3 + k * 0.75, 0, 2.2, 0.2, 3.5, '#9a9a9a');
  }
  v.box(0, cy + 2.8, 0, 4.4, 0.5, 4.4, ROOF[0]);
  v.box(0, cy + 3.3, 0, 3.2, 0.6, 3.2, ROOF[1]);
  v.box(0, cy + 3.9, 0, 1.8, 0.6, 1.8, ROOF[0]);
  v.box(0, cy + 4.5, 0, 0.6, 0.5, 0.6, WHITE);
  v.box(0, cy + 5, 0, 0.15, 2.2, 0.15, '#2a2a2a');
  v.box(0, cy + 6.4, 0, 0.15, 0.15, 2.4, '#2a2a2a');
  v.box(0, cy + 6.2, 1.1, 0.15, 0.6, 0.5, '#2a2a2a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the stage

export function buildAmericaFarm(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(2302);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d; // d: how far into the stage
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: -80, x1: -24, z0: Z(86), z1: Z(28) };
  const free = (x, z, r) => Math.abs(x) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 6 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry, scale = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(scale);
    scene.add(obj);
    return obj;
  };

  // the ground: studded mint-green grass over the whole stage
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GROUND);
  scene.add(ground.mesh({ castShadow: false }));

  stonePath(stud, zone, rand);

  // lamp posts down both sides of the path, staggered
  for (let d = 18, i = 0; d < zone.depth - 10; d += 34, i++) {
    const x = (i % 2 ? 1 : -1) * 11.5, z = Z(d);
    lampPost(stud, glow, x, z, rand);
    physics.addCircle(x, z, 1.4);
    take(x, z, 3);
  }

  // the paddock and its sign
  paddock(stud, flat, PADDOCK, rand);
  const sign = paddockSign(scene, stud, PADDOCK);
  physics.addCircle(sign.x, sign.z, 1);

  // the pumpkin patch with its scarecrow, across the path from the paddock
  const SC = { x: 46, z: Z(48) };
  pumpkinPatch(stud, flat, 26, 66, Z(68), Z(28), rand, (x, z) => Math.hypot(x - SC.x, z - SC.z) > 4);
  place(buildScarecrow(), SC.x, SC.z, -Math.PI / 2, 1.9); // ~29 tall
  physics.addCircle(SC.x, SC.z, 1.6);
  take(46, Z(48), 24);
  // a second, smaller patch further on, on the left
  pumpkinPatch(stud, flat, -72, -42, Z(292), Z(266), rand);
  take(-57, Z(279), 20);

  // the farmhouse (looking east at the path), its coop, and the woodpile
  // (~64 tall: a stone ground floor and a plastered upper floor, well over the walls with its chimney)
  const HOUSE = { x: -120, z: Z(176), s: 2.4 };
  place(buildHouse(rand), HOUSE.x, HOUSE.z, Math.PI / 2, HOUSE.s);
  physics.addBox(HOUSE.x - 9 * HOUSE.s, HOUSE.x + 9 * HOUSE.s, HOUSE.z - 13.5 * HOUSE.s, HOUSE.z + 16.2 * HOUSE.s); // the chimney is at +z
  physics.addBox(HOUSE.x + 9 * HOUSE.s, HOUSE.x + 15 * HOUSE.s, HOUSE.z - 11 * HOUSE.s, HOUSE.z + 0.5 * HOUSE.s, 1.2 * HOUSE.s);
  take(HOUSE.x + 4, HOUSE.z, 18 * HOUSE.s);

  const COOP = { x: -62, z: Z(224), s: 1.8 };
  place(buildCoop(), COOP.x, COOP.z, Math.PI / 2, COOP.s);
  physics.addBox(COOP.x - 2.8 * COOP.s, COOP.x + 2.8 * COOP.s, COOP.z - 3.8 * COOP.s, COOP.z + 9.3 * COOP.s);
  take(COOP.x, COOP.z + 3 * COOP.s, 9 * COOP.s);
  for (const [dx, dz, dir] of [[2.2, 9.7, 1], [-1.5, 12.7, -1], [9, -3, 1], [12, 4.5, -1]]) chicken(stud, COOP.x + dx, COOP.z + dz, dir, rand);

  woodPile(stud, glow, -112, Z(70), rand);
  physics.addBox(-115.5, -108.5, Z(70) - 3.4, Z(70) + 3.4);
  take(-110, Z(70), 8);

  // the barn (looking west at the path)
  // (~62 tall to the weathervane; its open doors swing out towards the path)
  const BARN = { x: 114, z: Z(188), s: 2.1 };
  place(buildBarn(rand), BARN.x, BARN.z, -Math.PI / 2, BARN.s);
  physics.addBox(BARN.x - 15.5 * BARN.s, BARN.x + 15.5 * BARN.s, BARN.z - 12.5 * BARN.s, BARN.z + 12.5 * BARN.s);
  take(BARN.x - 6, BARN.z, 19 * BARN.s);

  // big oaks (an oak is about 18 * size tall, its crown about 11 * size round), one with the hay cart
  // under it
  for (const [x, z, s] of [[-118, Z(112), 2.3], [118, Z(102), 2.4], [-116, Z(318), 2.3], [112, Z(326), 2.5]]) {
    oak(stud, x, z, s, rand);
    physics.addCircle(x, z, 1.5 * s);
    take(x, z, 8 * s);
  }
  place(buildCart(rand), 96, Z(114), 2.5, 1.6);
  physics.addCircle(96, Z(114), 6.5);
  take(96, Z(114), 10);

  // tall yellow autumn trees and tall green ones (top * size tall), by the walls
  for (const [x, z, s, top] of [[-130, Z(40), 2.8, 18], [-130, Z(268), 3, 19], [130, Z(146), 2.6, 17], [130, Z(268), 3.2, 19], [-62, Z(340), 2.2, 16], [-68, Z(118), 2, 16]]) {
    columnTree(stud, x, z, s, rand, YELLOW_LEAF, top);
    physics.addCircle(x, z, 0.9 * s);
    take(x, z, 4 * s);
  }
  for (const [x, z, s, top] of [[-124, Z(64), 2.4, 19], [132, Z(232), 2.8, 19], [-130, Z(234), 2.8, 19], [130, Z(40), 2.6, 17]]) {
    columnTree(stud, x, z, s, rand, COLUMN_LEAF, top);
    physics.addCircle(x, z, 0.9 * s);
    take(x, z, 4 * s);
  }

  // hay bales here and there
  for (const [x, z, ry, y] of [[64, Z(126), 0.3, 0], [67.5, Z(128), 0.25, 0], [65.5, Z(127), 0.3, 2.1], [-40, Z(236), 1.2, 0], [78, Z(296), 2.1, 0], [36, Z(342), 0.7, 0], [-30, Z(178), 0.4, 0]]) {
    hayBale(stud, x, z, ry, rand, y);
    if (!y) physics.addCircle(x, z, 1.6);
    take(x, z, 4);
  }

  // bushes, mostly by the walls
  for (let n = 0, tries = 0; n < 18 && tries < 400; tries++) {
    const side = rand() < 0.5 ? -1 : 1;
    const x = side * (rand() < 0.7 ? 120 + rand() * 18 : 30 + rand() * 80), z = Z(10 + rand() * (zone.depth - 20));
    if (!free(x, z, 6)) continue;
    n++;
    bush(stud, x, z, 1.4 + rand() * 0.8, rand);
    take(x, z, 7);
  }

  // ferns, grass, a few flowers and stones over the grass
  for (let n = 0, tries = 0; n < 220 && tries < 2000; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1)) continue;
    n++;
    const r = rand();
    if (r < 0.32) limeFern(flat, x, z, 1.2 + rand() * 0.5, rand);
    else if (r < 0.75) addGrassTuft(flat, x, z, 1.5, rand);
    else if (r < 0.9) addSmallFlower(flat, x, z, pick(rand, ['#ff4a6a', '#ffffff', '#ffe14a']), 1.3, rand);
    else rock(stud, x, z, 0.5 + rand() * 0.5, rand);
  }

  const glowMesh = glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) });
  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glowMesh,
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: () => {},
    inWater: () => false,
    // the paddock's guard: a cowboy asleep at the back of it, under the US flag
    guard: { x: -71, z: Z(79), facing: Math.PI / 2, country: 'usa', costume: 'cowboy' },
    // where an egg may sit: somewhere inside the paddock, clear of its fence
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    // once the eggs are out: the sign shows the Strength its eggs need
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      const need = inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength;
      scene.remove(sign.label);
      sign.label = makeTextPlane(signLines(need), 3.2);
      sign.label.position.set(sign.x + 0.34, 5.1, sign.z);
      sign.label.rotation.y = Math.PI / 2;
      scene.add(sign.label);
    },
  };
}
