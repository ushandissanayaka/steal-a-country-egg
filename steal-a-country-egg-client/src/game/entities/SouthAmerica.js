// Stage 3, South America: a jungle village, after the reference video. Bright green grass, and down
// the middle a straight path of cream stone slabs lined with carved totem poles (stacked faces under a
// burning top, teal wings at the sides).
//  - near the start, left: a feathered serpent of green stone coiled on a stone plinth, tiki torches
//    beside it, ferns and glowing mushrooms round it; palms by the wall;
//  - against the left wall: a cliff of mossy stone blocks with a waterfall pouring down it into a pool,
//    a treasure chest spilling gold in the ferns nearby;
//  - further on, left: the village, built from what the jungle gives: round huts of mud with straw
//    roofs, a longhouse of bamboo on wooden stilts under a roof of leaves, a campfire with log seats,
//    clay pots, baskets and a drying rack;
//  - right: the egg paddock behind a pale wooden fence, its sign, a perch with two parrots; beyond it
//    a big stepped stone pyramid with a staircase up the front, carved faces, moss and a temple on top;
//  - all round: kapok trees (pale trunks, wide flat crowns), palms, clumps of bamboo, banana plants,
//    ferns; parrots flying in circles overhead.
//
// Everything is built in blocks, studded like the rest of the world; ferns and grass are smooth, and
// flames, glowing mushrooms and the waterfall are lit.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng, shade } from '../util/geometry.js';
import { makeTextPlane } from '../util/canvasText.js';
import { addSmallFlower, addGrassTuft } from './GardenDecor.js';
import { rock, log } from './EuropeFarm.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GROUND = '#2ee05a';
const TAN = ['#c8c4a8', '#bab69a', '#d4d0b4', '#aeaa8e'];
const MOSS = ['#6ab84a', '#58a83c', '#8ad060'];
const CLIFF = ['#d8c8a0', '#c8b890', '#e0d2aa', '#bcae88'];
const LEAF = ['#4cc83a', '#5cd844', '#3fb432', '#6ae04e'];
const PALM_LEAF = ['#5cd040', '#4cc036', '#72dc50'];
const BAMBOO = ['#d8e05a', '#c8d64a', '#e2e870'];
const MUD = ['#b07a48', '#a06a3a', '#c08a58', '#9a6436'];
const THATCH = ['#d8b060', '#c8a050', '#e0bc6c'];
const WOOD = '#8a5a2a';
const FENCE = '#f0d070';
const FENCE_DARK = '#d8b450';
const FLAME = '#ffd23a';

// ---------------------------------------------------------------- plants

// A kapok tree: a tall pale trunk on fin-like roots, branching at the top under a wide flat crown,
// a few pink flowers on the bark and vines hanging from the crown.
function kapok(v, x, z, s, rand) {
  const T = '#c8b8c4', T2 = '#b4a4b2';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand() * 0.4;
    v.box(x + Math.cos(a) * 2.2 * s, 0, z + Math.sin(a) * 2.2 * s, 3.6 * s, (2.4 + rand()) * s, 0.9 * s, T2, { ry: -a });
  }
  v.box(x, 0, z, 3.2 * s, 15 * s, 3.2 * s, T);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + rand();
    v.box(x + Math.cos(a) * 2.4 * s, 12.5 * s, z + Math.sin(a) * 2.4 * s, 1.5 * s, 6 * s, 1.5 * s, T, { rz: -Math.cos(a) * 0.75, rx: Math.sin(a) * 0.75 });
  }
  for (let i = 0; i < 4; i++) {
    const a = rand() * Math.PI * 2;
    v.box(x + Math.cos(a) * 1.62 * s, (3 + rand() * 9) * s, z + Math.sin(a) * 1.62 * s, 0.5 * s, 0.5 * s, 0.5 * s, '#ff4aa0', { ry: -a });
  }
  const cy = 17 * s;
  v.box(x, cy - 1.6 * s, z, 15 * s, 3 * s, 15 * s, shade(LEAF[2], 0.85), { ry: rand() });
  for (let i = 0; i < 46; i++) {
    const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 10.5 * s;
    const w = (2.6 + rand() * 1.4) * s;
    v.box(x + Math.cos(a) * r, cy + (rand() - 0.5) * 2.6 * s - w / 2, z + Math.sin(a) * r, w, w, w, pick(rand, LEAF), { ry: rand(), rx: (rand() - 0.5) * 0.3 });
  }
  for (let i = 0; i < 6; i++) {
    const a = rand() * Math.PI * 2, r = (5 + rand() * 4) * s, len = (3 + rand() * 5) * s;
    v.box(x + Math.cos(a) * r, cy - 1.6 * s - len, z + Math.sin(a) * r, 0.25 * s, len, 0.25 * s, '#3a9a2a');
  }
}

// A palm: a ringed trunk curving up and over to one side, coconuts, and drooping fronds. It leans
// away from the nearer side wall, so its fronds stay inside the track.
function palm(v, x, z, s, rand) {
  const dir = (x < 0 ? 0 : Math.PI) + (rand() - 0.5) * 1.6, n = 9;
  let px = x, pz = z;
  for (let k = 0; k < n; k++) {
    const off = (k / n) ** 2 * 4 * s;
    px = x + Math.cos(dir) * off; pz = z + Math.sin(dir) * off;
    const w = (1.6 - k * 0.05) * s;
    v.box(px, k * 1.6 * s, pz, w, 1.7 * s, w, k % 2 ? '#a8703a' : '#8a5a2a', { ry: k * 0.3 });
  }
  const top = n * 1.6 * s;
  for (let i = 0; i < 3; i++) v.box(px + Math.cos(i * 2.1) * 0.8 * s, top - 1.2 * s, pz + Math.sin(i * 2.1) * 0.8 * s, 0.9 * s, 0.9 * s, 0.9 * s, '#6a4220');
  const fronds = 8;
  for (let i = 0; i < fronds; i++) {
    const a = (i / fronds) * Math.PI * 2 + rand() * 0.3;
    const c = pick(rand, PALM_LEAF);
    for (let j = 0; j < 6; j++) {
      const d = (j + 0.6) * 1.35 * s;
      const y = top + 0.8 * s - (j / 6) ** 2 * 4.5 * s;
      const fx = px + Math.cos(a) * d, fz = pz + Math.sin(a) * d;
      v.box(fx, y, fz, 1.5 * s, 0.25 * s, 0.45 * s, shade(c, 0.85), { ry: -a, rz: -0.25 - j * 0.15 });
      v.box(fx, y - 0.05 * s, fz, 0.7 * s, 0.15 * s, (2.6 - j * 0.32) * s, c, { ry: -a, rz: -0.25 - j * 0.15 });
    }
  }
}

// A clump of bamboo: tall jointed yellow-green stalks with sprays of leaves near the top.
function bamboo(v, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 2.4 * s;
    const bx = x + Math.cos(a) * r, bz = z + Math.sin(a) * r;
    const h = (14 + rand() * 8) * s, c = pick(rand, BAMBOO);
    const lean = (rand() - 0.5) * 0.08;
    v.box(bx, 0, bz, 0.9 * s, h, 0.9 * s, c, { rz: lean });
    for (let y = 2.6 * s; y < h - 1; y += 2.8 * s) v.box(bx - lean * y, y, bz, 1.05 * s, 0.3 * s, 1.05 * s, shade(c, 0.82));
    for (let k = 0; k < 4; k++) {
      const la = rand() * Math.PI * 2, ly = h * (0.6 + rand() * 0.38);
      v.box(bx - lean * ly + Math.cos(la) * 1.1 * s, ly, bz + Math.sin(la) * 1.1 * s, 2 * s, 0.15 * s, 0.6 * s, pick(rand, LEAF), { ry: -la, rz: -0.4 });
    }
  }
}

// A banana plant: a short green stem and big leaves arching up and out, each with a pale midrib.
function banana(v, x, z, s, rand) {
  v.box(x, 0, z, 1.2 * s, 3 * s, 1.2 * s, '#8ac040');
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.4, tilt = 0.25 + rand() * 0.45;
    const len = (5 + rand() * 1.5) * s;
    const lx = x + Math.cos(a) * len * 0.45, lz = z + Math.sin(a) * len * 0.45;
    const ly = 2.8 * s + Math.sin(tilt) * len * 0.45;
    v.box(lx, ly, lz, len, 0.2 * s, 2 * s, pick(rand, ['#7ad84a', '#6acc40', '#8ee25a']), { ry: -a, rz: tilt });
    v.box(lx, ly + 0.12 * s, lz, len, 0.12 * s, 0.25 * s, '#d8f08a', { ry: -a, rz: tilt });
  }
}

function fern(flat, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.5;
    const len = (0.8 + rand() * 0.4) * s;
    const c = rand() < 0.5 ? '#6ad84a' : '#58c83c';
    for (let k = 0; k < 5; k++) {
      const d = (0.25 + k * 0.45) * len;
      const y = (0.1 + Math.sin((k / 4) * Math.PI * 0.8) * 1.5) * len;
      flat.box(x + Math.cos(a) * d, y, z + Math.sin(a) * d, 0.6 * len, 0.12 * s, (0.8 - k * 0.13) * s, k % 2 ? c : shade(c, 1.1), { ry: -a, rz: 0.7 - k * 0.38 });
    }
  }
}

// A few glowing mushrooms: white stems, caps of light blue or pink that shine.
function glowShrooms(v, glow, x, z, rand) {
  const n = 3 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const px = x + (rand() - 0.5) * 4, pz = z + (rand() - 0.5) * 4, s = 0.6 + rand() * 0.8;
    v.box(px, 0, pz, 0.4 * s, 1.4 * s, 0.4 * s, '#f4f0f8');
    const c = rand() < 0.55 ? '#8fe4ff' : '#ff9ae0';
    glow.box(px, 1.3 * s, pz, 1.5 * s, 0.5 * s, 1.5 * s, c);
    glow.box(px, 1.8 * s, pz, 0.9 * s, 0.3 * s, 0.9 * s, shade(c, 1.1));
  }
}

// ---------------------------------------------------------------- torches and totems

function tikiTorch(v, glow, x, z, h = 6, lit = true) {
  v.box(x, 0, z, 0.6, h, 0.6, WOOD);
  v.box(x, h - 0.6, z, 0.9, 0.6, 0.9, '#3a3a5a');
  v.box(x, h, z, 1.1, 0.5, 1.1, '#5a3a22');
  glow.box(x, h + 0.4, z, 0.8, 1.3, 0.8, FLAME);
  glow.box(x, h + 0.5, z, 0.45, 1.6, 0.45, '#ff9a1a');
  if (lit) addLamp(x, h + 1.1, z, '#ff9a3a', { r: 8, size: 0.7 });
}

// A totem pole of four carved faces, a burning top and teal wings. nx: which way the faces look
// (+1 = +x, -1 = -x).
function totem(v, glow, x, z, nx, rand) {
  const F = (a, y, o, w, h, d, c, opt) => v.box(x + nx * o, y, z + a, d, h, w, c, opt);
  for (let k = 0; k < 4; k++) {
    const y = k * 2.8, c = k % 2 ? '#d08040' : '#b8662a';
    v.box(x, y, z, 3, 2.8, 3, c);
    v.box(x, y + 2.65, z, 3.2, 0.15, 3.2, shade(c, 0.8));
    // eyes, brows, a nose and a mouth with teeth on the front
    for (const s of [-1, 1]) {
      F(s * 0.7, y + 1.5, 1.52, 0.8, 0.45, 0.1, '#ffffff');
      F(s * 0.7, y + 1.55, 1.56, 0.35, 0.35, 0.1, '#1a1a1a');
      F(s * 0.75, y + 2.05, 1.56, 0.95, 0.22, 0.12, '#3a1a0a', {});
    }
    F(0, y + 0.95, 1.58, 0.5, 0.55, 0.2, '#e8322e');
    F(0, y + 0.35, 1.55, 1.8, 0.4, 0.1, '#3a1a0a');
    for (let t = 0; t < 4; t++) F(-0.6 + t * 0.4, y + 0.45, 1.58, 0.22, 0.22, 0.1, '#ffffff');
  }
  v.box(x, 11.2, z, 3.6, 0.6, 3.6, '#3a3a5a');
  v.box(x, 11.8, z, 2.2, 0.5, 2.2, '#5a3a22');
  glow.box(x, 12.2, z, 1.5, 1.8, 1.5, FLAME);
  glow.box(x, 12.4, z, 0.8, 2.3, 0.8, '#ff9a1a');
  addLamp(x, 13.4, z, '#ff9a3a', { r: 12, size: 1.2 });
  for (const s of [-1, 1]) v.box(x, 9.2, z + s * 2.3, 0.4, 1.3, 2.6, '#4fd0b0', { rx: -s * 0.55 });
}

// ---------------------------------------------------------------- the serpent statue

function serpent(v, glow, x, z, rand) {
  v.box(x, 0, z, 11, 3.6, 9, TAN[0]);
  v.box(x, 0, z, 11.6, 0.6, 9.6, TAN[3]);
  v.box(x, 3.6, z, 11.6, 0.5, 9.6, TAN[2]);
  v.box(x + 5.55, 1, z, 0.2, 1.8, 5, '#a8a48a');
  for (const dz of [-1.6, 1.6]) v.box(x + 5.68, 1.6, z + dz, 0.12, 0.6, 0.6, '#5a5a4a');
  v.box(x - 3, 4.1, z + 2.6, 3, 0.4, 2.5, '#6ad04a');
  const N = 70;
  for (let i = 0; i < N; i++) {
    const t = i / N, a = t * Math.PI * 2 * 2.6, r = 3.2 * (1 - t * 0.45), w = 1.9 * (1 - t * 0.3);
    v.box(x + Math.cos(a) * r, 4.1 + t * 6.2, z + Math.sin(a) * r, w, w, w, i % 3 ? '#8fc89a' : '#7ab888', { ry: -a });
  }
  for (let j = 0; j < 8; j++) v.box(x + 1 + j * 0.35, 10.3 + j * 0.55, z, 1.4, 1.4, 1.4, j % 2 ? '#8fc89a' : '#7ab888');
  v.box(x + 4, 14.2, z, 3, 1.6, 2, '#8fc89a');
  v.box(x + 4.2, 13.3, z, 2.6, 0.6, 1.8, '#7ab888', { rz: -0.3 });
  for (const s of [-1, 1]) v.box(x + 5.1, 15.2, z + s * 0.8, 0.45, 0.45, 0.35, '#ffd23a');
  v.box(x + 5.9, 13.75, z, 1.4, 0.15, 0.3, '#e8322e');
  ['#ff3a3a', '#ff9a1a', '#ffe14a', '#4fd04a', '#3a8aff'].forEach((c, k) => v.box(x + 2.7 - k * 0.15, 15.4, z - 0.8 + k * 0.4, 0.45, 2.6, 0.45, c, { rz: 0.5 }));
  for (const dz of [-5.6, 5.6]) tikiTorch(v, glow, x + 6.6, z + dz, 6.5, false);
}

// Builds a piece of scenery at the origin into its own group (studded blocks and lit ones), so it can
// be placed and scaled up as a whole.
function asGroup(build) {
  const v = new Voxels(), glow = new Voxels();
  build(v, glow);
  const g = new THREE.Group();
  g.add(v.mesh());
  if (glow.positions.length) g.add(glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) }));
  return g;
}

// ---------------------------------------------------------------- birds

function parrot(v, x, y, z, c, wing, dir) {
  v.box(x, y, z, 0.9, 1.6, 0.9, c);
  v.box(x + dir * 0.15, y + 1.6, z, 0.85, 0.85, 0.8, c);
  v.box(x + dir * 0.62, y + 1.65, z, 0.4, 0.5, 0.3, '#f4f0e0');
  for (const s of [-1, 1]) {
    v.box(x + dir * 0.3, y + 2, z + s * 0.41, 0.25, 0.25, 0.05, '#ffffff');
    v.box(x, y + 0.3, z + s * 0.5, 0.75, 1.2, 0.15, wing);
  }
  v.box(x - dir * 0.35, y - 1.3, z, 0.4, 1.5, 0.5, wing, { rz: dir * 0.3 });
}

// A wooden perch on a post, a tray of fruit, two parrots on the bar.
function perch(v, x, z) {
  v.box(x, 0, z, 0.6, 7, 0.6, WOOD);
  v.box(x, 7, z, 7, 0.5, 0.5, WOOD);
  v.box(x, 3.6, z, 3, 0.3, 2, '#7a4a24');
  ['#ffd23a', '#ff7a1a', '#e8322e', '#ffd23a'].forEach((c, i) => v.box(x - 1 + i * 0.65, 3.9, z + (i % 2 ? 0.4 : -0.3), 0.55, 0.55, 0.55, c));
  for (let y = 0.5; y < 6.5; y += 0.6) v.box(x + Math.cos(y * 1.8) * 0.36, y, z + Math.sin(y * 1.8) * 0.36, 0.35, 0.45, 0.35, '#3fae3a');
  parrot(v, x - 2.4, 7.5, z, '#e8322e', '#3a6ab8', 1);
  parrot(v, x + 2.4, 7.5, z, '#4cd04a', '#ffd23a', -1);
}

// A parrot flying round in circles: body, beating wings. Returns { group, update(dt, t) }.
function flyingParrot(scene, cx, cz, R, y, speed, colors, phase) {
  const [c, wing] = colors;
  const body = new Voxels();
  body.box(0, -0.5, 0, 1.8, 1, 0.9, c);
  body.box(1.1, -0.3, 0, 0.9, 0.9, 0.8, c);
  body.box(1.7, -0.2, 0, 0.5, 0.45, 0.3, '#f4f0e0');
  body.box(-1.6, -0.4, 0, 1.8, 0.3, 0.7, wing, { rz: 0.15 });
  const g = new THREE.Group();
  g.add(body.mesh({ flat: true }));
  const wings = [-1, 1].map((s) => {
    const w = new Voxels();
    w.box(0, -0.1, s * 1.4, 1.2, 0.18, 2.4, wing);
    const m = w.mesh({ flat: true });
    g.add(m);
    return m;
  });
  scene.add(g);
  let a = phase;
  return {
    update(dt, t) {
      a += dt * speed / R;
      g.position.set(cx + Math.cos(a) * R, y + Math.sin(t * 0.8 + phase) * 2, cz + Math.sin(a) * R);
      g.rotation.y = -a - Math.PI / 2;
      const f = Math.sin(t * 11 + phase) * 0.7;
      wings[0].rotation.x = f;
      wings[1].rotation.x = -f;
    },
  };
}

// ---------------------------------------------------------------- the waterfall cliff

// A cliff of mossy stone blocks against the west wall, centred on z = cz, with a waterfall down its
// middle into a pool. Returns the waterfall's sheet (its texture scrolls) and the pool.
function waterfall(scene, v, flat, cz, rand) {
  const x0 = -WORLD.halfX, half = 30, CELL = 3.2;
  for (let z = cz - half; z <= cz + half; z += CELL) {
    const edge = 1 - Math.abs(z - cz) / half;
    const top = 36 + edge * 40 + rand() * 8; // from about the walls' height at its ends to far over them
    for (let y = 0; y < top; y += CELL) {
      const depth = (6 + edge * 8 + rand() * 5) * (1 - (y / top) * 0.45);
      const moss = rand() < 0.22;
      v.box(x0 + depth / 2, y, z + (rand() - 0.5) * 0.6, depth, CELL + 0.05, CELL + 0.1, moss ? pick(rand, MOSS) : pick(rand, CLIFF));
      if (rand() < 0.2) v.box(x0 + depth + 0.2, y + rand() * 2, z, 0.5, 1.2, 1.4, pick(rand, MOSS));
    }
  }
  const fallX = x0 + 15.5, H = 70;
  // the water sheet: a scrolling texture of falling streaks
  const c = document.createElement('canvas');
  c.width = 64; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#cfefff'; g.fillRect(0, 0, 64, 256);
  for (let i = 0; i < 40; i++) {
    g.fillStyle = rand() < 0.5 ? '#ffffff' : '#a8dcf8';
    g.fillRect(Math.floor(rand() * 60), Math.floor(rand() * 256), 2 + Math.floor(rand() * 3), 20 + rand() * 60);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3.6);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(11, H), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.92 }));
  sheet.position.set(fallX, H / 2, cz);
  sheet.rotation.y = Math.PI / 2;
  scene.add(sheet);
  v.box(fallX - 2, H - 1, cz, 5, 1.2, 12, pick(rand, MOSS)); // the lip it pours over
  // the pool, with foam where the water lands, stones and reeds round it
  const pool = { x: fallX + 9, z: cz, rx: 10, rz: 15 };
  for (let dz = -pool.rz; dz <= pool.rz; dz += 1.2) {
    const halfW = pool.rx * Math.sqrt(Math.max(0, 1 - (dz / pool.rz) ** 2));
    if (halfW < 0.6) continue;
    v.box(pool.x, 0, cz + dz, halfW * 2, 0.12, 1.25, '#4ab8f0');
    v.box(pool.x, 0, cz + dz, Math.max(0, halfW * 2 - 4), 0.13, 1.25, '#3aa0e0');
  }
  for (let i = 0; i < 14; i++) flat.box(fallX + 1 + rand() * 4, 0.1, cz + (rand() - 0.5) * 10, 1.4 + rand(), 0.4 + rand() * 0.6, 1.4 + rand(), '#ffffff');
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    if (Math.cos(a) < -0.6) continue; // the cliff side
    const px = pool.x + Math.cos(a) * (pool.rx + 0.8), pz = cz + Math.sin(a) * (pool.rz + 0.8);
    v.box(px, 0, pz, 1.4 + rand(), 0.5 + rand() * 0.4, 1.2 + rand() * 0.6, pick(rand, TAN), { ry: rand() * 3 });
  }
  return { tex, pool };
}

// ---------------------------------------------------------------- the treasure chest

function chest(v, x, z, rand) {
  v.box(x, 0, z, 3.2, 2, 2.2, '#8a5228');
  for (const dx of [-1.1, 1.1]) v.box(x + dx, 0, z, 0.3, 2.05, 2.3, '#ffc928');
  v.box(x - 1.4, 2.1, z, 0.3, 1.7, 2.2, '#8a5228', { rz: 0.35 });
  v.box(x - 1.3, 2.1, z, 0.35, 1.7, 0.3, '#ffc928', { rz: 0.35 });
  for (let i = 0; i < 10; i++) v.box(x + (rand() - 0.5) * 2.4, 1.9 + rand() * 0.4, z + (rand() - 0.5) * 1.6, 0.6, 0.2, 0.6, '#ffd23a', { ry: rand() * 3 });
  for (let i = 0; i < 12; i++) v.box(x + 1.8 + rand() * 3, 0, z + (rand() - 0.5) * 4, 0.6, 0.15, 0.6, '#ffd23a', { ry: rand() * 3 });
  v.box(x + 0.4, 2.3, z + 0.3, 0.5, 0.5, 0.5, '#3ad0ff', { ry: 0.7 });
  v.box(x - 0.6, 2.3, z - 0.4, 0.5, 0.5, 0.5, '#ff3a6a', { ry: 0.3 });
}

// ---------------------------------------------------------------- the village

// A ring of n boxes round (cx, cz) at radius r, each facing outwards.
function ringAt(v, cx, cz, y, r, h, d, n, colors, rand, off = 0) {
  for (let i = 0; i < n; i++) {
    const a = ((i + off) / n) * Math.PI * 2;
    const w = 2 * r * Math.sin(Math.PI / n) + 0.25;
    v.box(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r, w, h, d, pick(rand, colors), { ry: -a - Math.PI / 2 });
  }
}

// A round hut: a mud wall on a ring of stones, wooden door posts, a straw roof rising to a point
// with a fringe of straw round its edge. door: the angle its door faces (0 = +x).
function hut(v, x, z, R, door, rand) {
  ringAt(v, x, z, 0, R + 0.6, 0.7, 1.2, 16, TAN, rand);
  for (let k = 0; k < 5; k++) ringAt(v, x, z, 0.5 + k * 1.05, R, 1.06, 0.9, 16, MUD, rand, k % 2 ? 0.5 : 0);
  v.box(x, 0.2, z, R * 1.7, 5.5, R * 1.7, '#8a5a32', { ry: Math.PI / 16 }); // the inside, out of sight
  const dx = Math.cos(door), dz = Math.sin(door);
  v.box(x + dx * (R + 0.35), 0.4, z + dz * (R + 0.35), 0.3, 4.2, 2.6, '#2a1a10', { ry: -door });
  for (const s of [-1, 1]) v.box(x + dx * (R + 0.5) - dz * s * 1.4, 0, z + dz * (R + 0.5) + dx * s * 1.4, 0.5, 5.2, 0.5, WOOD);
  v.box(x + dx * (R + 0.5), 4.9, z + dz * (R + 0.5), 0.5, 0.5, 3.4, WOOD, { ry: -door });
  // the straw roof: stepped rings getting smaller, then a top knot
  const layers = 7;
  for (let k = 0; k < layers; k++) {
    const r = (R + 1.6) * (1 - k / (layers + 0.5)), y = 5.5 + k * 1.2;
    for (const turn of [0, Math.PI / 4]) v.box(x, y, z, r * 1.75, 1.1, r * 1.75, pick(rand, THATCH), { ry: turn + k * 0.2 });
  }
  v.box(x, 5.5 + layers * 1.2, z, 0.8, 1.4, 0.8, '#a8803a');
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2, r = R + 1.5;
    v.box(x + Math.cos(a) * r, 4.8, z + Math.sin(a) * r, 0.5, 0.8 + rand() * 0.4, 0.5, pick(rand, THATCH));
  }
}

// A longhouse on stilts (long along z, front towards +x): a platform of planks on wooden posts, walls
// of bamboo poles side by side, a doorway with a ladder up to it, a roof of overlapping leaves.
function longhouse(v, x, z, rand) {
  const W = 9, L = 16, FY = 3;
  for (const sx of [-1, 1]) for (const sz of [-1, 0, 1]) v.box(x + sx * (W / 2 - 0.5), 0, z + sz * (L / 2 - 0.6), 0.7, FY, 0.7, WOOD);
  v.box(x, FY, z, W + 1.4, 0.5, L + 1.4, '#a8703a');
  for (let i = 0; i < 12; i++) v.box(x - W / 2 - 0.6 + i * 0.95, FY + 0.5, z, 0.05, 0.04, L + 1.4, '#8a5428');
  const WH = 4.6, y0 = FY + 0.5;
  for (let zz = -L / 2 + 0.3; zz <= L / 2 - 0.3; zz += 0.6) {
    for (const sx of [-1, 1]) {
      if (sx > 0 && Math.abs(zz) < 1.4) continue; // the doorway
      v.box(x + sx * (W / 2 - 0.3), y0, z + zz, 0.55, WH, 0.55, pick(rand, BAMBOO));
    }
  }
  for (let xx = -W / 2 + 0.3; xx <= W / 2 - 0.3; xx += 0.6) for (const sz of [-1, 1]) v.box(x + xx, y0, z + sz * (L / 2 - 0.3), 0.55, WH, 0.55, pick(rand, BAMBOO));
  v.box(x, y0, z, W - 1.2, WH, L - 1.2, '#6a4a2a');
  v.box(x + W / 2 - 0.2, y0, z, 0.2, 3.6, 2.6, '#2a1a10');
  for (const sz of [-1, 1]) v.box(x + W / 2 + 1.6, 0, z + sz * 0.9, 0.3, 4.2, 0.3, WOOD, { rz: 0.35 });
  for (let k = 0; k < 6; k++) v.box(x + W / 2 + 0.8 + k * 0.28, 0.5 + k * 0.62, z, 0.25, 0.2, 2, WOOD);
  // the roof: two slopes of leaves in overlapping rows, and a ridge
  const run = W / 2 + 1.6, rise = 4.6, ang = Math.atan2(rise, run), slope = Math.hypot(run, rise);
  const top = y0 + WH;
  for (const sx of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const t = (k + 0.5) / 5;
      v.box(x + sx * t * run, top + rise - t * rise - 0.4, z, slope / 5 + 0.5, 0.6, L + 2.4, pick(rand, ['#7ab83a', '#8ac84a', '#a8b850', '#c8a050']), { rz: -sx * ang });
    }
  }
  v.box(x, top + rise - 0.3, z, 1.2, 0.8, L + 2.6, '#a8803a');
}

function campfire(v, glow, x, z, rand) {
  ringAt(v, x, z, 0, 2.2, 0.8, 1.1, 10, ['#8e949b', '#a3a9af', '#7f868d'], rand);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI;
    v.box(x, 0.4, z, 3.4, 0.6, 0.6, '#6a4220', { ry: a, rz: 0.15 });
  }
  glow.box(x, 0.6, z, 1.8, 1.6, 1.8, '#ff9a1a', { ry: 0.4 });
  glow.box(x, 0.8, z, 1.1, 2.6, 1.1, FLAME, { ry: 0.8 });
  glow.box(x, 2.6, z, 0.5, 0.9, 0.5, '#fff2a0');
  // log seats round it
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.4;
    log(v, x + Math.cos(a) * 6, z + Math.sin(a) * 6, 4.5, 0.75, -a + Math.PI / 2, rand);
  }
}

function pot(v, x, z, s, rand) {
  const c = pick(rand, ['#c8643a', '#b8582e', '#d47444']);
  v.box(x, 0, z, 1.4 * s, 0.4 * s, 1.4 * s, shade(c, 0.9));
  v.box(x, 0.3 * s, z, 2 * s, 1.4 * s, 2 * s, c);
  v.box(x, 1.7 * s, z, 1.3 * s, 0.5 * s, 1.3 * s, shade(c, 0.92));
  v.box(x, 2.2 * s, z, 1.6 * s, 0.25 * s, 1.6 * s, shade(c, 1.08));
  v.box(x, 1.1 * s, z, 2.05 * s, 0.25 * s, 2.05 * s, '#f0e0c0');
}

function basket(v, x, z, rand) {
  v.box(x, 0, z, 2, 1.4, 2, '#c8a060');
  for (const y of [0.3, 0.8, 1.2]) v.box(x, y, z, 2.1, 0.15, 2.1, '#a8803a');
  for (let i = 0; i < 4; i++) v.box(x + (rand() - 0.5) * 1, 1.35, z + (rand() - 0.5) * 1, 0.6, 0.6, 0.6, pick(rand, ['#ffd23a', '#e8322e', '#8ac040']));
}

// Two forked posts and a pole across, with leaves and strips of meat hung out to dry.
function dryingRack(v, x, z, rand) {
  for (const s of [-1, 1]) {
    v.box(x, 0, z + s * 3, 0.5, 4.4, 0.5, WOOD);
    for (const t of [-1, 1]) v.box(x, 4.2, z + s * 3 + t * 0.3, 0.3, 1, 0.3, WOOD, { rx: t * 0.4 });
  }
  v.box(x, 4.4, z, 0.4, 0.4, 7.4, '#a8703a');
  for (let i = 0; i < 6; i++) v.box(x, 3.1, z - 2.4 + i * 0.95, 0.15, 1.3 + rand() * 0.5, 0.5, pick(rand, ['#7ab83a', '#a8443a', '#c8a050']));
}

// ---------------------------------------------------------------- the pyramid

// The stepped stone pyramid (staircase towards +z): five tiers of mossy blocks with carved faces,
// a staircase up the front between sloping rails, and a temple on top with columns on its roof, a
// golden idol glowing in its doorway and torches either side.
function buildPyramid(rand) {
  const v = new Voxels(), glow = new Voxels();
  const tiers = 5, TH = 5.2, B = 56, STEP = 9.5, SW = 10;
  for (let k = 0; k < tiers; k++) {
    const s = B - k * STEP, h = s / 2, y = k * TH;
    v.box(0, y, 0, s - 0.6, TH, s - 0.6, TAN[3]);
    v.box(0, y + TH - 0.5, 0, s + 0.4, 0.6, s + 0.4, TAN[2]);
    // stones over each face, mossy here and there
    for (const [nx, nz] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) {
      for (let r = 0, yy = y; yy < y + TH - 0.6; r++, yy += 1.15) {
        let a = -h - (r % 2) * 0.9;
        while (a < h) {
          const len = 2 + rand() * 2.4, s0 = Math.max(a, -h), s1 = Math.min(a + len, h);
          a += len;
          if (s1 - s0 < 0.4 || (nz === 1 && Math.abs((s0 + s1) / 2) < SW / 2 + 0.6)) continue;
          const m = (s0 + s1) / 2, w = s1 - s0 - 0.12, c = rand() < 0.14 ? pick(rand, MOSS) : pick(rand, TAN);
          if (nz) v.box(m, yy, nz * (h - 0.25), w, 1.08, 0.6, c);
          else v.box(nx * (h - 0.25), yy, m, 0.6, 1.08, w, c);
        }
      }
      // two carved faces on each side of each tier
      for (const t of [-0.3, 0.3]) {
        const a = t * s;
        if (nz === 1 && Math.abs(a) < SW / 2 + 2) continue;
        const B2 = (da, dy, o, w2, h2, d2, c) => (nz ? v.box(a + da, y + 1 + dy, nz * (h + o), w2, h2, d2, c) : v.box(nx * (h + o), y + 1 + dy, a + da, d2, h2, w2, c));
        B2(0, 0, 0.1, 2.8, 2.8, 0.3, '#9aa6a8');
        for (const e of [-0.6, 0.6]) B2(e, 1.5, 0.3, 0.7, 0.7, 0.1, '#2a3a3a');
        B2(0, 0.4, 0.3, 1.6, 0.35, 0.1, '#2a3a3a');
        for (let q = 0; q < 3; q++) B2(-0.5 + q * 0.5, 0.42, 0.33, 0.25, 0.3, 0.08, '#e8eef0');
      }
    }
  }
  // the staircase and its rails
  const topY = tiers * TH, zTop = (B - (tiers - 1) * STEP) / 2, zFoot = B / 2 + 2, n = Math.round(topY / 0.9);
  const run = zFoot - zTop;
  for (let k = 0; k < n; k++) {
    const zk = zFoot - (k + 0.5) * (run / n);
    v.box(0, 0, zk, SW, (k + 1) * (topY / n), run / n + 0.05, k % 2 ? TAN[0] : TAN[2]);
  }
  const L = Math.hypot(run, topY), ang = Math.atan2(topY, run);
  for (const s of [-1, 1]) v.box(s * (SW / 2 + 0.7), topY / 2 - 0.8, (zFoot + zTop) / 2, 1.4, 1.6, L, TAN[3], { rx: ang });
  // the temple on top
  const T = topY;
  v.box(0, T, 0, 14, 9, 12, TAN[0]);
  for (const sx of [-1, 1]) v.box(sx * 6.5, T, 6.1, 1.4, 9, 0.6, TAN[2]);
  v.box(0, T, 6.05, 4.2, 6.2, 0.2, '#2a2418');
  glow.box(0, T + 0.6, 5.6, 1.6, 2.6, 0.6, '#ffd23a');
  glow.box(0, T + 3.2, 5.6, 1, 0.9, 0.6, '#5aff9a');
  v.box(0, T + 9, 0, 15, 1, 13, TAN[2]);
  for (let i = 0; i < 5; i++) v.box(-5.6 + i * 2.8, T + 10, 4.6, 1, 3, 1, TAN[1]);
  v.box(0, T + 13, 2, 15, 1, 7, TAN[2]);
  for (const sx of [-1, 1]) {
    v.box(sx * 9, T, 7.4, 0.6, 3.5, 0.6, WOOD);
    glow.box(sx * 9, T + 3.5, 7.4, 0.9, 1.4, 0.9, FLAME);
  }
  // moss hanging down the tiers
  for (let i = 0; i < 40; i++) {
    const k = Math.floor(rand() * tiers), s = B - k * STEP, h = s / 2, side = Math.floor(rand() * 4);
    const a = (rand() - 0.5) * s * 0.9, len = 1 + rand() * 3, y = (k + 1) * TH - len;
    if (side === 0 && Math.abs(a) < SW / 2 + 1) continue;
    const [px, pz] = [[a, h + 0.1], [a, -h - 0.1], [h + 0.1, a], [-h - 0.1, a]][side];
    v.box(px, y, pz, side < 2 ? 1.2 : 0.3, len, side < 2 ? 0.3 : 1.2, pick(rand, MOSS));
  }
  const g = new THREE.Group();
  g.add(v.mesh());
  g.add(glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) }));
  return g;
}

// ---------------------------------------------------------------- paddock

function fenceRun(v, ax, az, bx, bz) {
  const len = Math.hypot(bx - ax, bz - az);
  const ry = -Math.atan2(bz - az, bx - ax);
  const n = Math.max(1, Math.round(len / 4));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    v.box(ax + (bx - ax) * t, 0, az + (bz - az) * t, 0.8, 3.6, 0.8, FENCE_DARK, { ry });
  }
  for (const y of [1.2, 2.6]) v.box((ax + bx) / 2, y, (az + bz) / 2, len + 0.4, 0.6, 0.4, FENCE, { ry });
}

function paddock(v, flat, p, rand) {
  const { x0, x1, z0, z1 } = p, cz = (z0 + z1) / 2;
  v.box((x0 + x1) / 2, 0, cz, x1 - x0 + 1.2, 0.1, z1 - z0 + 1.2, '#e6c878');
  v.box((x0 + x1) / 2, 0, cz, x1 - x0, 0.14, z1 - z0, '#f6e0a0');
  for (let i = 0; i < 14; i++) v.box(x0 + 3 + rand() * (x1 - x0 - 6), 0, z0 + 3 + rand() * (z1 - z0 - 6), 2 + rand() * 4, 0.17, 2 + rand() * 4, rand() < 0.5 ? '#f0d68c' : '#fae9b4');
  fenceRun(v, x0, z0, x1, z0);
  fenceRun(v, x0, z1, x1, z1);
  fenceRun(v, x1, z0, x1, z1);
  fenceRun(v, x0, z0, x0, cz - 7);
  fenceRun(v, x0, cz + 7, x0, z1);
  for (let i = 0; i < 12; i++) addGrassTuft(flat, x1 + 2, z0 + rand() * (z1 - z0), 1.4, rand);
}

const signLines = (need) => [
  { text: `💪 ${need}`, size: 64, fill: '#ffffff', stroke: 'rgba(20,40,120,0.9)' },
  { text: 'Recommended', size: 40, fill: '#fff4c8', stroke: 'rgba(90,40,0,0.9)' },
];

// ---------------------------------------------------------------- the stage

export function buildSouthAmerica(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const glow = new Voxels();
  const rand = rng(3303);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const PADDOCK = { x0: 24, x1: 82, z0: Z(322), z1: Z(260) };
  const inPaddock = (x, z, m) => x > PADDOCK.x0 - m && x < PADDOCK.x1 + m && z > PADDOCK.z0 - m && z < PADDOCK.z1 + m;
  const free = (x, z, r) => Math.abs(x) > 8 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r) && !inPaddock(x, z, r + 4);
  const updaters = [];

  // the ground and the path
  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GROUND);
  scene.add(ground.mesh({ castShadow: false }));
  for (let z = zone.maxZ + 1; z > zone.minZ - 2;) {
    const depth = 2.8 + rand() * 0.8, split = (rand() - 0.5) * 5;
    for (const [a, b] of [[-6.5, split], [split, 6.5]]) stud.box((a + b) / 2, 0, z - depth / 2, b - a - 0.35, 0.18 + rand() * 0.05, depth - 0.35, pick(rand, ['#ece6cc', '#e0d8b8', '#f2eed8', '#d8d0b0']));
    z -= depth;
  }

  // totem poles down both sides of the path, facing it
  for (let d = 22, i = 0; d < zone.depth - 10; d += 46, i++) {
    const side = i % 2 ? 1 : -1, x = side * 12.5, z = Z(d);
    totem(stud, glow, x, z, -side, rand);
    physics.addCircle(x, z, 1.8);
    take(x, z, 4);
  }

  // a group built at the origin, set down at (x, z) and scaled up
  const place = (g, x, z, s) => {
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    scene.add(g);
    return g;
  };

  // the serpent on its plinth (~40 tall, its head about at the walls' height)
  const S = { x: -54, z: Z(48), s: 2.4 };
  place(asGroup((v, gl) => serpent(v, gl, 0, 0, rand)), S.x, S.z, S.s);
  for (const dz of [-5.6, 5.6]) addLamp(S.x + 6.6 * S.s, 7.6 * S.s, S.z + dz * S.s, '#ff9a3a', { r: 8 * S.s, size: 0.7 * S.s });
  physics.addBox(S.x - 5.8 * S.s, S.x + 5.8 * S.s, S.z - 4.8 * S.s, S.z + 4.8 * S.s);
  for (const dz of [-5.6, 5.6]) physics.addCircle(S.x + 6.6 * S.s, S.z + dz * S.s, 0.4 * S.s); // its torches
  take(S.x, S.z, 12 * S.s);
  for (let i = 0; i < 3; i++) glowShrooms(stud, glow, S.x - 22 + rand() * 6, S.z + (rand() - 0.5) * 20, rand);

  // the waterfall, its pool and the chest
  const WF = waterfall(scene, stud, flat, Z(165), rand);
  physics.addBox(-HX, -HX + 16, Z(165) - 31, Z(165) + 31);
  take(-HX + 12, Z(165), 34);
  take(WF.pool.x, WF.pool.z, 16);
  updaters.push((dt) => { WF.tex.offset.y += dt * 1.4; });
  chest(stud, -100, Z(126), rand);
  physics.addBox(-101.6, -98.4, Z(126) - 1.1, Z(126) + 1.1);
  take(-98, Z(126), 6);

  // the village: big round huts (about 15 * scale tall) and a longhouse on stilts
  const huts = [[-108, Z(258), 7, 0.1, 2.6], [-72, Z(318), 6.2, 0.6, 2], [-128, Z(330), 6.6, -0.2, 2.2]];
  for (const [x, z, R, door, k] of huts) {
    place(asGroup((v) => hut(v, 0, 0, R, door, rand)), x, z, k);
    physics.addCircle(x, z, (R + 0.6) * k);
    take(x, z, (R + 2.5) * k);
  }
  const LH = { x: -54, z: Z(370), s: 2.2 };
  place(asGroup((v) => longhouse(v, 0, 0, rand)), LH.x, LH.z, LH.s);
  physics.addBox(LH.x - 5.2 * LH.s, LH.x + 5.2 * LH.s, LH.z - 8.7 * LH.s, LH.z + 8.7 * LH.s);
  take(LH.x, LH.z, 12 * LH.s);
  campfire(stud, glow, -90, Z(292), rand);
  physics.addCircle(-90, Z(292), 2.6);
  take(-90, Z(292), 9);
  dryingRack(stud, -62, Z(280), rand);
  take(-62, Z(280), 5);
  for (const [x, z, s] of [[-80, Z(254), 1.3], [-77, Z(251), 1], [-52, Z(330), 1.2], [-100, Z(312), 1.4]]) { pot(stud, x, z, s, rand); take(x, z, 3); }
  for (const [x, z] of [[-80, Z(300)], [-96, Z(280)]]) { basket(stud, x, z, rand); take(x, z, 2.5); }
  for (const [x, z] of [[-60, Z(300)], [-118, Z(292)], [-84, Z(344)]]) tikiTorch(stud, glow, x, z, 6);

  // the paddock, its sign and the parrots' perch
  paddock(stud, flat, PADDOCK, rand);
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
  perch(stud, 40, Z(240));
  physics.addCircle(40, Z(240), 0.8);
  take(40, Z(240), 6);

  // the pyramid, beyond the paddock
  // (~64 tall with its temple; its stairs come down towards the path's start, clear of the paddock)
  const PY = { x: 96, z: Z(372), s: 1.6 };
  const pyramid = buildPyramid(rand);
  pyramid.position.set(PY.x, 0, PY.z);
  pyramid.scale.setScalar(PY.s);
  scene.add(pyramid);
  physics.addBox(PY.x - 28 * PY.s, PY.x + 28 * PY.s, PY.z - 28 * PY.s, PY.z + 30 * PY.s);
  take(PY.x, PY.z, 30 * PY.s);

  // the trees and plants. A kapok is about 20 * size tall with a crown about 12 * size round; a palm
  // about 15 * size tall; bamboo 14 to 22 * size.
  for (const [x, z, s] of [[-118, Z(96), 2.4], [116, Z(58), 2.5], [122, Z(200), 2.2], [-120, Z(390), 2.3], [100, Z(122), 1.8]]) {
    kapok(stud, x, z, s, rand);
    physics.addCircle(x, z, 1.8 * s);
    take(x, z, 6 * s);
  }
  for (const [x, z, s] of [[-132, Z(26), 2.6], [-122, Z(46), 2], [134, Z(112), 2.6], [126, Z(254), 2.2], [-58, Z(406), 1.8], [-138, Z(208), 2.4], [136, Z(298), 2.4]]) {
    palm(stud, x, z, s, rand);
    physics.addCircle(x, z, 0.9 * s);
    take(x, z, 4 * s);
  }
  for (const [x, z, s] of [[-98, Z(160), 1.8], [-80, Z(220), 1.9], [98, Z(158), 1.7], [138, Z(30), 1.6], [62, Z(228), 1.5], [-30, Z(206), 1.4], [30, Z(350), 1.8], [-140, Z(366), 1.7]]) {
    if (!free(x, z, 3)) continue;
    bamboo(stud, x, z, s, rand);
    physics.addCircle(x, z, 2.4 * s);
    take(x, z, 4 * s);
  }
  for (const [x, z, s] of [[-24, Z(76), 1.4], [38, Z(96), 1.6], [-60, Z(150), 1.5], [78, Z(186), 1.6], [28, Z(404), 1.5], [-30, Z(310), 1.3], [-108, Z(140), 1.4], [100, Z(250), 1.5]]) {
    if (!free(x, z, 2)) continue;
    banana(stud, x, z, s, rand);
    take(x, z, 4 * s);
  }
  for (let n = 0, tries = 0; n < 9 && tries < 300; tries++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(10 + rand() * (zone.depth - 20));
    if (!free(x, z, 3)) continue;
    n++;
    glowShrooms(stud, glow, x, z, rand);
    take(x, z, 4);
  }
  for (let n = 0, tries = 0; n < 240 && tries < 2400; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1)) continue;
    n++;
    const r = rand();
    if (r < 0.42) fern(flat, x, z, 1.3 + rand() * 0.6, rand);
    else if (r < 0.78) addGrassTuft(flat, x, z, 1.6, rand);
    else if (r < 0.92) addSmallFlower(flat, x, z, pick(rand, ['#ff4aa0', '#ffd23a', '#ff7a3a', '#ffffff']), 1.4, rand);
    else rock(stud, x, z, 0.5 + rand() * 0.5, rand);
  }

  // parrots flying round overhead, above the tall trees, the cliff and the pyramid
  const birds = [
    flyingParrot(scene, -10, Z(150), 60, 66, 14, ['#e8322e', '#3a6ab8'], 0),
    flyingParrot(scene, 20, Z(260), 46, 60, 12, ['#4cd04a', '#ffd23a'], 2),
    flyingParrot(scene, 0, Z(330), 70, 74, 16, ['#3a8aff', '#ffd23a'], 4),
  ];
  updaters.push((dt, t) => birds.forEach((b) => b.update(dt, t)));

  const meshes = [
    ...stud.meshes((v) => v.mesh()),
    ...flat.meshes((v) => v.mesh({ flat: true })),
    glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) }),
  ];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: (dt, t) => updaters.forEach((fn) => fn(dt, t)),
    inWater: (x, z) => ((x - WF.pool.x) / WF.pool.rx) ** 2 + ((z - WF.pool.z) / WF.pool.rz) ** 2 < 1,
    spots: (r) => ({ x: PADDOCK.x0 + 7 + r() * (PADDOCK.x1 - PADDOCK.x0 - 14), z: PADDOCK.z0 + 7 + r() * (PADDOCK.z1 - PADDOCK.z0 - 14) }),
    guard: { x: 74, z: Z(315), facing: Math.PI / 2, country: 'brazil', costume: 'footballer' },
    labelSigns(eggs) {
      const p = PADDOCK;
      const inside = eggs.filter((e) => e.x > p.x0 && e.x < p.x1 && e.z > p.z0 && e.z < p.z1 && !e.titan).map((e) => e.power).sort((a, b) => a - b);
      putLabel(inside.length ? inside[Math.floor(inside.length / 2)] : zone.strength);
    },
  };
}
