// Stage 6, North Africa, after the reference video: bright yellow desert sand, studded like the rest
// of the world, with a path of sandstone tiles in mixed shades down the middle.
//  - an oasis: a little blue pond with lily pads and reeds, palms leaning over it, a wooden bench;
//  - obelisks and broken stone pillars carved with rows of old picture-letters;
//  - lamp posts down the path: a wooden post with curled iron arms, each holding a coloured lantern;
//  - the bleached skeletons of animals lying in the sand;
//  - mud-brick houses of two storeys with flat roofs, wooden beams poking out of the walls, red
//    cloths hanging by the windows, a rug on the roof, outside steps, and a low wall round the yard;
//  - a black jackal statue lying on a carved stone plinth; cacti; dry bushes and rocks;
//  - the egg paddock: pale sand behind a brown wooden fence, its sign, and a desert traveller asleep
//    in it, face wrapped in cloth;
//  - a great stepped pyramid with a gold cap, a smaller one, and at the far end round huts with
//    thatched roofs under flat-topped acacia trees.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const SAND = '#ffe24a';
const TILE = ['#f8d070', '#ffe08a', '#f0c058', '#fae6a8', '#f4c868'];
const STONE = ['#f0c878', '#e8b868', '#f8d890', '#dcae60'];
const MUD = ['#e8a870', '#e0a066', '#eeb27a'];
const GLYPH = '#5a3a1a';
const BONE = ['#f8f4e8', '#ece6d4'];
const PALM_LEAF = ['#5ad84a', '#46c040', '#7ae25a'];
const PALM_BARK = ['#a8743e', '#946232', '#b8844a'];
const GOLD = '#ffc928';
const RED = '#d8202a';

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- carving

// Rows of picture-letters cut into a face: little dark marks (bars, hooks, eyes, birds' legs) laid
// out in a column. The face is at (x, z) facing along (nx, nz); `along` runs across it.
function glyphs(v, x, z, nx, nz, y0, y1, width, rand) {
  const ax = -nz, az = nx; // across the face
  for (let y = y0; y < y1 - 0.8; y += 1.5) {
    const cols = Math.max(1, Math.floor(width / 1.4));
    for (let c = 0; c < cols; c++) {
      const a = -width / 2 + (c + 0.5) * (width / cols), px = x + ax * a + nx * 0.06, pz = z + az * a + nz * 0.06;
      const kind = Math.floor(rand() * 5);
      const W = (w) => (Math.abs(ax) > 0.5 ? w : 0.1), D = (w) => (Math.abs(az) > 0.5 ? w : 0.1);
      if (kind === 0) v.box(px, y, pz, W(0.22), 1, D(0.22), GLYPH);
      else if (kind === 1) { v.box(px, y, pz, W(0.22), 1, D(0.22), GLYPH); v.box(px + ax * 0.2, y + 0.78, pz + az * 0.2, W(0.6), 0.22, D(0.6), GLYPH); }
      else if (kind === 2) { v.box(px, y + 0.3, pz, W(0.7), 0.45, D(0.7), GLYPH); v.box(px, y + 0.4, pz, W(0.25), 0.25, D(0.25), '#f8e0a0'); }
      else if (kind === 3) { v.box(px, y + 0.6, pz, W(0.6), 0.3, D(0.6), GLYPH); v.box(px - ax * 0.15, y, pz - az * 0.15, W(0.18), 0.6, D(0.18), GLYPH); v.box(px + ax * 0.15, y, pz + az * 0.15, W(0.18), 0.6, D(0.18), GLYPH); }
      else { v.box(px, y, pz, W(0.6), 0.22, D(0.6), GLYPH); v.box(px, y + 0.5, pz, W(0.6), 0.22, D(0.6), GLYPH); }
    }
  }
}

// An obelisk: a stepped foot, a tall square shaft narrowing a little, picture-letters down each
// face, and a gold point on top.
function obelisk(v, x, z, h, rand) {
  v.box(x, 0, z, 5, 1, 5, STONE[3]);
  v.box(x, 1, z, 4, 0.8, 4, STONE[0]);
  const n = Math.ceil(h / 2);
  for (let k = 0; k < n; k++) {
    const w = 2.8 - (k / n) * 0.8;
    v.box(x, 1.8 + k * 2, z, w, 2.02, w, k % 3 ? STONE[0] : STONE[2]);
  }
  const top = 1.8 + n * 2;
  for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) glyphs(v, x + nx * 1.42, z + nz * 1.42, nx, nz, 3, top - 3, 1.4, rand);
  v.box(x, top, z, 2, 1, 2, GOLD);
  v.box(x, top + 1, z, 1.2, 0.9, 1.2, GOLD);
  v.box(x, top + 1.9, z, 0.5, 0.7, 0.5, GOLD);
}

// A broken pillar: a round-ish column of stone drums, some fallen beside it, a carved band.
function brokenPillar(v, x, z, h, rand) {
  v.box(x, 0, z, 4, 0.8, 4, STONE[3]);
  for (let y = 0.8; y < h; y += 1.6) {
    v.box(x, y, z, 2.8, 1.6, 2.8, pick(rand, STONE));
    v.box(x, y, z, 3.2, 1.6, 2.2, pick(rand, STONE));
  }
  glyphs(v, x, z + 1.62, 0, 1, 2, Math.min(h, 7), 1.4, rand);
  for (let i = 0; i < 2; i++) {
    const a = rand() * Math.PI * 2;
    v.box(x + Math.cos(a) * 4, 0, z + Math.sin(a) * 4, 2.6, 2.6, 1.6, pick(rand, STONE), { ry: rand() * 3, rz: Math.PI / 2 });
  }
}

// An obelisk or a broken pillar as a group of its own, so it can be scaled up whole (carvings and all)
// without adding blocks.
function buildStone(fn, h, rand) {
  const v = new Voxels();
  fn(v, 0, 0, h, rand);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// ---------------------------------------------------------------- plants

// A palm: a trunk of ringed segments curving over to one side, a crown of long drooping fronds, and
// a bunch of coconuts.
export function palm(v, x, z, s, rand, lean = rand() * Math.PI * 2) {
  let px = x, pz = z, y = 0;
  const segs = 8, bend = 0.12 + rand() * 0.1;
  for (let k = 0; k < segs; k++) {
    const t = k / segs, off = bend * t * t * 6 * s;
    const nx = x + Math.cos(lean) * off, nz = z + Math.sin(lean) * off;
    v.box((px + nx) / 2, y, (pz + nz) / 2, (1.5 - t * 0.4) * s, 1.6 * s, (1.5 - t * 0.4) * s, PALM_BARK[k % 3]);
    v.box((px + nx) / 2, y + 1.4 * s, (pz + nz) / 2, (1.7 - t * 0.4) * s, 0.25 * s, (1.7 - t * 0.4) * s, '#7a5028');
    px = nx; pz = nz; y += 1.6 * s;
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rand() * 0.3, len = (5 + rand() * 2) * s;
    for (let k = 0; k < 3; k++) {
      const r0 = (k * len) / 3, r1 = ((k + 1) * len) / 3, droop = [0.1, 0.45, 0.9][k];
      const cx = px + Math.cos(a) * (r0 + r1) / 2, cz = pz + Math.sin(a) * (r0 + r1) / 2;
      v.box(cx, y + 0.6 * s - [0, 0.7, 2.2][k] * s, cz, len / 3 + 0.3, 0.3 * s, (1.6 - k * 0.3) * s, PALM_LEAF[(i + k) % 3], { ry: -a, rz: -droop });
    }
  }
  for (let i = 0; i < 3; i++) v.box(px + (rand() - 0.5) * 1.2 * s, y - 1 * s, pz + (rand() - 0.5) * 1.2 * s, 0.8 * s, 0.8 * s, 0.8 * s, '#6a4a22');
}

// A cactus: a ribbed column with arms bent up.
export function cactus(v, x, z, s, rand) {
  const h = (6 + rand() * 4) * s, G = ['#3ec83a', '#2fb036'];
  v.box(x, 0, z, 1.6 * s, h, 1.6 * s, G[0]);
  v.box(x, 0, z, 1.9 * s, h - 0.3 * s, 0.6 * s, G[1]);
  for (const sx of rand() < 0.5 ? [-1, 1] : [rand() < 0.5 ? -1 : 1]) {
    const y = (2 + rand() * 2) * s, out = 2 * s, up = (2 + rand() * 2) * s;
    v.box(x + sx * out / 2, y, z, out, 1.1 * s, 1.1 * s, G[0]);
    v.box(x + sx * out, y, z, 1.2 * s, up, 1.2 * s, G[0]);
  }
  for (let k = 0; k < 4; k++) v.box(x + (rand() - 0.5) * 1.8 * s, rand() * h, z + 0.85 * s, 0.12, 0.4, 0.12, '#f8f0c0');
}

// A flat-topped acacia: a thin forked trunk under a wide, flat crown.
function acacia(v, x, z, s, rand) {
  v.box(x, 0, z, 1.1 * s, 5 * s, 1.1 * s, '#7a5a3a');
  for (const a of [0.5, 2.6, 4.4]) v.box(x + Math.cos(a) * 1.8 * s, 4.5 * s, z + Math.sin(a) * 1.8 * s, 0.8 * s, 4 * s, 0.8 * s, '#7a5a3a', { rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 });
  for (let k = 0; k < 26; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 8 * s, w = (2.4 + rand() * 1.6) * s;
    v.box(x + Math.cos(a) * r, 8.4 * s + rand() * 1.2 * s, z + Math.sin(a) * r, w, 1.1 * s, w, pick(rand, ['#4cae3a', '#5ac046', '#3e9a34']), { ry: rand() });
  }
}

// A dry bush: a tangle of thin pale twigs.
function dryBush(v, x, z, rand) {
  for (let i = 0; i < 7; i++) v.box(x + (rand() - 0.5) * 1.5, 0, z + (rand() - 0.5) * 1.5, 0.2, 1 + rand() * 1.4, 0.2, pick(rand, ['#c8a060', '#b08850', '#d8b878']), { rz: (rand() - 0.5) * 1.4, rx: (rand() - 0.5) * 1.4 });
}

// ---------------------------------------------------------------- skeletons

// The bones of a big animal lying on its side: a spine, a row of curved ribs, a skull with horns
// (or a long-jawed skull), and leg bones scattered.
function skeleton(v, x, z, ry, s, rand, horns = true) {
  const c = Math.cos(ry), sn = Math.sin(ry);
  const at = (u, w) => [x + c * u - sn * w, z - sn * u - c * w];
  const L = 12 * s;
  for (let k = 0; k < 10; k++) {
    const [px, pz] = at(-L / 2 + (k + 0.5) * L / 10, 0);
    v.box(px, 0.2, pz, 1.1 * s, 0.6 * s, 0.7 * s, BONE[k % 2], { ry });
  }
  for (let k = 0; k < 6; k++) {
    const u = -L / 4 + k * 1.3 * s;
    for (const side of [-1, 1]) {
      const [ax, az] = at(u, side * 1.2 * s), [bx, bz] = at(u, side * 2.6 * s);
      v.box(ax, 0.6 * s, az, 0.35 * s, 2.4 * s, 0.35 * s, BONE[0], { ry, rx: side * 0.5 });
      v.box(bx, 0, bz, 0.35 * s, 1.6 * s, 0.35 * s, BONE[1], { ry, rx: side * 0.9 });
    }
  }
  const [hx, hz] = at(L / 2 + 1.6 * s, 0);
  v.box(hx, 0, hz, 2.4 * s, 1.6 * s, 2 * s, BONE[0], { ry });
  const [jx, jz] = at(L / 2 + 3.4 * s, 0);
  v.box(jx, 0, jz, 2 * s, 1 * s, 1.3 * s, BONE[1], { ry });
  for (const side of [-1, 1]) {
    const [ex, ez] = at(L / 2 + 1.8 * s, side * 0.6 * s);
    v.box(ex, 0.8 * s, ez, 0.5 * s, 0.5 * s, 0.1, '#2a2a2a', { ry });
    if (horns) {
      const [kx, kz] = at(L / 2 + 1.2 * s, side * 1.8 * s);
      v.box(kx, 1.2 * s, kz, 0.5 * s, 0.5 * s, 2.2 * s, '#e8dcc0', { ry, rx: side * 0.6 });
    }
  }
  for (let i = 0; i < 4; i++) {
    const [lx, lz] = at(-L / 4 + rand() * L / 2, (rand() < 0.5 ? -1 : 1) * (3.5 + rand() * 1.5) * s);
    v.box(lx, 0, lz, 3 * s, 0.45 * s, 0.45 * s, BONE[i % 2], { ry: rand() * 3 });
  }
}

// ---------------------------------------------------------------- lamps

// A lamp post: a stone foot, a wooden post with brass bands, two curled iron arms each hanging a
// lantern of coloured glass in a brass frame.
function lampPost(v, glow, x, z, rand) {
  v.box(x, 0, z, 2.2, 0.8, 2.2, STONE[2]);
  v.box(x, 0.8, z, 1, 11, 1, '#7a4a26');
  for (const y of [3, 7, 10.5]) v.box(x, y, z, 1.2, 0.4, 1.2, '#c8962a');
  v.box(x, 11.8, z, 1.4, 0.6, 1.4, '#5a3418');
  const colors = [['#ff9a2a', '#ffd04a'], ['#6a8aff', '#c07aff']];
  for (const [side, [a, b]] of [[-1, colors[0]], [1, colors[1]]]) {
    v.box(x + side * 1.4, 10.4, z, 2.4, 0.3, 0.3, '#2a2a30');
    v.box(x + side * 2.6, 10.4, z, 0.3, 1.2, 0.3, '#2a2a30');
    v.box(x + side * 2.6, 9.3, z, 0.15, 1.1, 0.15, '#2a2a30');
    v.box(x + side * 2.6, 9, z, 1.5, 0.3, 1.5, '#c8962a');
    glow.box(x + side * 2.6, 7.1, z, 1.3, 1.9, 1.3, a);
    glow.box(x + side * 2.6, 7.6, z, 1.36, 0.6, 1.36, b);
    addLamp(x + side * 2.6, 8.05, z, a);
    v.box(x + side * 2.6, 6.8, z, 1.5, 0.3, 1.5, '#c8962a');
    v.box(x + side * 2.6, 6.4, z, 0.4, 0.4, 0.4, '#c8962a');
  }
}

// ---------------------------------------------------------------- buildings (each facing +z)

// A mud-brick house: a wide lower storey and a smaller upper one at the back, flat roofs with a low
// parapet, wooden beams poking out under each roof, small windows in wooden frames, a wooden door,
// red cloths hanging beside the windows, a rug on the lower roof, steps up the side, and a low mud
// wall round the yard with a gap in front.
function buildAdobe(rand) {
  const v = new Voxels();
  const W = 22, D = 14, H1 = 9, W2 = 13, D2 = 9, H2 = 7;
  const block = (cx, y, cz, w, h, d) => {
    v.box(cx, y, cz, w, h, d, MUD[0]);
    for (let i = 0; i < Math.round(w * h / 10); i++) {
      const side = Math.floor(rand() * 2), a = (rand() - 0.5) * (w - 1);
      v.box(cx + a, y + rand() * (h - 1), cz + (side ? d / 2 : -d / 2), 1.4, 0.6, 0.1, pick(rand, MUD));
    }
    for (const sz of [-1, 1]) v.box(cx, y + h, cz + sz * (d / 2 - 0.3), w, 0.9, 0.6, MUD[1]);
    for (const sx of [-1, 1]) v.box(cx + sx * (w / 2 - 0.3), y + h, cz, 0.6, 0.9, d, MUD[1]);
    for (let i = 0; i < Math.floor(w / 3); i++) v.box(cx - w / 2 + 1.5 + i * 3, y + h - 1.4, cz + d / 2 + 0.6, 0.6, 0.6, 1.4, '#6a4428');
  };
  block(0, 0, 0, W, H1, D);
  block(-2, H1, -D / 2 + D2 / 2 + 0.5, W2, H2, D2);
  const win = (cx, y, cz) => {
    v.box(cx, y, cz, 2, 2.2, 0.3, '#7a4a26');
    v.box(cx, y + 0.3, cz + 0.05, 1.4, 1.6, 0.3, '#2a1a10');
    v.box(cx, y + 0.3, cz + 0.12, 0.2, 1.6, 0.3, '#7a4a26');
  };
  for (const wx of [-7, 6]) win(wx, 4.5, D / 2);
  for (const wx of [-5, 1]) win(wx, H1 + 3, -D / 2 + D2 + 0.5);
  v.box(-1, 0, D / 2 + 0.05, 3, 5.5, 0.3, '#8a5228');
  v.box(-1, 5.5, D / 2 + 0.1, 3.6, 0.5, 0.4, '#5a3418');
  for (const [cx, y] of [[-9, 3.6], [-4.8, 3.6], [8.2, 3.6], [-7, H1 + 2.2]]) v.box(cx, y, D / 2 + 0.3, 0.6, 2.6, 0.1, RED);
  v.box(-7, H1 + 2.2, -D / 2 + D2 + 0.8, 0.6, 2.6, 0.1, RED);
  // a rug on the lower roof
  v.box(6, H1 + 0.05, 3.5, 6, 0.15, 4, '#3a6ad8');
  v.box(6, H1 + 0.1, 3.5, 5, 0.15, 3, '#e84a3a');
  v.box(6, H1 + 0.15, 3.5, 2.5, 0.15, 1.5, GOLD);
  // steps up the side
  for (let k = 0; k < 9; k++) v.box(W / 2 + 1.5, 0, D / 2 - 1 - k * 1.3, 3, (k + 1) * 1, 1.3, MUD[2]);
  // the yard wall
  const wall = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az);
    v.box((ax + bx) / 2, 0, (az + bz) / 2, Math.abs(bx - ax) > 0.1 ? len : 1.2, 2.4, Math.abs(bz - az) > 0.1 ? len : 1.2, MUD[2]);
    v.box((ax + bx) / 2, 2.4, (az + bz) / 2, Math.abs(bx - ax) > 0.1 ? len + 0.4 : 1.6, 0.4, Math.abs(bz - az) > 0.1 ? len + 0.4 : 1.6, MUD[1]);
  };
  const YX = W / 2 + 6, YZ = D / 2 + 10;
  wall(-YX, -D / 2, -YX, YZ);
  wall(YX, -D / 2, YX, YZ);
  wall(-YX, YZ, -4, YZ);
  wall(4, YZ, YX, YZ);
  v.box(-8, 0, YZ - 4, 3.5, 1.2, 1.4, '#8a5228');
  v.box(9, 0, YZ - 3, 1.6, 1.4, 1.6, '#c87a4a');
  v.box(9, 1.4, YZ - 3, 1, 0.6, 1, '#c87a4a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A round hut: a ring of mud wall, a dark doorway, and a cone of thatch with a point on top.
function buildHut(rand) {
  const v = new Voxels();
  const R = 5, N = 14;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    if (Math.abs(a - Math.PI / 2) < 0.3) continue;
    v.box(Math.cos(a) * R, 0, Math.sin(a) * R, 2.5, 5, 1, pick(rand, MUD), { ry: -a + Math.PI / 2 });
  }
  v.box(0, 0, R - 0.2, 2, 3.6, 0.4, '#3a2418');
  v.box(0, 3.6, R, 2.6, 1.4, 1, MUD[0]);
  v.box(0, 0, 0, R * 2 - 0.5, 0.2, R * 2 - 0.5, '#c89060');
  for (let k = 0; k < 7; k++) {
    const r = (R + 1.6) * (1 - k / 7), n = Math.max(4, Math.round(r * 2.6));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      v.box(Math.cos(a) * r * 0.8, 5 + k * 1.1, Math.sin(a) * r * 0.8, r * 0.75, 1.2, r * 0.75, pick(rand, ['#d8a848', '#c89838', '#e4b858']), { ry: -a });
    }
  }
  v.box(0, 12.6, 0, 0.6, 1.4, 0.6, '#8a6a2a');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A black jackal lying on a carved plinth, ears up, gold collar and eyes.
function buildJackal(rand) {
  const v = new Voxels();
  v.box(0, 0, 0, 14, 3, 8, STONE[0]);
  v.box(0, 3, 0, 14.4, 0.5, 8.4, STONE[3]);
  for (const [nx, nz, w] of [[0, 1, 13], [0, -1, 13], [1, 0, 7], [-1, 0, 7]]) glyphs(v, nx * 7.02, nz * 4.02, nx, nz, 0.6, 2.8, w, rand);
  for (let k = 0; k < 3; k++) v.box(0, 0, 4 + 1 + k * 1.2, 6, 2.4 - k * 0.8, 1.2, STONE[2]);
  const B = '#1e1e26', B2 = '#2a2a34';
  v.box(-1, 3.5, 0, 8, 2.6, 3.6, B);
  for (const sz of [-1, 1]) v.box(3.6, 3.5, sz * 1.2, 4, 1, 1.1, B2);
  for (const sz of [-1, 1]) v.box(-4, 3.5, sz * 1.4, 2.6, 1.6, 1.2, B2);
  v.box(-5.4, 4.2, 0, 3, 0.8, 0.8, B2, { rz: -0.2 });
  v.box(3, 5.6, 0, 2.2, 3.4, 2.4, B);
  v.box(3.4, 8.6, 0, 2.8, 2.2, 2.2, B);
  v.box(5.6, 8.7, 0, 2.2, 1.2, 1.3, B2);
  for (const sz of [-1, 1]) v.box(3, 10.8, sz * 0.7, 0.7, 2.2, 0.6, B);
  v.box(3, 7, 0, 2.5, 0.5, 2.7, GOLD);
  for (const sz of [-1, 1]) v.box(4.8, 9.6, sz * 1.12, 0.6, 0.3, 0.05, GOLD);
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A stepped pyramid of sandstone blocks with a gold cap.
function buildPyramid(rand, W, n) {
  const v = new Voxels();
  const step = 1.6;
  for (let k = 0; k < n; k++) {
    const w = W * (1 - k / n);
    v.box(0, k * step, 0, w, step, w, pick(rand, STONE));
    const blocks = Math.round(w / 2.5);
    for (let i = 0; i < blocks; i++) {
      const a = -w / 2 + (i + 0.5) * (w / blocks), c = pick(rand, ['#e4b060', '#f8d68a', '#d8a456', '#f0c470']);
      if (rand() < 0.5) v.box(a, k * step + 0.1, w / 2, w / blocks - 0.3, step - 0.2, 0.15, c);
      if (rand() < 0.5) v.box(a, k * step + 0.1, -w / 2, w / blocks - 0.3, step - 0.2, 0.15, c);
      if (rand() < 0.5) v.box(w / 2, k * step + 0.1, a, 0.15, step - 0.2, w / blocks - 0.3, c);
      if (rand() < 0.5) v.box(-w / 2, k * step + 0.1, a, 0.15, step - 0.2, w / blocks - 0.3, c);
    }
  }
  const top = n * step, cw = W / n + 0.6;
  v.box(0, top - step, 0, cw + 0.4, step, cw + 0.4, GOLD);
  v.box(0, top, 0, cw * 0.6, 1.2, cw * 0.6, GOLD);
  // a dark doorway at the foot of the front
  v.box(0, 0, W / 2 - 0.4, 4, 5, 2, '#3a2814');
  v.box(0, 5, W / 2 + 0.2, 5.4, 0.8, 1.2, STONE[3]);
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
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.9, 3.6, 0.9, '#8a5228', { ry });
  }
  for (const y of [1.2, 2.7]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.55, 0.4, '#a8683a', { ry });
}

function paddock(v, p) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, '#fff2b8');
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

export function buildNorthAfrica(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(6606);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 26, x1: 88, z0: Z(452), z1: Z(390) };
  const POND = { x: 62, z: Z(70), rx: 17, rz: 12 };
  const free = (x, z, r) => Math.abs(x) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 4 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.setScalar(s);
    scene.add(obj);
    return obj;
  };

  // the sand, with paler and deeper patches like the ripples of dunes
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, SAND);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 60; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 3 + rand() * 6, rand() < 0.5 ? '#fff07a' : '#f6d23a', { ry: rand() });
  }

  // the path of sandstone tiles, two to a row, split at a different place each row
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) stud.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, TILE));
    z -= depth;
  }

  // lamp posts down the path, on alternating sides
  for (let d = 30, i = 0; d < zone.depth - 10; d += 44, i++) {
    const x = (i % 2 ? 1 : -1) * 11;
    lampPost(stud, glow, x, Z(d), rand);
    physics.addCircle(x, Z(d), 0.9);
    take(x, Z(d), 4);
  }

  // the oasis
  {
    const { x, z, rx, rz } = POND;
    for (let dz = -rz - 2; dz <= rz + 2; dz += 1.2) {
      const half = (rx + 2) * Math.sqrt(Math.max(0, 1 - (dz / (rz + 2)) ** 2));
      if (half > 0.6) stud.box(x, 0, z + dz, half * 2, 0.12, 1.25, '#f8e8a8');
    }
    for (let dz = -rz; dz <= rz; dz += 1.2) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2));
      if (half < 0.6) continue;
      stud.box(x, 0, z + dz, half * 2, 0.16, 1.25, '#7ad8f8');
      stud.box(x, 0, z + dz, Math.max(0, half * 2 - 5), 0.17, 1.25, '#3ab0ec');
    }
    for (let i = 0; i < 8; i++) flat.box(x + (rand() - 0.5) * rx * 1.2, 0.2, z + (rand() - 0.5) * rz * 1.2, 1.8, 0.08, 1.8, pick(rand, ['#3ab83a', '#4cc846']), { ry: rand() * 3 });
    for (let i = 0; i < 10; i++) {
      const a = rand() * Math.PI * 2, px = x + Math.cos(a) * (rx - 1), pz = z + Math.sin(a) * (rz - 1), h = 2 + rand() * 2;
      stud.box(px, 0, pz, 0.25, h, 0.25, '#5ab83a');
      stud.box(px, h, pz, 0.45, 1, 0.45, '#7a4a22');
    }
    // the bench and a little wooden landing
    stud.box(x - 4, 0, z + rz + 3, 6, 1.4, 1.6, '#8a5228');
    stud.box(x - 4, 1.4, z + rz + 3, 6.4, 0.4, 2, '#a8683a');
    stud.box(x + 6, 0.1, z + rz - 1, 3.5, 0.4, 5, '#a8683a', { ry: 0.3 });
    // big palms (a palm is ~13.5s tall, its fronds ~7s long)
    for (const [px, pz, s, lean] of [[x - rx - 3, z - 4, 2.6, Math.PI], [x + rx + 2, z + 3, 2.9, 0], [x - 6, z - rz - 3, 2.4, -Math.PI / 2], [x + 8, z - rz - 2, 2.7, -1.2]]) {
      palm(stud, px, pz, s, rand, lean);
      physics.addCircle(px, pz, 0.75 * s);
    }
    take(x, z, rx + 10);
  }

  // obelisks and broken pillars, each a scaled group (an obelisk of height h is h + 4.4 tall at 1x)
  for (const [x, d, h, s] of [[122, 110, 30, 2.2], [-24, 268, 18, 1.8], [24, 268, 18, 1.8], [-34, 505, 22, 2], [34, 505, 22, 2]]) {
    place(buildStone(obelisk, h, rand), x, Z(d), 0, s);
    physics.addBox(x - 2.5 * s, x + 2.5 * s, Z(d) - 2.5 * s, Z(d) + 2.5 * s);
    take(x, Z(d), 6 * s);
  }
  for (const [x, d, h, s] of [[-46, 52, 8, 2], [104, 236, 5, 2.2], [-128, 420, 7, 2], [118, 620, 6, 2]]) {
    place(buildStone(brokenPillar, h, rand), x, Z(d), 0, s);
    physics.addCircle(x, Z(d), 1.7 * s);
    take(x, Z(d), 6 * s);
  }

  // mud-brick houses, facing the path (big: ~17s tall, so ~37-42 here)
  for (const [x, d, s] of [[-126, 150, 2.3], [-128, 330, 2.5], [126, 300, 2.2]]) {
    const ry = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    place(buildAdobe(rand), x, Z(d), ry, s);
    const hw = 7 * s, hd = 11 * s, off = x < 0 ? -1 : 1;
    physics.addBox(x - hw, x + hw, Z(d) - hd, Z(d) + hd);
    take(x - off * 4 * s, Z(d), 20 * s);
  }

  // the jackal on its plinth (big: ~31 tall)
  const JS = 2.4, JX = -50;
  place(buildJackal(rand), JX, Z(206), Math.PI / 2, JS);
  physics.addBox(JX - 4.4 * JS, JX + 4.4 * JS, Z(206) - 7.3 * JS, Z(206) + 7.3 * JS);
  take(JX, Z(206), 9 * JS);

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

  // the pyramids
  // (each layer is 1.6 high: the great one ~72 tall, the smaller ~43; both well inside the walls)
  for (const [x, d, W, n] of [[96, 575, 104, 44], [-96, 600, 72, 26]]) {
    place(buildPyramid(rand, W, n), x, Z(d), 0, 1);
    physics.addBox(x - W / 2, x + W / 2, Z(d) - W / 2, Z(d) + W / 2);
    take(x, Z(d), W * 0.7);
  }

  // round huts (~28 tall) under acacias at the far end
  const HS = 2;
  for (const [x, d] of [[-120, 660], [-30, 662], [-130, 520], [128, 662]]) {
    place(buildHut(rand), x, Z(d), rand() * 6, HS);
    physics.addCircle(x, Z(d), 5.4 * HS);
    take(x, Z(d), 8 * HS);
  }
  // (an acacia is ~10.7s tall with a flat crown ~10s across)
  for (const [x, d, s] of [[-75, 660, 2.6], [-125, 470, 2.4], [60, 655, 2.4], [128, 400, 2]]) {
    if (!free(x, Z(d), 2)) continue;
    acacia(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.6 * s);
    take(x, Z(d), 8 * s);
  }

  // skeletons in the sand
  for (const [x, d, ry, s, horns] of [[44, 150, 0.6, 1.5, true], [-70, 268, 2.2, 1.6, false], [-30, 460, -0.4, 1.3, true], [118, 492, 1.4, 1.4, true]]) {
    skeleton(stud, x, Z(d), ry, s, rand, horns);
    take(x, Z(d), 9 * s);
  }

  // palms, cacti, dry bushes, rocks scattered over the rest
  // big palms (~30-40 tall, fronds reaching ~22 out): kept far enough from the path and the walls
  for (let n = 0, tries = 0; n < 16 && tries < 400; tries++) {
    const x = (rand() * 2 - 1) * (HX - 24), z = Z(26 + rand() * (zone.depth - 52));
    if (!free(x, z, 14)) continue;
    n++;
    const s = 2.2 + rand() * 0.8;
    palm(stud, x, z, s, rand);
    physics.addCircle(x, z, 0.75 * s);
    take(x, z, 12);
  }
  for (let n = 0, tries = 0; n < 18 && tries < 300; tries++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(10 + rand() * (zone.depth - 20));
    if (!free(x, z, 5)) continue;
    n++;
    const s = 1.6 + rand() * 1;
    cactus(stud, x, z, s, rand);
    physics.addCircle(x, z, 0.85 * s);
    take(x, z, 5);
  }
  for (let n = 0, tries = 0; n < 60 && tries < 800; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1.5)) continue;
    n++;
    if (rand() < 0.55) dryBush(stud, x, z, rand);
    else stud.box(x, 0, z, 1.4 + rand() * 2, 0.6 + rand() * 1.2, 1.2 + rand() * 1.6, pick(rand, ['#e8b868', '#d8a456', '#c89048']), { ry: rand() * 3 });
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
    // the paddock's guard: a desert traveller asleep in its back corner, under the flag of Egypt
    guard: { x: 80, z: Z(445), facing: Math.PI / 2, country: 'egypt', costume: 'desert' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
