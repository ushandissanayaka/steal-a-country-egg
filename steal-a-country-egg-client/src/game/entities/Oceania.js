// Stage 8, Oceania, after the reference video: the Australian outback. Bright orange ground, studded
// like the rest of the world, with a path of orange tiles in mixed shades down the middle.
//  - tall spires of red and orange rock standing in clusters, stacked in rough ledges;
//  - long low red rock mountains along the walls; out of one a waterfall drops into a blue pool with
//    lily pads and reeds, a log ladder leaning on the rock and white stones round it;
//  - farm windmills: white lattice towers, a wheel of white blades turning in the wind and a red tail;
//  - orange pickup trucks (utes) with big black wheels and red crates in the back;
//  - boab trees with fat pale trunks under green crowns, palms on patches of white sand, a beach
//    umbrella and towel in the shade, kangaroos, spinifex tufts and red stones;
//  - the egg paddock: pale sand behind a wooden fence, its sign, and a lifeguard asleep in it;
//  - at the far end, a tall white lighthouse banded in red, with a dark railed gallery, a glass lamp
//    room that glows, and a red domed roof.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GROUND = '#ffb830';
const TILE = ['#f08a3a', '#f8a04a', '#e87830', '#ffc070', '#f49440'];
const SPIRE = ['#f07a30', '#e86a28', '#f88a3a', '#d85a24'];
const MESA = ['#e85030', '#d84428', '#f0603a', '#c83c24'];
const LEAF = ['#7ad84a', '#6ac83a', '#8ae25a', '#5ab83a'];

const lit = () => new THREE.MeshBasicMaterial({ vertexColors: true });

// ---------------------------------------------------------------- rocks

// A rock spire: rough ledges of red-orange stone stacked up, each a little smaller and a little off
// centre, the faces chipped with darker and lighter blocks.
function spire(v, x, z, h, w, rand) {
  let px = x, pz = z;
  const step = Math.max(1.6, h / 24);
  for (let y = 0; y < h; y += step) {
    const t = y / h, ww = w * (1 - t * 0.7) * (0.9 + rand() * 0.2);
    px += (rand() - 0.5) * 0.5; pz += (rand() - 0.5) * 0.5;
    v.box(px, y, pz, ww, step + 0.1, ww * (0.85 + rand() * 0.25), pick(rand, SPIRE), { ry: rand() * 0.6 });
    if (rand() < 0.6) v.box(px + (rand() - 0.5) * ww * 0.8, y + 0.3, pz + ww * 0.45, ww * 0.4, 1, 0.4, pick(rand, ['#c84e20', '#ffa050']));
  }
}

// A long red rock mountain: heaped slabs of red stone, high in the middle and falling away at the
// ends, with a flat top. Built along x from x0 to x1 at z, d deep, h high.
function mesa(v, x0, x1, z, d, h, rand) {
  const L = x1 - x0;
  for (let i = 0; i < L / 3; i++) {
    const t = (i + 0.5) / (L / 3), x = x0 + t * L;
    const hh = h * (0.55 + 0.45 * Math.sin(Math.PI * t)) * (0.85 + rand() * 0.3);
    const step = Math.max(2, h / 14);
    for (let y = 0; y < hh; y += step) {
      const dd = d * (1 - (y / hh) * 0.35);
      v.box(x + (rand() - 0.5) * 1.5, y, z + (rand() - 0.5) * 2, 3.6 + rand() * 1.5, step + 0.1, dd, pick(rand, MESA), { ry: (rand() - 0.5) * 0.2 });
    }
    if (rand() < 0.3) v.box(x, hh, z, 2, 1, d * 0.4, '#f07a40');
  }
}

// ---------------------------------------------------------------- plants and creatures

// A boab: a fat pale trunk swelling out in the middle, a few short stubby branches, a green crown.
function boab(v, x, z, s, rand) {
  const B = ['#e8dcd0', '#d8ccc0', '#f0e6da'];
  for (let k = 0; k < 7; k++) {
    const w = (3 + Math.sin((k / 6) * Math.PI) * 2.2) * s;
    v.box(x, k * 1.3 * s, z, w, 1.35 * s, w * 0.9, B[k % 3], { ry: k * 0.2 });
  }
  const top = 9 * s;
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand();
    v.box(x + Math.cos(a) * 2 * s, top - 0.5 * s, z + Math.sin(a) * 2 * s, 3.4 * s, 0.9 * s, 0.9 * s, B[1], { ry: -a, rz: 0.5 });
  }
  for (let k = 0; k < 34; k++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 6.5 * s, w = (2.2 + rand() * 1.6) * s;
    v.box(x + Math.cos(a) * r, top + 1 * s + rand() * 2.6 * s, z + Math.sin(a) * r, w, w * 0.85, w, pick(rand, LEAF), { ry: rand() });
  }
}

// A palm leaning out of a patch of white sand.
function palm(v, x, z, s, rand) {
  v.box(x, 0, z, 9 * s, 0.15, 7 * s, '#fff2d8', { ry: rand() });
  const lean = rand() * Math.PI * 2;
  let px = x, pz = z, y = 0;
  for (let k = 0; k < 7; k++) {
    const off = 0.12 * k * k * s;
    const nx = x + Math.cos(lean) * off, nz = z + Math.sin(lean) * off;
    v.box((px + nx) / 2, y, (pz + nz) / 2, 1.2 * s, 1.6 * s, 1.2 * s, k % 2 ? '#8a5a32' : '#a06a3a');
    px = nx; pz = nz; y += 1.6 * s;
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand() * 0.3, len = 5 * s;
    for (let k = 0; k < 2; k++) {
      const r = (k + 0.5) * len / 2;
      v.box(px + Math.cos(a) * r, y + 0.4 * s - k * 1.2 * s, pz + Math.sin(a) * r, len / 2 + 0.3, 0.3 * s, 1.3 * s, pick(rand, LEAF), { ry: -a, rz: -(0.15 + k * 0.6) });
    }
  }
}

function spinifex(v, x, z, rand) {
  for (let i = 0; i < 7; i++) {
    const a = rand() * Math.PI * 2;
    v.box(x + Math.cos(a) * 0.4, 0, z + Math.sin(a) * 0.4, 0.2, 1 + rand() * 1.2, 0.2, pick(rand, ['#e8d860', '#c8c850', '#f0e070']), { rz: Math.cos(a) * 0.5, rx: -Math.sin(a) * 0.5 });
  }
}

// A kangaroo sitting up (facing +z): big hind legs and feet, a thick tail, a small head with long ears.
function kangaroo(v, x, z, ry, s) {
  const K = '#c8783a', K2 = '#b86a30', c = Math.cos(ry), sn = Math.sin(ry);
  const at = (lx, lz) => [x + c * lx + sn * lz, z - sn * lx + c * lz];
  const box = (lx, y, lz, w, h, d, col, rx = 0) => { const [px, pz] = at(lx * s, lz * s); v.box(px, y * s, pz, w * s, h * s, d * s, col, { ry, rx }); };
  for (const sx of [-0.6, 0.6]) { box(sx, 0, 0.6, 0.6, 0.4, 2.2, K2); box(sx, 0.3, 0, 0.8, 1.6, 1.4, K); }
  box(0, 1.4, 0, 1.6, 2.6, 1.4, K, -0.25);
  box(0, 1.8, 0.5, 1, 1.6, 0.3, '#f0c898', -0.25);
  box(0, 3.8, 0.6, 1, 1, 1.4, K);
  for (const sx of [-0.3, 0.3]) box(sx, 4.8, 0.3, 0.3, 1, 0.3, K2);
  box(0, 4.2, 1.3, 0.5, 0.4, 0.1, '#2a1a10');
  box(0, 0.2, -1.8, 0.7, 0.6, 2.6, K2, 0.3);
  for (const sx of [-0.45, 0.45]) box(sx, 2.6, 0.9, 0.3, 0.9, 0.3, K, 0.5);
}

// ---------------------------------------------------------------- machines and buildings

// A farm windmill: a white lattice tower of four legs drawing in, braced across, a little platform,
// and on top a group holding the wheel of blades (it turns) and the red tail vane.
function buildWindmill(rand) {
  const v = new Voxels(), wheel = new Voxels();
  const H = 22, B = 3.4, T = 0.8, W = '#f2f2f0';
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const lean = Math.atan2(B - T, H);
    v.box(sx * (B + T) / 2, 0, sz * (B + T) / 2, 0.35, H + 0.4, 0.35, W, { rz: sx * lean, rx: -sz * lean });
  }
  for (let y = 3; y < H; y += 4) {
    const r = B - (B - T) * (y / H);
    for (const sz of [-1, 1]) v.box(0, y, sz * r, r * 2, 0.2, 0.2, W);
    for (const sx of [-1, 1]) v.box(sx * r, y, 0, 0.2, 0.2, r * 2, W);
    for (const sz of [-1, 1]) v.box(0, y + 1.6, sz * r, r * 2.3, 0.15, 0.15, '#dcdcda', { rz: 0.8 });
  }
  v.box(0, H, 0, 2.4, 0.3, 2.4, '#c8c8c4');
  v.box(0, H + 0.3, 0, 0.8, 1.6, 0.8, '#d8d8d4');
  v.box(0, H + 1.4, -1.5, 0.3, 0.3, 4, '#c8c8c4');
  v.box(0, H + 0.4, -3.6, 0.15, 2.4, 3, '#e0302a');
  const N = 16;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    wheel.box(Math.cos(a) * 2.6, Math.sin(a) * 2.6 - 0.5, 0, 0.9, 3.6, 0.12, W, { rz: a - Math.PI / 2, ry: 0.3 });
  }
  wheel.box(0, -0.6, 0, 1, 1, 0.5, '#c8c8c4');
  const g = new THREE.Group();
  g.add(v.mesh());
  const w = new THREE.Group();
  w.add(wheel.mesh({ castShadow: true }));
  w.position.set(0, H + 1.6, 0.6);
  g.add(w);
  g.userData.wheel = w;
  return g;
}

// An orange pickup truck (nose at +z): a cab with windows, a tray with red crates in it, four big
// black wheels with grey hubs, lights and a bull bar.
function buildUte(rand) {
  const v = new Voxels();
  const O = '#e8702a', O2 = '#d8602a';
  v.box(0, 1.3, 0, 5.6, 2, 12, O);
  v.box(0, 3.3, 1.2, 5.4, 2.6, 4, O2);
  v.box(0, 3.6, 3.25, 4.6, 1.8, 0.1, '#a8d8f0');
  for (const sx of [-1, 1]) v.box(sx * 2.72, 3.7, 1.2, 0.1, 1.5, 3, '#a8d8f0');
  v.box(0, 5.9, 1.2, 5.6, 0.3, 4.2, O);
  for (const sx of [-1, 1]) {
    v.box(sx * 2.7, 3.3, -3.5, 0.3, 1.2, 5, O);
    v.box(sx * 1.9, 2.2, 6.05, 1, 0.7, 0.1, '#fff6c8');
    for (const sz of [-1, 1]) {
      v.box(sx * 2.7, 0, sz * 3.8, 1.4, 2.8, 2.8, '#1e1e22');
      v.box(sx * 3.42, 0.9, sz * 3.8, 0.1, 1, 1, '#c8c8d0');
    }
  }
  v.box(0, 3.3, -6, 5.6, 1.2, 0.3, O);
  v.box(0, 1, 6.2, 5.2, 1.6, 0.4, '#3a3a40');
  v.box(-1, 3.3, -3, 2, 1.6, 2, '#d8302a');
  v.box(1.2, 3.3, -4.4, 1.8, 1.2, 1.8, '#c8282a');
  v.box(1, 3.3, -2, 1.4, 0.8, 1.4, '#8a5a32');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A ring of blocks round (0, y, 0): n sides at radius r, h high, t thick.
function ring(v, y, r, h, t, color, n = 16) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    v.box(Math.cos(a) * r, y, Math.sin(a) * r, 2 * r * Math.sin(Math.PI / n) + 0.15, h, t, color, { ry: -a + Math.PI / 2 });
  }
}

// The lighthouse: a stone foot, a round white tower narrowing as it rises with red bands and small
// windows, a dark gallery with a railing, a glass lamp room glowing inside, a stepped red dome and a
// spike on top.
function buildLighthouse(glow) {
  const v = new Voxels();
  ring(v, 0, 8.5, 1.4, 2, '#c8c4bc', 20);
  v.box(0, 0, 0, 15, 1.4, 15, '#d8d4cc');
  const H = 40;
  for (let y = 1.4, k = 0; y < H; y += 2, k++) {
    const r = 6.4 - (y / H) * 1.8;
    const band = (k >= 5 && k < 7) || (k >= 12 && k < 14) || k >= 18;
    ring(v, y, r, 2.05, 1.2, band ? '#e0282a' : '#f8f8f4', 16);
    v.box(0, y, 0, r * 1.6, 2.05, r * 1.6, '#f0f0ec');
  }
  for (const [y, a] of [[6, 0.3], [16, 2.2], [26, 4.1], [34, 0.9]]) {
    const r = 6.4 - (y / H) * 1.8 + 0.35;
    v.box(Math.cos(a) * r, y, Math.sin(a) * r, 1.2, 2.2, 0.4, '#d8202a', { ry: -a + Math.PI / 2 });
  }
  v.box(0, 2, 6.7, 2.4, 4, 0.4, '#8a5a32');
  // the gallery and its railing
  const gy = H + 0.6;
  ring(v, gy - 0.6, 6.2, 0.6, 3, '#3a3a44', 18);
  v.box(0, gy - 0.6, 0, 9, 0.6, 9, '#3a3a44');
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    v.box(Math.cos(a) * 7.3, gy, Math.sin(a) * 7.3, 0.25, 2.4, 0.25, '#2a2a34');
  }
  ring(v, gy + 2.2, 7.3, 0.35, 0.35, '#2a2a34', 24);
  ring(v, gy + 1.1, 7.3, 0.2, 0.2, '#2a2a34', 24);
  // the lamp room
  ring(v, gy, 3.8, 1.2, 0.8, '#f8f8f4', 12);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    v.box(Math.cos(a) * 3.7, gy + 1.2, Math.sin(a) * 3.7, 0.3, 4.6, 0.3, '#2a2a34');
  }
  ring(v, gy + 1.2, 3.6, 4.6, 0.25, '#b8e4f4', 12);
  glow.box(0, gy + 1.6, 0, 3.6, 3.4, 3.6, '#fff4b0');
  // the red dome
  for (let k = 0; k < 6; k++) v.box(0, gy + 5.8 + k * 0.8, 0, 9 - k * 1.5, 0.85, 9 - k * 1.5, k % 2 ? '#e0282a' : '#d01e22');
  v.box(0, gy + 10.6, 0, 0.6, 1.2, 0.6, '#3a3a44');
  v.box(0, gy + 11.8, 0, 0.2, 3, 0.2, '#3a3a44');
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A beach umbrella over a towel: a pole, a striped square canopy tilted a little, a towel and a bag.
function umbrella(v, x, z, rand) {
  v.box(x, 0, z, 0.3, 6, 0.3, '#e8e8e8', { rz: 0.15 });
  for (let k = 0; k < 4; k++) v.box(x + 0.8, 5.6 + k * 0.3, z, 7 - k * 1.6, 0.3, 7 - k * 1.6, k % 2 ? '#ffffff' : '#3a8ad8', { rz: 0.15 });
  v.box(x + 2.5, 0, z + 1, 2.4, 0.1, 4.2, '#ff5a8a');
  v.box(x + 2.5, 0.1, z + 1, 2.4, 0.05, 0.6, '#ffd21f');
  v.box(x - 1.5, 0, z + 2, 1.2, 0.9, 0.8, '#d8202a');
}

// ---------------------------------------------------------------- the paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.9, 3.6, 0.9, '#a86a3a', { ry });
  }
  for (const y of [1.2, 2.7]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.55, 0.4, '#c88a4a', { ry });
}

function paddock(v, p) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 2, 0.1, z1 - z0 + 2, '#f8d8a0');
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, '#fff2dc');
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

// The falling water: a canvas of pale streaks on blue, scrolled down each frame.
function waterfallSheet(w, h) {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#4ab8f0'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = i % 3 ? 'rgba(255,255,255,0.55)' : 'rgba(170,230,255,0.8)';
    g.fillRect(Math.random() * 64, Math.random() * 256, 2 + Math.random() * 4, 20 + Math.random() * 50);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(w / 8, h / 16);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
  return { mesh: m, tex };
}

// ---------------------------------------------------------------- the stage

export function buildOceania(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(8808);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 26, x1: 88, z0: Z(662), z1: Z(600) };
  const POOL = { x: -100, z: Z(434), rx: 13, rz: 9 };
  const free = (x, z, r) => Math.abs(x) > 9 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r)
    && !(x > PADDOCK.x0 - r - 4 && x < PADDOCK.x1 + r + 4 && z > PADDOCK.z0 - r - 4 && z < PADDOCK.z1 + r + 4);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.multiplyScalar(s);
    scene.add(obj);
    return obj;
  };

  // the orange ground, with paler and deeper patches
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GROUND);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 4 + rand() * 8, rand() < 0.5 ? '#ffca5a' : '#f49a20', { ry: rand() });
  }

  // the path of orange tiles
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) stud.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, TILE));
    z -= depth;
  }

  // outback lamp posts down both sides of the path: a weathered timber post on a pile of red stones,
  // a crooked arm and a red hurricane lantern hanging off a hook, its glass glowing orange
  for (let d = 26, i = 0; d < zone.depth - 10; d += 44, i++) {
    for (const side of [-1, 1]) {
      const x = side * 11, z = Z(d);
      if (!free(x, z, 1.5)) continue;
      for (const [dx, dz, w] of [[0, 0, 2.6], [0.6, -0.4, 1.6], [-0.5, 0.5, 1.4]]) stud.box(x + dx, 0, z + dz, w, 0.7, w, pick(rand, ['#c8502a', '#b8442a', '#d8683a']));
      stud.box(x, 0.7, z, 1.1, 10.8, 1.1, '#9a7a5a');
      stud.box(x + 0.4, 3, z, 0.4, 5, 0.4, '#8a6a4a');
      stud.box(x, 11.5, z, 1.3, 0.4, 1.3, '#7a5a3a');
      stud.box(x - side * 1.5, 10.4, z, 3.4, 0.5, 0.5, '#8a6a4a', { rz: side * 0.06 });
      const lx = x - side * 2.9;
      stud.box(lx, 9.6, z, 0.12, 0.9, 0.12, '#2a2a2a');
      stud.box(lx, 9.3, z, 0.9, 0.3, 0.9, '#c8281e');
      stud.box(lx, 9, z, 1.5, 0.35, 1.5, '#c8281e');
      glow.box(lx, 7.3, z, 1.2, 1.7, 1.2, '#ffb84a');
      for (const dx of [-1, 1]) stud.box(lx + dx * 0.75, 7.1, z, 0.18, 2, 0.18, '#c8281e');
      stud.box(lx, 6.8, z, 1.6, 0.5, 1.6, '#c8281e');
      addLamp(lx, 8.1, z, '#ffaa4a');
      physics.addCircle(x, z, 1.2);
      take(x, z, 3);
    }
  }

  // clusters of rock spires
  // (26 to 76 tall, some above the walls; each cluster stands far enough out to keep off the path)
  for (const [cx, d, n] of [[-40, 50, 3], [50, 110, 2], [-60, 200, 3], [70, 300, 3], [-46, 560, 2], [122, 470, 2], [-122, 640, 3], [46, 800, 2]]) {
    for (let i = 0; i < n; i++) {
      const x = cx + (rand() - 0.5) * 26, z = Z(d) + (rand() - 0.5) * 26, h = 26 + rand() * 50, w = 8 + rand() * 7;
      spire(stud, x, z, h, w, rand);
      physics.addCircle(x, z, w * 0.45);
    }
    take(cx, Z(d), 24);
  }

  // red rock mountains along the walls; the waterfall pours out of the one on the left
  for (const [x0, x1, d, dd, h] of [[-148, -84, 100, 28, 44], [92, 148, 210, 26, 36], [-148, -70, 460, 30, 52], [96, 148, 560, 28, 40]]) {
    mesa(stud, x0, x1, Z(d), dd, h, rand);
    physics.addBox(x0, x1, Z(d) - dd / 2, Z(d) + dd / 2);
    take((x0 + x1) / 2, Z(d), (x1 - x0) / 2 + 6);
  }
  const falls = [];
  {
    // a notch in the mountain's face where the water comes over, the falling sheet, and the pool
    const fx = -100, fz = Z(460) + 15.2, fh = 34;
    stud.box(fx, fh - 1, fz - 2, 13, 1, 4, '#3ab0ec');
    for (const sx of [-1, 1]) stud.box(fx + sx * 7.2, 0, fz - 0.5, 2, fh + 1, 2.4, pick(rand, MESA));
    const sheet = waterfallSheet(12, fh);
    sheet.mesh.position.set(fx, fh / 2, fz + 0.3);
    scene.add(sheet.mesh);
    falls.push(sheet.tex);
    const { x, z, rx, rz } = POOL;
    for (let dz = -rz; dz <= rz; dz += 1.2) {
      const half = rx * Math.sqrt(Math.max(0, 1 - (dz / rz) ** 2));
      if (half < 0.6) continue;
      stud.box(x, 0, z + dz, half * 2, 0.16, 1.25, '#6ad0f4');
      stud.box(x, 0, z + dz, Math.max(0, half * 2 - 4), 0.17, 1.25, '#3ab0ec');
    }
    for (let i = 0; i < 30; i++) {
      const a = (i / 30) * Math.PI * 2;
      stud.box(x + Math.cos(a) * (rx + 0.8), 0, z + Math.sin(a) * (rz + 0.8), 1.4 + rand(), 0.6 + rand() * 0.6, 1.2 + rand(), pick(rand, ['#f4f0e8', '#e8e4dc', ...MESA]), { ry: rand() * 3 });
    }
    for (let i = 0; i < 6; i++) flat.box(x + (rand() - 0.5) * rx, 0.2, z + (rand() - 0.5) * rz, 1.8, 0.08, 1.8, pick(rand, ['#3ab83a', '#4cc846']), { ry: rand() * 3 });
    for (let i = 0; i < 6; i++) { const px = x + rx - 2 + rand() * 2, pz = z - 3 + rand() * 6; stud.box(px, 0, pz, 0.25, 2 + rand() * 2, 0.25, '#d8d060'); }
    for (const sx of [-1, 1]) stud.box(x + 9 + sx * 1, 0, z - rz - 1, 0.4, 9, 0.4, '#8a5a32', { rx: -0.35 });
    for (let k = 0; k < 6; k++) stud.box(x + 9, 1 + k * 1.4, z - rz - 1 - (1 + k * 1.4) * 0.35, 2.4, 0.3, 0.3, '#8a5a32');
    take(x, z, rx + 4);
  }

  // windmills
  const wheels = [];
  // (a windmill is about 28 tall at scale 1, so 56 to 73 here; the whole group is scaled, the wheel
  // with it, so it still turns about its hub)
  for (const [x, d, ry, s] of [[-128, 30, 0.4, 2.6], [124, 150, -0.6, 2.2], [-30, 400, 0.2, 2.0], [128, 690, -0.3, 2.5]]) {
    const w = place(buildWindmill(rand), x, Z(d), ry, s);
    wheels.push({ w: w.userData.wheel, speed: 1.2 + rand() });
    physics.addBox(x - 2.4 * s, x + 2.4 * s, Z(d) - 2.4 * s, Z(d) + 2.4 * s);
    take(x, Z(d), 12 * s);
  }

  // utes (about 6 tall and 12.4 long at scale 1), with two circles along each to bump into
  for (const [x, d, ry, s] of [[-52, 130, 0.6, 2.2], [32, 250, -0.4, 2.0], [-56, 340, 2.4, 2.4], [60, 520, 0.2, 2.2]]) {
    place(buildUte(rand), x, Z(d), ry, s);
    for (const k of [-1, 1]) physics.addCircle(x + Math.sin(ry) * k * 3 * s, Z(d) + Math.cos(ry) * k * 3 * s, 3.3 * s);
    take(x, Z(d), 6.5 * s);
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

  // the lighthouse at the far end
  {
    // (about 54 tall at scale 1, so about 87 here, the tallest thing on the stage)
    const x = 96, z = Z(770), s = 1.6;
    place(buildLighthouse(glow), x, z, -Math.PI / 2, s);
    physics.addCircle(x, z, 8 * s);
    take(x, z, 16 * s);
  }

  // trees, umbrella, kangaroos. A boab is about 15.6 tall at scale 1 under a crown about 8 in radius;
  // a palm about 12 tall, reaching about 9 out; each stands far enough out to keep off the path.
  for (const [x, d, s] of [[-96, 260, 3.2], [92, 380, 3.8], [-44, 700, 2.8], [-110, 760, 3.6], [128, 260, 2.4]]) {
    if (!free(x, Z(d), 4)) continue;
    boab(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 2.6 * s);
    take(x, Z(d), 8 * s);
  }
  umbrella(stud, -40, Z(290), rand);
  take(-40, Z(290), 6);
  for (const [x, d, s] of [[80, 40, 3.4], [-118, 305, 2.8], [44, 440, 3.4], [-64, 620, 3.2], [120, 830, 2.6]]) {
    if (!free(x, Z(d), 4)) continue;
    palm(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 0.7 * s);
    take(x, Z(d), 8 * s);
  }
  // (a kangaroo is about 5.8 tall at scale 1)
  for (const [x, d, ry, s] of [[40, 180, 2.6, 4], [62, 170, 2.2, 3], [-100, 596, 0.6, 4.5]]) {
    kangaroo(stud, x, Z(d), ry, s);
    physics.addCircle(x, Z(d), 1.4 * s);
    take(x, Z(d), 2.4 * s);
  }
  for (let n = 0, tries = 0; n < 120 && tries < 1500; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1.2)) continue;
    n++;
    if (rand() < 0.6) spinifex(stud, x, z, rand);
    else stud.box(x, 0, z, 0.8 + rand() * 1.6, 0.4 + rand() * 0.8, 0.8 + rand() * 1.2, pick(rand, MESA), { ry: rand() * 3 });
  }

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: lit() }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: (dt) => {
      for (const { w, speed } of wheels) w.rotation.z += dt * speed;
      for (const t of falls) t.offset.y += dt * 1.4;
    },
    inWater: (x, z) => ((x - POOL.x) / POOL.rx) ** 2 + ((z - POOL.z) / POOL.rz) ** 2 < 1,
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    // the paddock's guard: a lifeguard asleep in its back corner, under the flag of Australia
    guard: { x: 80, z: Z(655), facing: Math.PI / 2, country: 'australia', costume: 'lifeguard' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
