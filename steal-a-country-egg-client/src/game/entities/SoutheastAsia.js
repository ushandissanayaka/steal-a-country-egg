// Stage 5, Southeast Asia, after the reference video: the whole floor is shallow turquoise water,
// studded like the rest of the world, with a cream wooden boardwalk running down the middle.
//  - wooden houses on stilts along the walls: plank walls, a railed porch, steep golden roofs with
//    curled finials on the gables, and stone steps down into the water;
//  - long-tail boats bobbing on the water, some under a canopy, with a long engine pole at the back;
//  - banyan trees standing in the water: thick grey-purple trunks on spreading roots, roots hanging
//    down from wide flat crowns, coloured cloth tied round the trunk;
//  - plants growing out of the water: broad-leaved clumps, bamboo shoots, lily pads with lotus;
//  - a red rack of golden temple bells; an elephant in a red and gold saddle cloth;
//  - the egg paddock: a raised floor of white sand behind a yellow fence, its sign, and a Thai boxer
//    asleep in it;
//  - at the far end: a white and gold Buddhist stupa on stepped terraces, steps up the front between
//    golden serpent rails, white guardian lions, little gold stupas on the corners and lamps;
//  - a strip of yellow sand along the right-hand wall.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const WATER = '#3ee6ec';
const WATER_LIGHT = '#74f0f2';
const WATER_DEEP = '#2ad2e0';
const SAND = '#f8d878';
const PLANK = ['#f4e2c0', '#ecd6ae', '#f8ead0', '#e6cc9e'];
const WOOD = '#c8803e';
const WOOD_DARK = '#8a5228';
const WALL = ['#e09a5a', '#d88e4e'];
const THATCH = ['#ecbc62', '#e2ae50', '#f2c872'];
const RAIL = '#f6dc8e';
const LEAF = ['#3ec83a', '#2fb036', '#58d84a', '#46c040'];
const BARK = ['#8a7a8e', '#7a6a80', '#968698'];
const WHITE = '#f8f6f0';
const GOLD = '#ffc928';
const GOLD_DARK = '#f0a818';
const RED = '#d8202a';

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- plants

// A banyan: a thick trunk of several leaning blocks on roots spreading out over the water, big
// branches reaching out under a wide flat crown, thin roots hanging straight down from the crown,
// and bands of coloured cloth tied round the trunk.
export function banyan(v, x, z, s, rand) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand() * 0.5, len = (4 + rand() * 3) * s;
    v.box(x + Math.cos(a) * len / 2, 0, z + Math.sin(a) * len / 2, len, 1.6 * s, 1.3 * s, pick(rand, BARK), { ry: -a, rz: 0.18 });
  }
  for (let k = 0; k < 3; k++) {
    const ox = (rand() - 0.5) * 1.6 * s, oz = (rand() - 0.5) * 1.6 * s;
    v.box(x + ox, 0, z + oz, (2.4 + rand()) * s, 10 * s, (2.4 + rand()) * s, pick(rand, BARK), { rz: ox * 0.04, rx: oz * 0.04 });
  }
  for (const [c, y] of [['#d8202a', 2.6], ['#ffc928', 3.2], ['#2a6ad8', 3.8]]) v.box(x, y * s, z, 4.4 * s, 0.5 * s, 4.4 * s, c);
  const top = 10 * s;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.6, len = (7 + rand() * 4) * s;
    v.box(x + Math.cos(a) * len / 2, top - 2 * s, z + Math.sin(a) * len / 2, len, 1.3 * s, 1.3 * s, pick(rand, BARK), { ry: -a, rz: 0.2 });
  }
  const R = 13 * s;
  for (let k = 0; k < 60; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * R, w = (2.6 + rand() * 2) * s;
    const y = top + (1 - r / R) * 3 * s + rand() * 2 * s;
    v.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, w, w * 0.8, w, pick(rand, LEAF), { ry: rand() });
  }
  for (let k = 0; k < 14; k++) {
    const a = rand() * Math.PI * 2, r = (3 + rand() * 8) * s;
    v.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.35 * s, top + 0.5 * s, 0.35 * s, shade(BARK[2], 1.05));
  }
}

// A round tree (the smaller ones dotted about): a trunk and a lumpy crown.
function roundTree(v, x, z, s, rand) {
  v.box(x, 0, z, 1.4 * s, 6 * s, 1.4 * s, pick(rand, BARK));
  for (let k = 0; k < 22; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 4.5 * s, w = (2.2 + rand() * 1.4) * s;
    v.box(x + Math.cos(a) * r, 5.5 * s + rand() * 3 * s, z + Math.sin(a) * r, w, w, w, pick(rand, LEAF), { ry: rand() });
  }
}

// A clump of broad leaves growing out of the water, each leaf a long blade angled up and out.
function leafClump(v, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.4, len = (3 + rand() * 2) * s;
    v.box(x + Math.cos(a) * len * 0.4, 0.2, z + Math.sin(a) * len * 0.4, len, 0.25 * s, 1.1 * s, pick(rand, ['#5ad84a', '#3ec03a', '#7ae25a']), { ry: -a, rz: 0.55 + rand() * 0.3 });
  }
  v.box(x, 0, z, 0.8 * s, 1.2 * s, 0.8 * s, '#3a9a30');
}

// A few bamboo shoots standing in the water, ringed at each joint.
function shoots(v, x, z, s, rand) {
  for (let i = 0; i < 3 + Math.floor(rand() * 3); i++) {
    const px = x + (rand() - 0.5) * 3 * s, pz = z + (rand() - 0.5) * 3 * s, h = (2 + rand() * 3) * s;
    v.box(px, 0, pz, 0.45 * s, h, 0.45 * s, pick(rand, ['#7ad83a', '#5ac83a']));
    for (let y = 0.9 * s; y < h; y += 1.1 * s) v.box(px, y, pz, 0.6 * s, 0.15, 0.6 * s, '#3a9a2a');
  }
}

// Lily pads floating flat, one or two with a pink lotus.
function lilies(flat, v, x, z, rand) {
  for (let i = 0; i < 4; i++) {
    const px = x + (rand() - 0.5) * 6, pz = z + (rand() - 0.5) * 6;
    flat.box(px, 0.08, pz, 2 + rand(), 0.1, 2 + rand(), pick(rand, ['#3ab83a', '#4cc846']), { ry: rand() * 3 });
    if (rand() < 0.4) {
      v.box(px, 0.15, pz, 0.9, 0.6, 0.9, '#ff8ac8', { ry: 0.78 });
      v.box(px, 0.45, pz, 0.5, 0.5, 0.5, '#ffd0ea');
    }
  }
}

// ---------------------------------------------------------------- buildings (each facing +z)

// A wooden house on stilts: posts standing in the water under a plank floor, plank walls with a
// door and windows, a railed porch across the front, a steep golden roof whose ridge runs front to
// back, curled finials on the gable ends, and stone steps down from the porch into the water.
function buildStiltHouse(rand) {
  const v = new Voxels();
  const W = 12, D = 10, FY = 5, H = 6.5;
  for (const px of [-W / 2, 0, W / 2]) for (const pz of [-D / 2, 0, D / 2, D / 2 + 3.5]) v.box(px, 0, pz, 0.9, FY, 0.9, WOOD_DARK);
  v.box(0, FY, 1.5, W + 2, 0.6, D + 5.5, WOOD);
  for (let i = 0; i < 9; i++) v.box(0, FY + 0.6, -D / 2 + 1 + i * 1.6, W + 2, 0.05, 0.12, WOOD_DARK);
  // walls: planks laid across, door and windows
  const y0 = FY + 0.6;
  for (let k = 0; k * 0.8 < H; k++) {
    const c = WALL[k % 2];
    v.box(0, y0 + k * 0.8, -D / 2, W, 0.8, 0.5, c);
    for (const sx of [-1, 1]) v.box(sx * (W / 2 - 0.25), y0 + k * 0.8, 0, 0.5, 0.8, D, c);
    for (const sx of [-1, 1]) v.box(sx * 3.75, y0 + k * 0.8, D / 2, 4.5, 0.8, 0.5, c);
  }
  v.box(0, y0 + 4.5, D / 2, 3, H - 4.5, 0.5, WALL[0]);
  v.box(0, y0, D / 2 - 0.1, 2.6, 4.5, 0.3, '#6a3a18');
  for (const sx of [-1, 1]) {
    v.box(sx * 3.75, y0 + 2.2, D / 2 + 0.2, 2.2, 2.2, 0.2, '#fff0c8');
    v.box(sx * 3.75, y0 + 2.4, D / 2 + 0.25, 1.8, 1.8, 0.2, '#4a2a10');
    v.box(sx * 3.75, y0 + 2.4, D / 2 + 0.3, 0.2, 1.8, 0.1, '#fff0c8');
    v.box(sx * (W / 2 + 0.05), y0 + 2.2, 0, 0.2, 2, 2, '#4a2a10');
  }
  // the porch's railing
  const pz = D / 2 + 4;
  for (let i = 0; i <= 14; i++) {
    const px = -W / 2 - 0.6 + i * (W + 1.2) / 14;
    if (Math.abs(px) < 1.8) continue;
    v.box(px, FY + 0.6, pz, 0.3, 2.2, 0.3, RAIL);
  }
  for (const sx of [-1, 1]) {
    v.box(sx * (W / 4 + 1.3), FY + 2.6, pz, W / 2 - 1.6, 0.35, 0.45, RAIL);
    for (let i = 0; i <= 5; i++) v.box(sx * (W / 2 + 0.6), FY + 0.6, D / 2 + i * 0.75 - 0.2, 0.3, 2.2, 0.3, RAIL);
    v.box(sx * (W / 2 + 0.6), FY + 2.6, D / 2 + 1.8, 0.45, 0.35, 4, RAIL);
  }
  // steps down from the porch to the water
  for (let k = 0; k < 7; k++) v.box(0, 0, pz + 1 + k * 1.1, 3.2, FY + 0.3 - k * 0.8, 1.2, k % 2 ? '#c8ccd0' : '#b4b8be');
  // the roof: rows of thatch drawing in to the ridge, overhanging front and back
  const ry = y0 + H, L = 9;
  for (let k = 0; k < L; k++) {
    const w = (W + 3) * (1 - k / L);
    v.box(0, ry + k * 0.95, 0.5, w, 1, D + 4.5, THATCH[k % 3]);
  }
  // the gables filled in under the roof, and their finials
  for (const sz of [-1, 1]) {
    for (let k = 0; k < L - 1; k++) v.box(0, ry + k * 0.95, 0.5 + sz * (D / 2 + 1.2), (W - 1) * (1 - k / L), 0.95, 0.3, WALL[1]);
    v.box(0, ry + L * 0.95, 0.5 + sz * (D / 2 + 2), 0.6, 1.8, 0.6, GOLD_DARK, { rx: sz * 0.5 });
    v.box(0, ry + L * 0.95 + 1.4, 0.5 + sz * (D / 2 + 2.9), 0.5, 0.5, 1.2, GOLD_DARK);
    for (const sx of [-1, 1]) v.box(sx * (W / 2 + 1.5), ry - 0.2, 0.5 + sz * (D / 2 + 2), 0.6, 1.6, 0.6, GOLD_DARK, { rz: -sx * 0.5 });
  }
  v.box(0, ry + L * 0.95, 0.5, 0.8, 0.5, D + 4.6, '#c88a30');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A long-tail boat (along x, bow at +x): a wooden hull drawing to a point at each end, the bow
// curving up with coloured ribbons tied to it, plank seats, a long engine pole off the back, and
// (canopy) a roof on posts over the middle.
function buildBoat(rand, canopy) {
  const v = new Voxels();
  const L = 16;
  for (let i = 0; i < 16; i++) {
    const t = (i + 0.5) / 16, x = -L / 2 + t * L, taper = 1 - Math.abs(t - 0.5) * 1.6;
    const w = 0.6 + taper * 2.4, lift = Math.max(0, t - 0.85) * 10;
    v.box(x, 0.2 + lift * 0.6, 0, L / 16 + 0.05, 0.9, w * 0.6, WOOD_DARK);
    v.box(x, 0.9 + lift * 0.6, 0, L / 16 + 0.05, 0.6, w, '#a8682e');
    v.box(x, 1.5 + lift * 0.6, 0, L / 16 + 0.05, 0.25, w + 0.1, '#e0a868');
  }
  for (let i = 0; i < 3; i++) v.box(-3 + i * 3, 1.3, 0, 0.6, 0.3, 2.6, '#c89060');
  for (const [c, dy] of [[RED, 0], [GOLD, 0.35], ['#2a8ad8', 0.7], ['#ff6ab8', 1.05]]) v.box(L / 2 - 0.4, 3 + dy, 0, 0.3, 0.3, 0.9, c);
  v.box(-L / 2 - 2, 1.4, 0, 6, 0.3, 0.3, '#5a5a62', { rz: 0.12 });
  v.box(-L / 2 + 0.4, 1.6, 0, 1.4, 1.2, 1.2, '#6a6a72');
  if (canopy) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * 3, 1.5, sz * 1.1, 0.25, 2.8, 0.25, '#e0c8a0');
    v.box(0, 4.3, 0, 7.4, 0.35, 3.2, '#d8a050');
    v.box(0, 4.65, 0, 6.6, 0.3, 2.4, '#c88a40');
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A rack of temple bells (along x): two red posts on white feet, a red beam with a little gold-edged
// roof over it, and a row of golden bells hanging from it.
function buildBellRack() {
  const v = new Voxels();
  const W = 16, H = 9;
  for (const sx of [-1, 1]) {
    v.box(sx * W / 2, 0, 0, 1.6, 1, 1.6, WHITE);
    v.box(sx * W / 2, 1, 0, 1, H - 1, 1, RED);
  }
  v.box(0, H, 0, W + 3, 0.9, 1.2, RED);
  v.box(0, H + 0.9, 0, W + 4, 0.5, 2.4, '#a81818');
  v.box(0, H + 1.4, 0, W + 2, 0.4, 1.4, GOLD);
  v.box(0, 1.6, 0, W, 0.5, 0.6, RED);
  for (let i = 0; i < 8; i++) {
    const bx = -W / 2 + 1.4 + i * (W - 2.8) / 7;
    v.box(bx, H - 1.4, 0, 0.12, 1.4, 0.12, '#3a2a1a');
    v.box(bx, H - 2.4, 0, 0.6, 1, 0.6, GOLD);
    v.box(bx, H - 3.6, 0, 1.2, 1.4, 1.2, GOLD);
    v.box(bx, H - 3.9, 0, 1.5, 0.4, 1.5, GOLD_DARK);
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// An elephant (facing +z) in a red saddle cloth edged in gold, a gold seat with a little roof on top.
function buildElephant() {
  const v = new Voxels();
  const GREY = '#a8a6ae', DARK = '#8e8c96';
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    v.box(sx * 1.9, 0, sz * 2.8, 2, 5, 2, GREY);
    v.box(sx * 1.9, 0, sz * 2.8 + 0.2, 2.1, 0.5, 2.1, '#e8e4dc');
  }
  v.box(0, 4.5, 0, 6.2, 5, 9, GREY);
  v.box(0, 9.5, -0.5, 5.4, 0.6, 7, DARK);
  v.box(0, 6.5, 5.5, 4.6, 4.6, 3, GREY);
  for (const sx of [-1, 1]) {
    v.box(sx * 2.8, 6.2, 4.6, 0.4, 4.2, 3.6, DARK, { ry: sx * 0.35 });
    v.box(sx * 1.3, 8.4, 7.05, 0.5, 0.5, 0.1, '#1a1a1a');
    v.box(sx * 1.1, 5.6, 7.2, 0.5, 0.5, 2.2, '#fff8e8', { rx: 0.5 });
  }
  for (let k = 0; k < 6; k++) v.box(0, 6.2 - k * 1, 7.1 + Math.min(k, 4) * 0.25, 1.5 - k * 0.12, 1.1, 1.5 - k * 0.12, k % 2 ? DARK : GREY);
  v.box(0, 0.4, 8.6, 1, 1, 1.4, GREY);
  v.box(0, 6.5, -4.8, 0.4, 3, 0.4, DARK, { rx: -0.2 });
  // the saddle cloth and seat
  v.box(0, 6.2, 0, 6.5, 3.6, 5.5, RED);
  v.box(0, 6.0, 0, 6.6, 0.4, 5.6, GOLD);
  v.box(0, 9.6, 0, 6.6, 0.4, 5.6, GOLD);
  for (const sx of [-1, 1]) v.box(sx * 3.3, 7.2, 0, 0.1, 1.6, 2, GOLD);
  v.box(0, 10, 0, 3.6, 1.4, 3.6, GOLD);
  v.box(0, 11.4, 0, 3, 0.4, 3, RED);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * 1.6, 11.4, sz * 1.6, 0.25, 2.4, 0.25, GOLD);
  v.box(0, 13.8, 0, 4.4, 0.4, 4.4, GOLD_DARK);
  v.box(0, 14.2, 0, 2.6, 0.5, 2.6, GOLD);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A white and gold stupa (front +z): square terraces stepping up, each edged in gold, with a flight
// of steps up the front between golden serpent rails; white guardian lions at the foot of the steps;
// little gold stupas on the terraces' corners and lamps along their edges; on top, a white bell
// and a gold spire of rings tapering to a point.
function buildStupa() {
  const v = new Voxels(), glow = new Voxels(); // the lamps, lit; built in the stupa's own frame
  const tiers = [[46, 3.2], [36, 3.2], [27, 3], [19, 2.6]];
  let y = 0;
  for (const [w, h] of tiers) {
    v.box(0, y, 0, w, h, w, WHITE);
    v.box(0, y + h - 0.45, 0, w + 0.3, 0.45, w + 0.3, GOLD);
    v.box(0, y, 0, w + 0.2, 0.35, w + 0.2, GOLD_DARK);
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const cx = sx * (w / 2 - 1.4), cz = sz * (w / 2 - 1.4);
      v.box(cx, y + h, cz, 1.6, 1, 1.6, WHITE);
      v.box(cx, y + h + 1, cz, 1.2, 1, 1.2, GOLD);
      v.box(cx, y + h + 2, cz, 0.6, 1.6, 0.6, GOLD);
    }
    for (const sx of [-1, 1]) for (let i = 1; i < 4; i++) {
      const lx = sx * (w / 2 - 1.2), lz = -w / 2 + (w * i) / 4;
      v.box(lx, y + h, lz, 0.3, 1.6, 0.3, '#2a2a2a');
      glow.box(lx, y + h + 1.6, lz, 0.7, 0.7, 0.7, '#ffe080');
    }
    y += h;
  }
  // the bell and the spire
  const bell = [[15, 1.4], [14, 1.4], [12.6, 1.4], [10.6, 1.4], [8, 1.2]];
  for (const [w, h] of bell) { v.box(0, y, 0, w, h, w, WHITE); y += h; }
  v.box(0, y, 0, 6, 1.2, 6, GOLD_DARK); y += 1.2;
  for (let k = 0; k < 14; k++) {
    const w = Math.max(0.5, 4.6 - k * 0.32);
    v.box(0, y, 0, w, 1.1, w, k % 2 ? GOLD : GOLD_DARK);
    y += 1.1;
  }
  v.box(0, y, 0, 0.35, 3, 0.35, GOLD);
  // the steps up the front, between golden serpent rails, to the top terrace
  const top = tiers.reduce((s, t) => s + t[1], 0), base = tiers[0][0] / 2, runTo = tiers[3][0] / 2;
  const n = Math.ceil(top / 0.8), depth = (base + 6 - runTo) / n;
  for (let k = 0; k < n; k++) v.box(0, 0, base + 6 - (k + 0.5) * depth, 7, (k + 1) * (top / n), depth + 0.05, k % 2 ? WHITE : '#ecebe4');
  const slope = Math.atan2(top, base + 6 - runTo), len = Math.hypot(top, base + 6 - runTo);
  for (const sx of [-1, 1]) {
    v.box(sx * 4.2, top / 2 - 0.4, (base + 6 + runTo) / 2, 1.2, 1.4, len, GOLD, { rx: slope });
    v.box(sx * 4.2, 0, base + 6.2, 1.6, 3, 1.6, GOLD);
    v.box(sx * 4.2, 3, base + 6.8, 1.4, 1.8, 1.6, GOLD_DARK, { rx: 0.3 });
    v.box(sx * 4.2, 4.2, base + 7.4, 1, 0.6, 1, RED);
    // a guardian lion at the foot
    const lx = sx * 9, lz = base + 7;
    v.box(lx, 0, lz, 3, 1.2, 3.4, '#e8e6e0');
    v.box(lx, 1.2, lz - 0.4, 2.4, 2.6, 2.4, WHITE);
    v.box(lx, 3.8, lz + 0.3, 2.4, 2.4, 2.2, WHITE);
    v.box(lx, 5.9, lz + 0.1, 2.6, 0.6, 2.4, GOLD);
    for (const ex of [-0.5, 0.5]) v.box(lx + ex, 4.9, lz + 1.42, 0.45, 0.4, 0.05, '#e8202a');
    v.box(lx, 4.1, lz + 1.42, 1.2, 0.35, 0.05, '#c8a020');
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  g.add(glow.mesh({ flat: true, castShadow: false, material: lit() }));
  return g;
}

// ---------------------------------------------------------------- the paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0.4, az + (bz - az) * t, 0.8, 3.6, 0.8, '#f0c020', { ry });
  }
  for (const y of [1.6, 3]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.5, 0.4, '#ffd838', { ry });
}

// A raised floor of white sand behind a yellow fence, open in the middle of the side by the path.
function paddock(v, p) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 2, 0.3, z1 - z0 + 2, '#f2e2b4');
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.42, z1 - z0, '#fbf4e2');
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

export function buildSoutheastAsia(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(5505);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 24, x1: 86, z0: Z(382), z1: Z(320) };
  const free = (x, z, r) => Math.abs(x) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 4 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(s);
    scene.add(obj);
    return obj;
  };

  // the water, with paler shallows and darker deeps in patches, and the sand along the right wall
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, WATER);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 4 + rand() * 10, 0.02, 4 + rand() * 10, rand() < 0.6 ? WATER_LIGHT : WATER_DEEP, { ry: rand() });
  }
  for (let d = 150; d < zone.depth; d += 4) {
    const w = 12 + Math.sin(d * 0.05) * 4 + rand() * 2;
    stud.box(HX - w / 2, 0, Z(d), w, 0.35, 4.2, SAND);
    stud.box(HX - w - 1, 0, Z(d), 2.5, 0.2, 4.2, '#fbe6a0');
  }
  for (let d = 430; d < zone.depth; d += 4) {
    const w = 10 + Math.sin(d * 0.07) * 3;
    stud.box(-HX + w / 2, 0, Z(d), w, 0.35, 4.2, SAND);
  }

  // the boardwalk: cream planks laid across on low posts, a touch out of line with each other
  for (let z = zone.maxZ + 1, i = 0; z > zone.minZ - 1; i++) {
    const dz = 1.7, jx = Math.sin(i * 0.13) * 0.8 + (rand() - 0.5) * 0.5;
    stud.box(jx, 0, z - dz / 2, 12 + (rand() - 0.5) * 0.8, 0.45, dz - 0.25, pick(rand, PLANK), { ry: (rand() - 0.5) * 0.04 });
    if (i % 6 === 0) for (const sx of [-1, 1]) stud.box(jx + sx * 6.2, -0.2, z - dz / 2, 0.6, 0.6, 0.6, '#b88a5a');
    z -= dz;
  }

  // bamboo poles standing in the water by the boardwalk, each hanging a paper lantern over it (red and
  // gold, in turn), with a strip of coloured cloth tied round the pole
  for (let d = 16, i = 0; d < zone.depth - 8; d += 30, i++) {
    for (const side of [-1, 1]) {
      const x = side * 7.8, z = Z(d), c = (i + (side > 0 ? 1 : 0)) % 2 ? '#ff4a3a' : '#ffc23a';
      if (!free(x, z, 1)) continue;
      for (let y = -0.2; y < 11; y += 2.2) { stud.box(x, y, z, 0.8, 2.1, 0.8, '#c8b060'); stud.box(x, y + 2.05, z, 0.95, 0.15, 0.95, '#9a8440'); }
      stud.box(x, 6, z, 0.9, 0.6, 0.9, ['#ff4ab8', '#3ad0ff', '#ffe14a'][i % 3]);
      stud.box(x - side * 1.6, 10.6, z, 3.4, 0.3, 0.3, '#9a8440');
      const lx = x - side * 3;
      stud.box(lx, 9.6, z, 0.1, 1, 0.1, '#3a2a1a');
      stud.box(lx, 9.2, z, 1.2, 0.4, 1.2, '#2a1a10');
      glow.box(lx, 7.2, z, 1.9, 2, 1.9, c);
      glow.box(lx, 7.6, z, 2.2, 1.2, 2.2, c);
      stud.box(lx, 6.9, z, 1.2, 0.3, 1.2, '#2a1a10');
      stud.box(lx, 5.9, z, 0.3, 1, 0.3, '#ffd23a');
      addLamp(lx, 8.2, z, c === '#ff4a3a' ? '#ff7a4a' : '#ffc860', { r: 10, ground: 0.45 });
      physics.addCircle(x, z, 0.7);
      take(x, z, 2.5);
    }
  }

  // houses on stilts along both walls, facing the boardwalk
  // (big: a house is ~22.5s tall to its finials, so ~43-50 here, about the walls' height)
  for (const [x, d, s] of [[-128, 60, 2], [-130, 200, 2.2], [-128, 330, 2], [128, 110, 2.1], [130, 250, 1.9]]) {
    const ry = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    place(buildStiltHouse(rand), x, Z(d), ry, s);
    const hw = 8 * s, hd = 7 * s, front = x < 0 ? 1 : -1;
    physics.addBox(x - hw + (front > 0 ? 0 : -2 * s), x + hw + (front > 0 ? 2 * s : 0), Z(d) - hd, Z(d) + hd);
    take(x + front * 6 * s, Z(d), 16 * s);
  }

  // long-tail boats, bobbing
  const boats = [];
  for (const [x, d, ry, canopy] of [[38, 36, 0.3, false], [-44, 140, -0.25, true], [64, 214, 0.6, true], [-64, 286, 0.15, false], [40, 470, -0.4, true], [-24, 430, 0.9, false]]) {
    const b = place(buildBoat(rand, canopy), x, Z(d), ry, 1.5);
    boats.push({ b, phase: rand() * 6, ry });
    physics.addCircle(x, Z(d), 4);
    take(x, Z(d), 13);
  }

  // the bell rack, the elephants (big: ~23 and ~30 tall)
  const BR = 2;
  place(buildBellRack(), 62, Z(86), -Math.PI / 2, BR);
  for (const dz of [-8 * BR, 8 * BR]) physics.addCircle(62, Z(86) + dz, 0.8 * BR);
  take(62, Z(86), 20);
  for (const [x, d, ry, s] of [[112, 295, -Math.PI / 2 - 0.4, 2.2], [-95, 395, Math.PI / 2 + 0.3, 2]]) {
    place(buildElephant(), x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 4.6 * s);
    take(x, Z(d), 9 * s);
  }

  // the paddock and its sign
  paddock(stud, PADDOCK);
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

  // the stupa at the far end
  // (about 77 tall: it towers over the walls; 46 square, its steps and lions reaching 64 out in front)
  const ST = { x: -80, d: 505, s: 2 };
  place(buildStupa(), ST.x, Z(ST.d), 0, ST.s);
  const half = 23 * ST.s;
  physics.addBox(ST.x - half, ST.x + half, Z(ST.d) - half, Z(ST.d) + half);
  take(ST.x, Z(ST.d), 34 * ST.s);

  // trees: a banyan is ~17s tall with a crown ~15s across, a round tree ~12s tall and ~6.3s across;
  // each stands far enough out that its crown stays off the boardwalk and inside the walls
  for (const [x, d, s] of [[-60, 110, 2.4], [80, 180, 2.6], [-56, 250, 2], [100, 440, 2.8], [70, 540, 2.4]]) {
    banyan(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 2 * s);
    take(x, Z(d), 9 * s);
  }
  for (const [x, d, s] of [[-125, 135, 3.2], [125, 36, 3.4], [-126, 268, 3], [125, 345, 3.6], [30, 420, 2.2], [-136, 565, 1.8]]) {
    if (!free(x, Z(d), 3)) continue;
    roundTree(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 1 * s);
    take(x, Z(d), 5 * s);
  }

  // plants in the water
  for (let n = 0, tries = 0; n < 70 && tries < 900; tries++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(6 + rand() * (zone.depth - 12));
    if (!free(x, z, 4)) continue;
    n++;
    const r = rand();
    if (r < 0.45) leafClump(stud, x, z, 1.2 + rand() * 0.8, rand);
    else if (r < 0.75) shoots(stud, x, z, 1.8, rand);
    else lilies(flat, stud, x, z, rand);
    take(x, z, 4);
  }

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: lit() }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: (dt, t = 0) => {
      for (const { b, phase, ry } of boats) {
        b.position.y = Math.sin(t * 1.4 + phase) * 0.18;
        b.rotation.z = Math.sin(t * 1.1 + phase) * 0.04;
        b.rotation.y = ry + Math.sin(t * 0.3 + phase) * 0.05;
      }
    },
    // the water is only ankle deep: it never slows anyone down
    inWater: () => false,
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    // the paddock's guard: a Thai boxer asleep in its back corner, under the flag of Thailand
    guard: { x: 78, z: Z(375), facing: Math.PI / 2, country: 'thailand', costume: 'muaythai' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
