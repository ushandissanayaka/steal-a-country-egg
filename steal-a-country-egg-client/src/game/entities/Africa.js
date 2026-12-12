// Stage 7, Africa, after the reference video: a savanna of bright golden grass, studded like the rest
// of the world, with a path of orange clay tiles down the middle and lamp posts on both sides of it.
//  - a village of round houses: walls of orange clay with a painted band of black, red and yellow
//    squares over a white stripe, steep cones of thatch, logs, a fire, orange flowers;
//  - tall flat-topped acacia trees, dry grass tufts, red termite mounds rising out of the grass;
//  - a herd of three giraffes; three African elephants at a waterhole;
//  - a safari lodge: two cabins with green roofs and a pavilion between them with tables and chairs,
//    a flagpole, a fire ring, and an open safari jeep parked beside it (another out by the path);
//  - the egg paddock: pale sand behind a brown wooden fence, its sign, and a safari ranger asleep in
//    it; at the far end, a second little village.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GRASS = '#ffe02a';
const CLAY = ['#f08a3a', '#e8782a', '#f8a04a', '#ec8a36'];
const WALL = ['#e0784a', '#d86e42', '#e8845a'];
const THATCH = ['#f0d070', '#e8c460', '#f6da80'];
const DRY = ['#f0dca0', '#e4cc88', '#f8e8b8'];
const LEAF = ['#7ac83a', '#6ab83a', '#8ad84a'];

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- plants and ground things

// An acacia: a tall thin trunk forking into a few leaning branches, under a wide flat crown.
function acacia(v, x, z, s, rand) {
  const T = '#6a4a3a';
  v.box(x, 0, z, 1.2 * s, 7 * s, 1.2 * s, T);
  const tops = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rand(), len = (5 + rand() * 2) * s, lean = 0.55;
    const ex = x + Math.cos(a) * Math.sin(lean) * len, ez = z + Math.sin(a) * Math.sin(lean) * len;
    v.box((x + ex) / 2, 6.6 * s, (z + ez) / 2, 0.8 * s, len, 0.8 * s, T, { rz: -Math.cos(a) * lean, rx: Math.sin(a) * lean });
    tops.push([ex, ez]);
  }
  const cy = 6.6 * s + 4.2 * s;
  for (let k = 0; k < 40; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 10 * s, w = (2.4 + rand() * 1.8) * s;
    v.box(x + Math.cos(a) * r, cy + rand() * 1.2 * s - (r / (10 * s)) * 0.8 * s, z + Math.sin(a) * r, w, 1.2 * s, w, pick(rand, LEAF), { ry: rand() });
  }
}

// A tuft of dry grass: pale blades fanning out.
function dryTuft(v, x, z, rand, s = 1) {
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2;
    v.box(x + Math.cos(a) * 0.3, 0, z + Math.sin(a) * 0.3, 0.22 * s, (1.2 + rand() * 1.4) * s, 0.22 * s, pick(rand, DRY), { rz: Math.cos(a) * 0.45, rx: -Math.sin(a) * 0.45 });
  }
}

// Orange flowers like birds of paradise: green stems with an orange crest and a blue tongue.
function flowers(v, x, z, rand) {
  for (let i = 0; i < 4; i++) {
    const px = x + (rand() - 0.5) * 2.4, pz = z + (rand() - 0.5) * 2.4, h = 1.6 + rand();
    v.box(px, 0, pz, 0.25, h, 0.25, '#4a9a3a');
    v.box(px, h, pz, 1.1, 0.25, 0.3, '#3a7a2a', { ry: rand() });
    v.box(px, h + 0.25, pz, 0.25, 0.7, 0.25, '#ff8a1a');
    v.box(px + 0.2, h + 0.4, pz, 0.25, 0.5, 0.25, '#ff6a1a', { rz: -0.4 });
    v.box(px - 0.15, h + 0.25, pz, 0.2, 0.45, 0.2, '#3a6ad8');
  }
  for (let i = 0; i < 4; i++) v.box(x + (rand() - 0.5) * 3, 0, z + (rand() - 0.5) * 3, 1.4, 0.3, 0.4, '#5ab83a', { ry: rand() * 3, rz: 0.3 });
}

// A termite mound: a tall lumpy spire of red-orange earth with a few smaller spires round it.
function termiteMound(v, x, z, s, rand) {
  const C = ['#e8623a', '#d8542e', '#f07444', '#c84a2a'];
  const spire = (px, pz, h, w) => {
    for (let y = 0; y < h; y += 1.4 * s) {
      const t = y / h, ww = w * (1 - t * 0.75);
      v.box(px + (rand() - 0.5) * 0.5 * s, y, pz + (rand() - 0.5) * 0.5 * s, ww, 1.5 * s, ww * (0.8 + rand() * 0.3), pick(rand, C), { ry: rand() });
    }
  };
  spire(x, z, 14 * s, 6 * s);
  for (let i = 0; i < 3; i++) {
    const a = rand() * Math.PI * 2;
    spire(x + Math.cos(a) * 3.5 * s, z + Math.sin(a) * 3.5 * s, (5 + rand() * 4) * s, (2.6 + rand()) * s);
  }
}

// A lamp post: a dark wooden post on a stone foot, an arm reaching over the path, a lantern of warm
// light hanging under a little thatched cap.
function lampPost(v, glow, x, z, side) {
  v.box(x, 0, z, 2, 0.8, 2, '#c8b89a');
  v.box(x, 0.8, z, 0.9, 10, 0.9, '#5a3a24');
  v.box(x, 3, z, 1.1, 0.4, 1.1, '#3a2414');
  v.box(x - side * 1.3, 10.2, z, 3, 0.5, 0.5, '#5a3a24');
  const lx = x - side * 2.4;
  v.box(lx, 8.8, z, 0.12, 1.4, 0.12, '#2a2a2a');
  v.box(lx, 8.6, z, 1.5, 0.3, 1.5, '#2a2a2a');
  glow.box(lx, 6.9, z, 1.2, 1.7, 1.2, '#ffd070');
  addLamp(lx, 7.75, z, '#ffd070');
  v.box(lx, 6.6, z, 1.5, 0.3, 1.5, '#2a2a2a');
  v.box(x, 10.8, z, 2.6, 0.6, 2.6, THATCH[0]);
  v.box(x, 11.4, z, 1.6, 0.6, 1.6, THATCH[1]);
}

// ---------------------------------------------------------------- animals (each facing +z)

// A giraffe: four long legs, a sloping body, a long neck leaning forward, a head with ossicones;
// cream with orange-brown patches.
function buildGiraffe(rand) {
  const v = new Voxels();
  const C = '#f8d070', P = ['#b8582a', '#a84e24', '#c86a30'];
  const patchy = (x, y, z, w, h, d, opts) => {
    v.box(x, y, z, w, h, d, C, opts);
    for (let i = 0; i < Math.max(3, Math.round((w * h + h * d) / 1.6)); i++) {
      const fx = (rand() - 0.5) * (w - 0.4), fy = (rand() - 0.5) * (h - 0.6), side = rand() < 0.5 ? -1 : 1;
      if (rand() < 0.5) v.box(x + side * (w / 2 + 0.02), y + h / 2 + fy - 0.45, z + (rand() - 0.5) * (d - 0.4), 0.05, 0.9, 0.9, pick(rand, P), opts);
      else v.box(x + fx, y + h / 2 + fy - 0.45, z + side * (d / 2 + 0.02), 0.9, 0.9, 0.05, pick(rand, P), opts);
    }
  };
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    patchy(sx * 1.1, 0, sz * 2.4, 0.9, 7.5, 0.9);
    v.box(sx * 1.1, 0, sz * 2.4, 1, 0.6, 1, '#4a3020');
  }
  patchy(0, 7.2, 0, 3, 3.2, 6.6, { rx: -0.12 });
  for (let k = 0; k < 6; k++) patchy(0, 9.2 + k * 1.5, 3.2 + k * 0.6, 1.4, 1.7, 1.4);
  patchy(0, 17.6, 6.6, 1.8, 1.8, 3.2);
  v.box(0, 17.7, 8.3, 1.4, 1.1, 0.6, '#e8c888');
  for (const sx of [-1, 1]) {
    v.box(sx * 0.45, 19.4, 6, 0.3, 1.1, 0.3, '#c8742a');
    v.box(sx * 0.45, 20.5, 6, 0.45, 0.4, 0.45, '#4a3020');
    v.box(sx * 0.95, 18.8, 5.6, 0.6, 0.3, 0.9, C);
    v.box(sx * 0.92, 18.5, 7.2, 0.05, 0.3, 0.3, '#1a1a1a');
  }
  for (let k = 0; k < 6; k++) v.box(0, 10.6 + k * 1.5, 2.6 + k * 0.6, 0.3, 1.5, 0.6, '#8a5428');
  v.box(0, 7.6, -3.6, 0.3, 3, 0.3, C, { rx: 0.2 });
  v.box(0, 7.2, -3.8, 0.5, 0.8, 0.5, '#4a3020');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// An African elephant: thick legs, a big grey body, a head with huge ears spread out, long white
// tusks and a trunk curling down.
function buildElephant(rand, s = 1) {
  const v = new Voxels();
  const G = ['#9a9aa2', '#8a8a94'], D = '#7a7a84';
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    v.box(sx * 2.2, 0, sz * 3.2, 2.4, 6, 2.4, G[0]);
    v.box(sx * 2.2, 0, sz * 3.2 + 0.3, 2.5, 0.5, 2.2, '#c8c4bc');
  }
  v.box(0, 5, 0, 7, 6, 10.5, G[0]);
  v.box(0, 10.6, -0.8, 6, 1, 8, G[1]);
  v.box(0, 7.2, 6.4, 5, 5, 3.4, G[0]);
  for (const sx of [-1, 1]) {
    v.box(sx * 3.6, 5.6, 5.8, 0.5, 6.4, 5, D, { ry: sx * 0.5 });
    v.box(sx * 1.5, 9.4, 8.15, 0.5, 0.5, 0.1, '#1a1a1a');
    v.box(sx * 1.4, 5.8, 8.6, 0.6, 0.6, 3.4, '#fffaee', { rx: 0.6 });
    v.box(sx * 1.4, 4.6, 10.4, 0.5, 0.5, 1.4, '#fffaee', { rx: -0.3 });
  }
  for (let k = 0; k < 7; k++) v.box(0, 7 - k * 1, 8.2 + Math.min(k, 5) * 0.3, 1.7 - k * 0.12, 1.1, 1.7 - k * 0.12, k % 2 ? D : G[0]);
  v.box(0, 0.2, 10, 1, 1, 1.4, G[0]);
  v.box(0, 7, -5.4, 0.4, 3.4, 0.4, D, { rx: -0.25 });
  v.box(0, 6.4, -5.8, 0.7, 0.8, 0.7, '#3a3a40');
  const g = new THREE.Group();
  g.add(v.mesh());
  g.scale.setScalar(s);
  return g;
}

// ---------------------------------------------------------------- buildings (each facing +z)

// A round house: a ring of orange clay wall with a painted band of black, red and yellow squares
// above a white stripe, a doorway, a steep cone of thatch overhanging the wall, and a pole on top.
function buildRoundHouse(rand) {
  const v = new Voxels();
  const R = 6, N = 18, H = 5.6;
  const band = ['#1a1a1a', '#d8202a', '#ffd028', '#1a1a1a', '#e8782a'];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2, ry = -a + Math.PI / 2;
    if (Math.abs(a - Math.PI / 2) < 0.25) continue;
    const px = Math.cos(a) * R, pz = Math.sin(a) * R;
    v.box(px, 0, pz, 2.3, H, 1.1, pick(rand, WALL), { ry });
    v.box(Math.cos(a) * (R + 0.1), 0.7, Math.sin(a) * (R + 0.1), 2.35, 0.5, 1.1, '#fff6ea', { ry });
    v.box(Math.cos(a) * (R + 0.12), 1.7, Math.sin(a) * (R + 0.12), 1.1, 0.8, 1.1, band[i % band.length], { ry });
    v.box(Math.cos(a + 0.17) * (R + 0.12), 2.5, Math.sin(a + 0.17) * (R + 0.12), 1.1, 0.8, 1.1, band[(i + 2) % band.length], { ry });
  }
  v.box(0, 0, R - 0.3, 2.4, 4.2, 0.5, '#3a2014');
  v.box(0, 4.2, R, 3, H - 4.2, 1.1, WALL[0]);
  v.box(0, 0, 0, R * 2 - 0.6, 0.2, R * 2 - 0.6, '#c87a4a');
  const L = 9;
  for (let k = 0; k < L; k++) {
    const r = (R + 2.2) * (1 - k / L), n = Math.max(4, Math.round(r * 2.4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      v.box(Math.cos(a) * r * 0.78, H - 0.6 + k * 1.15, Math.sin(a) * r * 0.78, r * 0.72, 1.25, r * 0.72, pick(rand, THATCH), { ry: -a });
    }
  }
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    v.box(Math.cos(a) * (R + 2), H - 1, Math.sin(a) * (R + 2), 1.4, 0.9, 0.5, THATCH[1], { ry: -a + Math.PI / 2 });
  }
  v.box(0, H - 0.6 + L * 1.15, 0, 0.5, 2, 0.5, '#6a4a2a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A lodge cabin: cream walls on a low stone footing, a door, windows with green shutters, a porch with
// a lantern, under a green roof that overhangs the porch.
function buildCabin(rand, glow) {
  const v = new Voxels();
  const W = 12, D = 9, H = 6.5;
  v.box(0, 0, 0, W + 1, 0.8, D + 5, '#b8a888');
  v.box(0, 0.8, -1.5, W, H, D - 3, '#f2e6c8');
  for (let k = 1; k < 7; k++) v.box(0, 0.8 + k * 0.95, -1.5 + (D - 3) / 2 + 0.03, W, 0.08, 0.05, '#e0d0a8');
  v.box(-2.5, 0.8, D / 2 - 1.4, 2.2, 4.4, 0.3, '#7a4a26');
  for (const wx of [1.6, 4]) {
    v.box(wx, 3, D / 2 - 1.45, 1.8, 1.8, 0.3, '#5a7aa8');
    for (const sx of [-1, 1]) v.box(wx + sx * 1.25, 3, D / 2 - 1.3, 0.6, 1.8, 0.2, '#3a7a3a');
  }
  for (const sx of [-1, 1]) v.box(sx * (W / 2 - 0.3), 0.8, D / 2 + 1.6, 0.5, H - 0.4, 0.5, '#7a5a3a');
  v.box(0, 0.8 + H - 0.4, D / 2 + 1.6, W, 0.4, 0.4, '#7a5a3a');
  v.box(-5, 5, D / 2 + 1.4, 0.6, 0.6, 0.6, '#2a2a2a');
  glow.box(-5, 4.1, D / 2 + 1.4, 0.7, 0.9, 0.7, '#ffd070');
  const ry = 0.8 + H;
  v.box(0, ry, 0.4, W + 2.4, 0.6, D + 4.6, '#4a8a3a', { rx: -0.08 });
  v.box(0, ry + 0.6, 0.4, W + 1.6, 0.6, D + 3.6, '#3e7a32', { rx: -0.08 });
  for (let i = 0; i < 8; i++) v.box(-W / 2 + 0.8 + i * (W - 1.6) / 7, ry + 1.15, 0.4, 0.2, 0.12, D + 3.4, '#5a9a4a', { rx: -0.08 });
  v.box(W / 2 - 2, ry + 1, -2.5, 0.8, 2.6, 0.8, '#b8a888');
  // a bench on the porch
  v.box(3, 0.8, D / 2 + 0.5, 4, 0.9, 1, '#8a5a32');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// The open pavilion between the cabins: posts holding a green roof over a wooden floor, two tables
// with chairs round them, a hanging lantern.
function buildPavilion(rand, glow) {
  const v = new Voxels();
  const W = 12, D = 10;
  v.box(0, 0, 0, W + 1, 0.6, D + 1, '#a8703a');
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) v.box(sx * W / 2, 0.6, sz * D / 2, 0.6, 6, 0.6, '#7a5a3a');
  v.box(0, 6.6, 0, W + 3, 0.6, D + 3, '#4a8a3a');
  v.box(0, 7.2, 0, W + 1, 0.8, D + 1, '#3e7a32');
  v.box(0, 8, 0, W - 4, 0.8, D - 4, '#4a8a3a');
  for (const tx of [-2.8, 2.8]) {
    v.box(tx, 0.6, 0, 3, 1.8, 3, '#6a4428');
    v.box(tx, 2.4, 0, 3.4, 0.3, 3.4, '#8a5a32');
    for (const [cx, cz] of [[-2.2, 0], [2.2, 0], [0, -2.2], [0, 2.2]]) {
      v.box(tx + cx, 0.6, cz, 1, 1.2, 1, '#8a5a32');
      v.box(tx + cx * 1.15, 1.8, cz * 1.15, cx ? 0.2 : 1, 1.4, cz ? 0.2 : 1, '#8a5a32');
    }
  }
  v.box(0, 5.6, 0, 0.1, 1, 0.1, '#2a2a2a');
  glow.box(0, 4.6, 0, 0.9, 1, 0.9, '#ffd070');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// An open safari jeep (along z, nose at +z): an olive body on four big wheels, seats, a white canopy
// on posts, a spare wheel on the back, headlights and a grille.
function buildJeep() {
  const v = new Voxels();
  const O = '#7a8a4a', O2 = '#6a7a3e';
  v.box(0, 1.2, 0, 5.2, 2.4, 10, O);
  v.box(0, 3.6, 2.6, 5.2, 0.8, 4.8, O2);
  v.box(0, 3.6, 4.6, 5, 1, 0.6, O2);
  v.box(0, 2.4, 5.05, 3, 1.1, 0.1, '#2a2a2a');
  for (const sx of [-1, 1]) {
    v.box(sx * 2, 2.6, 5.05, 0.8, 0.8, 0.12, '#fff6c8');
    for (const sz of [-1, 1]) {
      v.box(sx * 2.6, 0, sz * 3.2, 1.2, 2.4, 2.4, '#1e1e22');
      v.box(sx * 3.22, 0.8, sz * 3.2, 0.1, 0.8, 0.8, '#b8b8c0');
    }
  }
  v.box(0, 4.4, 1.8, 4.6, 1.4, 0.2, '#a8d0e8');
  for (const sz of [-0.6, -3.2]) {
    v.box(0, 3.6, sz, 4.4, 0.6, 1.8, '#8a5a32');
    v.box(0, 4.2, sz - 0.8, 4.4, 1.4, 0.4, '#8a5a32');
  }
  for (const sx of [-1, 1]) for (const sz of [-4.4, 1.6]) v.box(sx * 2.4, 3.6, sz, 0.25, 3.4, 0.25, '#e8e8e0');
  v.box(0, 7, -1.4, 5.4, 0.3, 6.8, '#f4f2ea');
  v.box(0, 1.6, -5.3, 2.2, 2.2, 0.8, '#1e1e22');
  v.box(0, 2.3, -5.7, 0.8, 0.8, 0.1, '#b8b8c0');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- the paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.9, 3.6, 0.9, '#7a4a26', { ry });
  }
  for (const y of [1.2, 2.7]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.55, 0.4, '#9a6232', { ry });
}

function paddock(v, p) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 2, 0.1, z1 - z0 + 2, '#f0d888');
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, '#fff4cc');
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

export function buildAfrica(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(7707);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 26, x1: 88, z0: Z(584), z1: Z(522) };
  const HOLE = { x: -82, z: Z(330), rx: 20, rz: 14 };
  const free = (x, z, r) => Math.abs(x) > 9 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 4 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.multiplyScalar(s);
    scene.add(obj);
    return obj;
  };
  // a jeep (about 7.3 tall and 11.5 long at scale 1), with two circles along its length to bump into
  const jeep = (x, z, ry, s) => {
    place(buildJeep(), x, z, ry, s);
    for (const k of [-1, 1]) physics.addCircle(x + Math.sin(ry) * k * 2.6 * s, z + Math.cos(ry) * k * 2.6 * s, 3.3 * s);
  };

  // the golden grass, with paler and deeper patches
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GRASS);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 4 + rand() * 8, rand() < 0.5 ? '#fff07a' : '#f0c818', { ry: rand() });
  }

  // the path of orange clay tiles
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) stud.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, CLAY));
    z -= depth;
  }

  // lamp posts on both sides of the path
  for (let d = 24; d < zone.depth - 10; d += 40) {
    for (const side of [-1, 1]) {
      const x = side * 10.5;
      lampPost(stud, glow, x, Z(d), side);
      physics.addCircle(x, Z(d), 0.8);
      take(x, Z(d), 3);
    }
  }

  // the village of round houses by the start, its fire and logs
  const village = (spots) => {
    for (const [x, d, s] of spots) {
      place(buildRoundHouse(rand), x, Z(d), Math.atan2(-x, 0) + (rand() - 0.5) * 0.6, s);
      physics.addCircle(x, Z(d), 6.4 * s);
      take(x, Z(d), 9 * s);
    }
  };
  // (a round house is about 18 tall at scale 1, its thatch about 8.2 in radius)
  village([[-40, 50, 2.0], [-82, 80, 2.6], [-125, 40, 2.2], [-128, 130, 2.4], [-70, 150, 2.0]]);
  {
    const fx = -100, fz = Z(112);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      stud.box(fx + Math.cos(a) * 2.2, 0, fz + Math.sin(a) * 2.2, 1, 0.6, 1, '#9a9aa0', { ry: a });
    }
    for (let i = 0; i < 3; i++) stud.box(fx, 0.3, fz, 3, 0.5, 0.5, '#5a3a24', { ry: i * 1.05 });
    glow.box(fx, 0.6, fz, 1.2, 1.4, 1.2, '#ff8a1a');
    glow.box(fx, 1.6, fz, 0.6, 0.8, 0.6, '#ffd040');
    for (const [dx, dz, ry] of [[-5, 1, 0.3], [4, -3, 1.9], [1, 5, -0.6]]) stud.box(fx + dx, 0, fz + dz, 4.5, 0.9, 1, '#7a4a2a', { ry });
    take(fx, fz, 7);
    flowers(stud, -60, Z(108), rand);
    flowers(stud, -40, Z(92), rand);
  }

  // giraffes
  // (a giraffe is about 21 tall at scale 1)
  for (const [x, d, ry, s] of [[90, 180, -2.4, 2.6], [125, 215, -2.8, 2.2], [78, 250, 2.6, 2.4]]) {
    place(buildGiraffe(rand), x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 2.6 * s);
    take(x, Z(d), 12 * s);
  }

  // the waterhole, and three elephants at it
  {
    const { x, z, rx, rz } = HOLE;
    for (let dz = -rz - 2; dz <= rz + 2; dz += 1.2) {
      const half = (rx + 2.5) * Math.sqrt(Math.max(0, 1 - (dz / (rz + 2)) ** 2));
      if (half > 0.6) stud.box(x, 0, z + dz, half * 2, 0.1, 1.25, '#c8a060');
    }
    for (let dz = -rz; dz <= rz; dz += 1.2) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2));
      if (half < 0.6) continue;
      stud.box(x, 0, z + dz, half * 2, 0.15, 1.25, '#6ac8e8');
      stud.box(x, 0, z + dz, Math.max(0, half * 2 - 5), 0.16, 1.25, '#3aa8e0');
    }
    // (an elephant is about 11.6 tall at scale 1 and reaches 10.4 forward with its trunk; each
    // stands back from the water with its trunk reaching to the edge)
    for (const [ex, ez, ry, s] of [[x + 46, z, -1.9, 3.2], [x + 2, z + rz + 26, 2.8, 2.6], [x - 18, z - rz - 24, 0.2, 2.2]]) {
      place(buildElephant(rand), ex, ez, ry, s);
      physics.addCircle(ex, ez, 5 * s);
      take(ex, ez, 9 * s);
    }
    take(x, z, rx + 4);
  }

  // the safari lodge: two cabins, the pavilion between them, a flagpole, a fire ring and the jeep
  {
    // big buildings: a cabin (scale CS) is about 46 tall to its chimney, the pavilion (PS) about 40;
    // each faces the path (local +z -> world -x, local x -> world z)
    const LX = 112, LD = 395, CS = 4.2, PS = 4.6, DD = 66;
    place(buildCabin(rand, glow), LX, Z(LD - DD), -Math.PI / 2, CS);
    place(buildPavilion(rand, glow), LX, Z(LD), -Math.PI / 2, PS);
    place(buildCabin(rand, glow), LX, Z(LD + DD), -Math.PI / 2, CS);
    for (const dd of [-DD, DD]) physics.addBox(LX - 6.4 * CS, LX + 7 * CS, Z(LD + dd) - 6.2 * CS, Z(LD + dd) + 6.2 * CS);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) physics.addCircle(LX + sx * 5 * PS, Z(LD) + sz * 6 * PS, 0.5 * PS);
    for (const dd of [-DD, 0, DD]) take(LX, Z(LD + dd), 34);
    const fx = LX - 44, fz = Z(LD - 40);
    stud.box(fx, 0, fz, 3.2, 2, 3.2, '#b8a888');
    stud.box(fx, 2, fz, 1.1, 48, 1.1, '#e8e8e8');
    stud.box(fx + 7.6, 38, fz, 14, 8.4, 0.3, '#2a9a4a');
    physics.addCircle(fx, fz, 1.6);
    const cx = LX - 40, cz = Z(LD + 40);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      stud.box(cx + Math.cos(a) * 2.2, 0, cz + Math.sin(a) * 2.2, 1, 0.6, 1, '#9a9aa0', { ry: a });
    }
    glow.box(cx, 0.4, cz, 1.2, 1.2, 1.2, '#ff8a1a');
    for (const [dx, dz] of [[-4, 0], [4, 0]]) stud.box(cx + dx, 0, cz + dz, 1, 1.1, 3.4, '#7a4a2a');
    jeep(LX - 62, Z(LD + 8), -0.5, 2.6);
    take(LX - 50, Z(LD), 40);
    termiteMound(stud, LX + 16, Z(LD + 115), 1.8, rand);
    physics.addCircle(LX + 16, Z(LD + 115), 3 * 1.8);
    take(LX + 16, Z(LD + 115), 12);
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

  // the far end: another village, termite mounds, the second jeep out by the path
  village([[-50, 700, 2.0], [-80, 730, 2.6], [-116, 700, 2.2], [-96, 770, 2.0]]);
  // (a termite mound is about 14 tall at scale 1)
  for (const [x, d, s] of [[60, 650, 2.4], [118, 720, 3.4], [-130, 600, 2.6], [80, 772, 2.0]]) {
    termiteMound(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 3 * s);
    take(x, Z(d), 6 * s);
  }
  jeep(36, Z(690), 0.3, 2.4);
  take(36, Z(690), 16);

  // acacias over the rest, dry grass and stones
  // (an acacia is about 12.4 tall at scale 1 under a crown about 10 in radius; each stands far enough
  // out that its crown stays off the path and inside the walls)
  for (const [x, d, s] of [[60, 60, 3.6], [118, 120, 3.0], [-60, 225, 3.6], [-120, 222, 2.6], [50, 296, 2.8], [-60, 440, 4.2], [-128, 472, 2.0], [128, 604, 2.0], [-62, 530, 3.2], [-40, 625, 2.6]]) {
    if (!free(x, Z(d), 2)) continue;
    acacia(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.7 * s);
    take(x, Z(d), 4 * s);
  }
  for (let n = 0, tries = 0; n < 130 && tries < 1500; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1.2)) continue;
    n++;
    if (rand() < 0.8) dryTuft(stud, x, z, rand, 0.8 + rand() * 0.6);
    else stud.box(x, 0, z, 1 + rand() * 1.6, 0.5 + rand() * 0.8, 1 + rand() * 1.2, pick(rand, ['#c8b89a', '#b8a888', '#d8c8a8']), { ry: rand() * 3 });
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
    inWater: (x, z) => ((x - HOLE.x) / HOLE.rx) ** 2 + ((z - HOLE.z) / HOLE.rz) ** 2 < 1,
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    // the paddock's guard: a safari ranger asleep in its back corner, under the flag of South Africa
    guard: { x: 80, z: Z(577), facing: Math.PI / 2, country: 'southafrica', costume: 'ranger' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
