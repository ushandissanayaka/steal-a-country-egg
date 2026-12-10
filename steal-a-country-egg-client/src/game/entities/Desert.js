// Stage 2, the Desert Zone, as in the reference video: sand-coloured ground, a canal across the start
// of the zone with an orange brick bridge over it in the middle lane, and past it an Egyptian temple
// on one side (an orange sandstone hall behind a portico of cream columns banded in turquoise, a frieze
// of glyph tiles, a dark doorway up a flight of steps, turquoise urns) and a big stepped pyramid of
// orange bricks on the other, with a paved square before it. Between and around them stand stone
// obelisks with glyph tiles and gilded tips, blocky palm trees, saguaro and barrel cacti and sandstone
// boulders, and framed glyph tiles hang along both walls. All of it is blocks, baked into a few meshes.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { WORLD, canalZ, inCanal } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { buildCanal, buildSheen } from './Zones.js';
import { V, C, Geo } from '../util/realistic.js';

const SAND = '#f3dca4';
const ORANGE = ['#e8843a', '#f0953f', '#dd7633', '#f2a24a'];
const CREAM = '#f7e6c2', CREAM_D = '#e9d2a4';
const TURQ = '#2fc6d8', TURQ_D = '#1fa2b8';
const RED = '#d2452a';

// Where things stand in the zone (zone 2 runs from z = -320 to -680; the canal is at about -385).
export const DESERT = {
  temple: { x: -88, z: -485, w: 40, d: 30, k: 1.6 }, // the hall's footprint before scaling by k (it faces the canal)
  pyramid: { x: 85, z: -575, base: 120, steps: 16, stepH: 4 },
  obelisks: [[-28, -438], [28, -438], [-28, -532], [8, -532], [-46, -615], [38, -650], [112, -455], [-120, -590]],
};

// ------------------------------------------------------------------ glyph tiles

// The four glyphs, side by side in one texture: a sun, waves, a scorpion and a spiral, red on sand
// inside a turquoise border.
let glyphTex = null;
function glyphTexture() {
  if (glyphTex) return glyphTex;
  const S = 128;
  const cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S;
  const g = cv.getContext('2d');
  for (let i = 0; i < 4; i++) {
    const ox = i * S;
    g.fillStyle = TURQ; g.fillRect(ox, 0, S, S);
    g.fillStyle = '#f9ecd0'; g.fillRect(ox + 12, 12, S - 24, S - 24);
    g.fillStyle = RED; g.strokeStyle = RED; g.lineWidth = 9; g.lineCap = 'square';
    const cx = ox + S / 2, cy = S / 2;
    if (i === 0) { // sun
      g.beginPath(); g.arc(cx, cy, 17, 0, Math.PI * 2); g.fill();
      for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * 26, cy + Math.sin(a) * 26); g.lineTo(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40); g.stroke(); }
    } else if (i === 1) { // waves
      for (let r = -1; r <= 1; r++) { g.beginPath(); for (let k = 0; k <= 6; k++) g.lineTo(ox + 26 + k * 13, cy + r * 22 + (k % 2 ? -8 : 8)); g.stroke(); }
    } else if (i === 2) { // scorpion
      g.fillRect(cx - 9, cy - 4, 18, 26);
      g.fillRect(cx - 6, cy - 20, 12, 16);
      g.fillRect(cx - 4, cy - 34, 8, 14); g.fillRect(cx - 4, cy - 38, 18, 7);
      for (const s of [-1, 1]) { g.fillRect(cx + s * 9 - (s < 0 ? 14 : 0), cy + 2, 14, 5); g.fillRect(cx + s * 9 - (s < 0 ? 14 : 0), cy + 12, 14, 5); g.fillRect(cx + s * 16 - (s < 0 ? 8 : 0), cy + 24, 8, 16); }
    } else { // spiral
      g.beginPath();
      for (let k = 0; k < 60; k++) { const a = k * 0.32, r = 3 + k * 0.62; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
      g.lineWidth = 7; g.stroke();
    }
  }
  glyphTex = new THREE.CanvasTexture(cv);
  glyphTex.colorSpace = THREE.SRGBColorSpace;
  glyphTex.anisotropy = 4;
  return glyphTex;
}

// A glyph tile: a flat square facing n, `size` across, centred on c; glyph = 0..3.
function tile(tiles, c, n, size, glyph) {
  const nn = n.clone().normalize();
  const right = Math.abs(nn.y) > 0.9 ? V(1, 0, 0) : V().crossVectors(V(0, 1, 0), nn).normalize();
  const up = V().crossVectors(nn, right);
  const h = size / 2, base = tiles.count, white = C('#ffffff');
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const p = c.clone().addScaledVector(right, sx * h).addScaledVector(up, sy * h);
    tiles.vert(p, nn, (glyph + (sx + 1) / 2) / 4, (sy + 1) / 2, white);
  }
  tiles.idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
}

const glyphTile = (...a) => tile(...a);

// ------------------------------------------------------------------ the bridge

// An arched bridge of orange bricks with low brick parapets and cream copings.
function buildBridge(vox, zone, physics) {
  const b = zone.bridge;
  const cz = canalZ(zone, b.x);
  const z0 = cz + b.span / 2;
  const slices = 18;
  const sliceD = b.span / slices;
  const heightAt = (z) => {
    const t = (z0 - z) / b.span;
    return t <= 0 || t >= 1 ? 0 : Math.sin(t * Math.PI) * b.rise;
  };
  for (let i = 0; i < slices; i++) {
    const za = z0 - i * sliceD, zb = za - sliceD;
    const ya = heightAt(za + 0.001), yb = heightAt(zb - 0.001);
    const y = (ya + yb) / 2, rx = Math.atan2(yb - ya, sliceD), zc = (za + zb) / 2;
    // the deck: two rows of bricks, offset row by row
    const off = i % 2 ? 1.6 : 0;
    for (let x = -b.width / 2 + 1.4 - off; x < b.width / 2 - 1.4; x += 3.2) {
      const x0 = Math.max(x, -b.width / 2 + 1.4), x1 = Math.min(x + 3.2, b.width / 2 - 1.4);
      if (x1 - x0 < 0.3) continue;
      vox.box(b.x + (x0 + x1) / 2, y - 0.5, zc, x1 - x0 - 0.12, 0.6, sliceD - 0.12, shade(ORANGE[(i + Math.round(x)) & 3], 0.95 + ((i * 7 + Math.round(x * 3)) % 5) * 0.03), { rx });
    }
    vox.box(b.x, y - 2.2, zc, b.width - 2, 1.7, sliceD + 0.05, '#c86a2c', { rx });
    // the parapets
    for (const s of [-1, 1]) {
      vox.box(b.x + s * (b.width / 2 - 0.7), y - 2.2, zc, 1.4, 3.8, sliceD + 0.05, shade(ORANGE[i & 3], 0.92), { rx });
      vox.box(b.x + s * (b.width / 2 - 0.7), y + 1.6, zc, 1.8, 0.5, sliceD + 0.1, i % 2 ? CREAM : CREAM_D, { rx });
    }
  }
  // posts at the four corners, with turquoise caps
  for (const s of [-1, 1]) for (const z of [z0 + 0.5, z0 - b.span - 0.5]) {
    vox.box(b.x + s * (b.width / 2 - 0.7), -0.5, z, 2.4, 4.6, 2.4, '#d9792f');
    vox.box(b.x + s * (b.width / 2 - 0.7), 4.1, z, 2.8, 0.6, 2.8, CREAM);
    vox.box(b.x + s * (b.width / 2 - 0.7), 4.7, z, 1.4, 1.2, 1.4, TURQ);
  }
  physics.addSurface(b.x - b.width / 2, b.x + b.width / 2, z0 - b.span, z0, (x, z) => heightAt(z));
  physics.addBox(b.x - b.width / 2 - 0.4, b.x - b.width / 2 + 1.4, z0 - b.span + 1, z0 - 1, b.rise + 3);
  physics.addBox(b.x + b.width / 2 - 1.4, b.x + b.width / 2 + 0.4, z0 - b.span + 1, z0 - 1, b.rise + 3);
}

// ------------------------------------------------------------------ the temple

function buildTemple(vox0, tiles, physics0, rand) {
  const { x: X, z: Z, w: W, d: D, k: K } = DESERT.temple;
  // everything below is laid out at its original size; these scale it up about (X, Z)
  const sx = (x) => X + (x - X) * K, sz = (z) => Z + (z - Z) * K;
  const vox = { box: (x, y, z, w, h, d, c, o) => vox0.box(sx(x), y * K, sz(z), w * K, h * K, d * K, c, o) };
  const physics = {
    addSurface: (a, b, c, d, h) => physics0.addSurface(sx(a), sx(b), sz(c), sz(d), h * K),
    addBox: (a, b, c, d, top) => physics0.addBox(sx(a), sx(b), sz(c), sz(d), top === undefined ? undefined : top * K),
    addCircle: (x, z, r) => physics0.addCircle(sx(x), sz(z), r * K),
  };
  const tile = (t, c, n, size, g) => glyphTile(t, V(sx(c.x), c.y * K, sz(c.z)), n, size * K, g);
  const front = Z + D / 2;
  // a stepped platform under it all
  vox.box(X, 0, Z + 4, W + 14, 1.5, D + 20, '#e0a868');
  vox.box(X, 1.5, Z + 3, W + 8, 1.5, D + 16, '#ecba78');
  const base = 3;
  physics.addSurface(X - (W + 14) / 2, X + (W + 14) / 2, Z + 4 - (D + 20) / 2, Z + 4 + (D + 20) / 2, 1.5);
  physics.addSurface(X - (W + 8) / 2, X + (W + 8) / 2, Z + 3 - (D + 16) / 2, Z + 3 + (D + 16) / 2, 3);
  // the hall: orange sandstone, laid in courses of big blocks of slightly different shades
  const HH = 20;
  for (let y = 0; y < HH; y += 2.5) {
    const off = (y / 2.5) % 2 ? 2.5 : 0;
    for (const s of [-1, 1]) { // the side walls
      for (let z = Z - D / 2 - off; z < Z + D / 2; z += 5) {
        const z0 = Math.max(z, Z - D / 2), z1 = Math.min(z + 5, Z + D / 2);
        if (z1 - z0 < 0.3) continue;
        vox.box(X + s * (W / 2 - 0.6), base + y, (z0 + z1) / 2, 1.4, 2.42, z1 - z0 - 0.1, shade(ORANGE[Math.floor(rand() * 4)], 0.93 + rand() * 0.1));
      }
    }
    for (let x = X - W / 2 - off; x < X + W / 2; x += 5) { // the front wall, round the door
      const x0 = Math.max(x, X - W / 2), x1 = Math.min(x + 5, X + W / 2);
      if (x1 - x0 < 0.3) continue;
      if (Math.abs((x0 + x1) / 2 - X) < 6 && y < 13) continue;
      vox.box((x0 + x1) / 2, base + y, front - 0.6, x1 - x0 - 0.1, 2.42, 1.4, shade(ORANGE[Math.floor(rand() * 4)], 0.93 + rand() * 0.1));
    }
  }
  vox.box(X, base, Z - 0.6, W - 1, HH, D - 1.4, '#c9692c'); // the core (and the back wall)
  // the doorway: a dark opening with a cream frame and lintel
  vox.box(X, base, front - 1.2, 9.6, 13, 1.2, '#1a120c');
  for (const s of [-1, 1]) vox.box(X + s * 5.6, base, front - 0.2, 1.6, 13.4, 1.8, CREAM);
  vox.box(X, base + 13, front - 0.2, 13, 2, 2, CREAM);
  for (let i = -2; i <= 2; i++) tile(tiles, V(X + i * 2.4, base + 14, front + 0.82), V(0, 0, 1), 1.9, (i + 4) % 4);
  // the portico: four cream columns banded in turquoise, in front of the hall
  const PZ = front + 7;
  for (const cx of [-15, -8, 8, 15]) {
    const px = X + cx;
    vox.box(px, base, PZ, 3.4, 1.2, 3.4, CREAM_D);
    vox.box(px, base + 1.2, PZ, 2.6, 15.6, 2.6, CREAM);
    for (const by of [2.4, 13.2]) vox.box(px, base + by, PZ, 2.9, 0.9, 2.9, TURQ);
    vox.box(px, base + 16.8, PZ, 3.6, 1.2, 3.6, CREAM_D); // capital
    physics.addCircle(px, PZ, 1.6);
  }
  // the beam and roof over the portico and hall, with a frieze of glyph tiles on the beam
  vox.box(X, base + 18, PZ - 3.5, W + 2, 2.6, 9, CREAM);
  vox.box(X, base + HH, Z, W + 2, 1.4, D + 2, CREAM_D);
  vox.box(X, base + 20.6, (Z + PZ) / 2, W + 3, 1.4, D / 2 + 15, CREAM);
  for (let i = 0; i < 11; i++) tile(tiles, V(X - W / 2 + 2.5 + i * 3.5, base + 19.3, PZ + 1.03), V(0, 0, 1), 2.3, i % 4);
  // a stepped attic on the roof, with a turquoise sun disc
  vox.box(X, base + 22, Z, W - 10, 2.5, D - 10, '#e8843a');
  vox.box(X, base + 24.5, Z, W - 18, 1.5, D - 16, CREAM);
  vox.box(X, base + 26, Z + 2, 5, 5, 1.2, TURQ);
  vox.box(X, base + 27, Z + 2.2, 3, 3, 1.2, '#ffd34a');
  // steps up to the door
  for (let i = 0; i < 3; i++) {
    vox.box(X, 0, PZ + 5 - i * 1.4 + 1.5, 16 - i, base + 0.01 - (2 - i) * 1, 2.8, i % 2 ? '#e7b06e' : '#efbe80');
  }
  // turquoise urns either side of the steps
  for (const s of [-1, 1]) {
    const ux = X + s * 11, uz = PZ + 6;
    vox.box(ux, base, uz, 2.4, 0.6, 2.4, TURQ_D);
    vox.box(ux, base + 0.6, uz, 3.2, 2.6, 3.2, TURQ);
    vox.box(ux, base + 3.2, uz, 2, 1, 2, TURQ_D);
    vox.box(ux, base + 4.2, uz, 2.6, 0.5, 2.6, TURQ);
    physics.addCircle(ux, uz, 1.8);
  }
  // glyph tiles on the side walls
  for (const s of [-1, 1]) for (const tz of [Z - 8, Z + 4]) tile(tiles, V(X + s * (W / 2 + 0.12), base + 10, tz), V(s, 0, 0), 5, Math.floor(rand() * 4));
  physics.addBox(X - W / 2, X + W / 2, Z - D / 2, front);
}

// ------------------------------------------------------------------ the pyramid

function buildPyramid(vox, physics, rand) {
  const { x: X, z: Z, base: B, steps, stepH } = DESERT.pyramid;
  const inset = (B / 2 - 4) / steps;
  for (let i = 0; i < steps; i++) {
    const half = B / 2 - i * inset;
    const y = i * stepH;
    vox.box(X, y, Z, half * 2 - 1.2, stepH, half * 2 - 1.2, '#c9642a'); // the core of the step
    // a course of bricks round its edge (offset course by course), two shades with darker mortar showing
    const L = 4.6;
    for (const side of [0, 1, 2, 3]) {
      const along = side < 2 ? 'x' : 'z';
      const fixed = (side % 2 ? -1 : 1) * (half - 0.7);
      for (let a = -half - (i % 2 ? L / 2 : 0); a < half; a += L) {
        const a0 = Math.max(a, -half), a1 = Math.min(a + L, half);
        if (a1 - a0 < 0.4) continue;
        const color = shade(ORANGE[Math.floor(rand() * 4)], 0.9 + rand() * 0.14);
        if (along === 'x') vox.box(X + (a0 + a1) / 2, y, Z + fixed, a1 - a0 - 0.18, stepH - 0.18, 1.4, color);
        else vox.box(X + fixed, y, Z + (a0 + a1) / 2, 1.4, stepH - 0.18, a1 - a0 - 0.18, color);
      }
    }
    physics.addSurface(X - half, X + half, Z - half, Z + half, y + stepH);
  }
  // the capstone, gilded
  const top = steps * stepH;
  vox.box(X, top, Z, 6, 2, 6, '#ffcf3a');
  vox.box(X, top + 2, Z, 3.4, 1.6, 3.4, '#ffe27a');
  // a staircase straight up the middle of its south face to the top, between two cream balustrades.
  // It starts one step's width in front of the base and reaches each tier's top just as it meets that
  // tier's edge, so walking up it always stays above the tiers either side.
  const SW = 5;                                        // half its width
  const foot = Z + B / 2 + inset, head = Z + B / 2 - (steps - 1) * inset;
  const run = foot - head;
  const stairsAt = (z) => Math.max(0, Math.min(top, ((foot - z) / run) * top));
  const n = Math.ceil(top / 1.4);
  for (let i = 0; i < n; i++) {
    const z1 = foot - (i / n) * run, z0 = foot - ((i + 1) / n) * run, h = ((i + 1) / n) * top;
    vox.box(X, 0, (z0 + z1) / 2, SW * 2, h, z1 - z0 + 0.02, i % 2 ? '#f0c890' : '#e6b87c');
    vox.box(X, h - 0.12, z1 - 0.1, SW * 2 + 0.05, 0.14, 0.2, '#c8864a'); // the nosing of each step
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const z1 = foot - (i / 12) * run, z0 = foot - ((i + 1) / 12) * run, h = ((i + 1) / 12) * top;
      vox.box(X + s * (SW + 0.8), 0, (z0 + z1) / 2, 1.6, h + 1.6, z1 - z0 + 0.02, i % 2 ? CREAM : CREAM_D);
    }
    vox.box(X + s * (SW + 0.8), 0, foot - 0.5, 2.4, 3, 2.4, TURQ);           // posts at the foot of the stairs
    vox.box(X + s * (SW + 0.8), 3, foot - 0.5, 1.4, 1.4, 1.4, '#ffcf3a');
  }
  physics.addSurface(X - SW, X + SW, head, foot, (px, pz) => stairsAt(pz));
  for (const s of [-1, 1]) physics.addBox(X + s * (SW + 0.8) - 0.8, X + s * (SW + 0.8) + 0.8, head, foot, top + 2);
  // the paved square before it: pale stone flags
  for (let x = -30; x < 30; x += 6) {
    for (let z = 0; z < 30; z += 6) {
      vox.box(X + x + 3, 0, Z + B / 2 + 3 + z, 5.8, 0.18, 5.8, (x / 6 + z / 6) % 2 ? '#e6e1d6' : '#d6d0c2');
    }
  }
}

// ------------------------------------------------------------------ obelisks, palms, cacti, rocks

function obelisk(vox, tiles, physics, x, z, rand, H = 22) {
  vox.box(x, 0, z, 7, 1.6, 7, CREAM_D);
  vox.box(x, 1.6, z, 5.4, 2.4, 5.4, '#e0954a');
  vox.box(x, 4, z, 5.8, 0.7, 5.8, TURQ);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const w = 4.2 - i * 0.18;
    vox.box(x, 4.7 + i * (H / n), z, w, H / n + 0.02, w, shade(ORANGE[i & 3], 0.96 + (i % 2) * 0.05));
  }
  const top = 4.7 + H;
  vox.box(x, top, z, 3, 1.2, 3, '#ffcf3a');
  vox.box(x, top + 1.2, z, 2, 1.1, 2, '#ffd84a');
  vox.box(x, top + 2.3, z, 1, 1, 1, '#ffe88a');
  const glyph = Math.floor(rand() * 4);
  const wy = 4.7 + H * 0.35;
  const half = (4.2 - 0.18 * 2.8) / 2 + 0.06;
  for (const n2 of [V(0, 0, 1), V(0, 0, -1), V(1, 0, 0), V(-1, 0, 0)]) tile(tiles, V(x + n2.x * half, wy, z + n2.z * half), n2, 2.8, glyph);
  physics.addCircle(x, z, 3.2);
}

function palm(vox, physics, x, z, rand, s = 1) {
  const lean = rand() * Math.PI * 2, bend = 0.25 + rand() * 0.2;
  const segs = 14;
  let px = x, pz = z, y = 0;
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const w = (1.9 - t * 0.5) * s;
    vox.box(px, y, pz, w, 2.1 * s, w, i % 2 ? '#8a5a2c' : '#a06a36');
    vox.box(px, y + 1.7 * s, pz, w + 0.35, 0.4 * s, w + 0.35, '#6e4520');
    px += Math.cos(lean) * bend * t * 2.2 * s;
    pz += Math.sin(lean) * bend * t * 2.2 * s;
    y += 2.05 * s;
  }
  // the fronds: long strips going out and drooping, each in a few pieces
  const fronds = 7;
  for (let f = 0; f < fronds; f++) {
    const a = (f / fronds) * Math.PI * 2 + rand() * 0.3;
    const g = ['#3fb83a', '#4ccc3f', '#36a332'][f % 3];
    for (let k = 0; k < 4; k++) {
      const r = (1.6 + k * 2.1) * s;
      const drop = (k * k * 0.42 - 0.3) * s;
      vox.box(px + Math.cos(a) * r, y - drop, pz + Math.sin(a) * r, 2.6 * s, 0.45 * s, (1.6 - k * 0.22) * s, shade(g, 1 - k * 0.05), { ry: -a, rz: -0.25 * k });
    }
  }
  vox.box(px, y - 0.4 * s, pz, 2.2 * s, 1 * s, 2.2 * s, '#3aa836');
  for (let c = 0; c < 3; c++) {
    const a = c * 2.1 + rand();
    vox.box(px + Math.cos(a) * 0.9 * s, y - 1.4 * s, pz + Math.sin(a) * 0.9 * s, 0.9 * s, 0.9 * s, 0.9 * s, '#6a4a1e');
  }
  physics.addCircle(x, z, 1.1 * s);
}

function saguaro(vox, physics, x, z, rand, s = 1) {
  const H = (8 + rand() * 6) * s;
  const g = ['#3dbb4a', '#35a842', '#46c654'][Math.floor(rand() * 3)];
  const w = 2.4 * s;
  vox.box(x, 0, z, w, H, w, g);
  // pale ribs down its sides
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) vox.box(x + dx * (w / 2), 0.4, z + dz * (w / 2), dx ? 0.25 : 0.6, H - 0.8, dz ? 0.25 : 0.6, shade(g, 1.25));
  vox.box(x, H, z, w * 0.8, 0.6 * s, w * 0.8, shade(g, 1.1));
  const arms = 1 + Math.floor(rand() * 2);
  for (let i = 0; i < arms; i++) {
    const a = (i ? Math.PI : 0) + rand() * 0.8;
    const ax = Math.cos(a), az = Math.sin(a);
    const ay = H * (0.35 + rand() * 0.25), out = (2.4 + rand()) * s, up = (2.5 + rand() * 3) * s;
    vox.box(x + ax * out / 2, ay, z + az * out / 2, Math.abs(ax) * out + 1.6 * s, 1.6 * s, Math.abs(az) * out + 1.6 * s, g);
    vox.box(x + ax * out, ay, z + az * out, 1.7 * s, up, 1.7 * s, g);
    vox.box(x + ax * out, ay + up, z + az * out, 1.3 * s, 0.4 * s, 1.3 * s, shade(g, 1.1));
  }
  if (rand() < 0.5) vox.box(x, H + 0.6 * s, z, 1.1 * s, 0.8 * s, 1.1 * s, '#ff7fc8'); // a pink flower
  physics.addCircle(x, z, 1.4 * s);
}

function barrel(vox, x, z, rand, s = 1) {
  const g = rand() < 0.5 ? '#4cc65a' : '#5fd06a';
  vox.box(x, 0, z, 2.6 * s, 2.2 * s, 2.6 * s, g);
  vox.box(x, 2.2 * s, z, 2 * s, 0.6 * s, 2 * s, shade(g, 1.12));
  vox.box(x, 2.8 * s, z, 0.9 * s, 0.6 * s, 0.9 * s, rand() < 0.5 ? '#ff7fc8' : '#ffd34a');
}

function boulder(vox, x, z, rand, s = 1) {
  const c = ['#e4c48a', '#d6ae72', '#c99c62'];
  vox.box(x, 0, z, 4 * s, 2.4 * s, 3.4 * s, c[0], { ry: rand() * 3 });
  vox.box(x + 0.8 * s, 2.4 * s, z, 2.6 * s, 1.4 * s, 2.4 * s, c[1], { ry: rand() * 3 });
  vox.box(x - 1.6 * s, 0, z + 1.2 * s, 2 * s, 1.4 * s, 2 * s, c[2], { ry: rand() * 3 });
}

// ------------------------------------------------------------------ all of it

export function buildDesert(scene, physics, zone) {
  const rand = rng(4242);
  const vox = new Voxels();
  const tiles = new Geo();

  const rects = buildCanal(vox, zone, rand);
  buildBridge(vox, zone, physics);
  buildTemple(vox, tiles, physics, rand);
  buildPyramid(vox, physics, rand);
  for (const [x, z] of DESERT.obelisks) obelisk(vox, tiles, physics, x, z, rand, 20 + rand() * 6);

  const { temple: T, pyramid: P } = DESERT;
  // where nothing else may stand (and no egg may sit)
  const avoid = (x, z, pad = 0) => {
    if (Math.abs(x - T.x) < (T.w / 2 + 8) * T.k + pad && z > T.z - (T.d / 2 + 3) * T.k - pad && z < T.z + (T.d / 2 + 22) * T.k + pad) return true;
    if (Math.abs(x - P.x) < P.base / 2 + pad && z > P.z - P.base / 2 - pad && z < P.z + P.base / 2 + 32 + pad) return true;
    if (DESERT.obelisks.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 5 + pad)) return true;
    return Math.abs(x - zone.bridge.x) < zone.bridge.width / 2 + 2 + pad && Math.abs(z - canalZ(zone, zone.bridge.x)) < zone.bridge.span / 2 + 6 + pad;
  };
  const free = (x, z, pad) => !avoid(x, z, pad) && !inCanal(zone, x, z, pad) && Math.abs(x) > 10;

  // palms along the walls and the canal banks, cacti and boulders over the sand
  const H = WORLD.halfX;
  const placed = [];
  const spot = (pad, tries = 30, inner = 14) => {
    for (let i = 0; i < tries; i++) {
      const x = (rand() * 2 - 1) * (H - inner);
      const z = zone.maxZ - 8 - rand() * (zone.depth - 16);
      if (!free(x, z, pad) || placed.some(([px, pz]) => Math.hypot(px - x, pz - z) < pad * 2)) continue;
      placed.push([x, z]);
      return [x, z];
    }
    return null;
  };
  for (const s of [-1, 1]) {
    for (let z = zone.maxZ - 14; z > zone.minZ + 12; z -= 34 + rand() * 26) {
      const x = s * (H - 10 - rand() * 8);
      if (free(x, z, 5)) { palm(vox, physics, x, z, rand, 1.5 + rand() * 0.5); placed.push([x, z]); }
    }
  }
  for (const r of [[-60, 1], [-30, -1], [40, 1], [75, -1], [-95, -1], [105, 1]]) { // palms by the water
    const x = r[0], z = canalZ(zone, x) + r[1] * (zone.canal.width / 2 + 6);
    if (free(x, z, 3)) { palm(vox, physics, x, z, rand, 1.3 + rand() * 0.4); placed.push([x, z]); }
  }
  for (let i = 0; i < 26; i++) { const p = spot(4); if (p) saguaro(vox, physics, p[0], p[1], rand, 1.5 + rand() * 0.6); }
  for (let i = 0; i < 22; i++) { const p = spot(2.5); if (p) barrel(vox, p[0], p[1], rand, 0.8 + rand() * 0.5); }
  for (let i = 0; i < 14; i++) { const p = spot(3); if (p) boulder(vox, p[0], p[1], rand, 0.7 + rand() * 0.6); }
  for (let i = 0; i < 60; i++) { // tufts of dry grass
    const p = spot(1.2, 10, 6);
    if (!p) continue;
    for (let k = 0; k < 4; k++) vox.box(p[0] + (rand() - 0.5) * 1.4, 0, p[1] + (rand() - 0.5) * 1.4, 0.3, 1 + rand() * 1.2, 0.3, rand() < 0.5 ? '#b8b04a' : '#cfc25e', { rz: (rand() - 0.5) * 0.6 });
  }

  // framed glyph tiles along both walls
  for (const s of [-1, 1]) {
    for (let z = zone.maxZ - 30; z > zone.minZ + 20; z -= 42 + rand() * 18) {
      const y = 16 + rand() * 12, fx = s * (H - 0.3);
      vox.box(fx - s * 0.5, y - 4.6, z, 1.4, 9.2, 9.2, CREAM);
      vox.box(fx - s * 0.9, y - 3.9, z, 0.8, 7.8, 7.8, TURQ_D);
      tile(tiles, V(fx - s * 1.33, y, z), V(-s, 0, 0), 7.2, Math.floor(rand() * 4));
    }
  }

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  const tileMesh = new THREE.Mesh(tiles.build(), new THREE.MeshLambertMaterial({ map: glyphTexture() }));
  tileMesh.receiveShadow = true;
  scene.add(tileMesh);
  const sheen = buildSheen(rects);
  scene.add(sheen.mesh);

  return {
    avoid,
    update: sheen.update,
    inWater: (x, z) => inCanal(zone, x, z, 0) && !(Math.abs(x - zone.bridge.x) < zone.bridge.width / 2),
  };
}
