// Stage 8, the Sakura Zone, as in the reference video: a pale pink and white floor, walls of white
// stone under drapes of cherry blossom, hung with red paper lanterns and golden plaques, a clear blue
// canal with koi swimming in it across the start of the zone and a red arched bridge with a wooden
// deck and gold caps on its posts, and past it two temples: a tall pagoda (white walls framed in red,
// deep blue roofs trimmed in white, a golden spire) and a shrine hall (red and white, under a blue
// roof with gold edges) behind a great red torii gate. Cherry trees in blossom, stone lanterns,
// bamboo and lanterns on posts stand all about. A great white kitsune with red markings, horn-like
// ears and many tails fanned up behind it guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { glowSprite } from '../util/realistic.js';
import { canalZ } from '../../shared/gameData.js';
import { canalAndBridge, sheenFor, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, joint, Geo, V } from '../util/stageKit.js';

const PINK = ['#ff9ad2', '#ffb8de', '#ff7fc4', '#ffd0ea', '#f590c8'];
const RED = '#e0141e', ROOFC = '#2a48b8', ROOFC2 = '#3a5ad0', TRIM = '#ffffff';

export const SAKURA_PLACES = {
  pagoda: { x: -98, z: -3905 },
  hall: { x: 92, z: -4130 },
  K: 1.7, // both temples are built this much bigger than their plan
  toriis: [[0, -3790], [92, -4045, 2], [-60, -4300]],
};

function cherryTree(vox, x, z, s, rand) {
  const trunk = '#5a3a3a';
  vox.box(x, 0, z, 2.2 * s, 7 * s, 2.2 * s, trunk);
  vox.box(x + 1.2 * s, 5 * s, z, 1.4 * s, 4 * s, 1.4 * s, trunk, { rz: -0.5 });
  vox.box(x - 1.2 * s, 5.5 * s, z + 0.6 * s, 1.3 * s, 3.6 * s, 1.3 * s, trunk, { rz: 0.5 });
  // the blossom: big overlapping blocks in several pinks, with a few white
  const blobs = 9;
  for (let i = 0; i < blobs; i++) {
    const a = rand() * Math.PI * 2, r = rand() * 4.5 * s;
    const w = (5 + rand() * 4) * s;
    vox.box(x + Math.cos(a) * r, (8 + rand() * 4) * s, z + Math.sin(a) * r, w, w * 0.75, w, i === 3 ? '#fff0f8' : PINK[Math.floor(rand() * PINK.length)]);
  }
  for (let i = 0; i < 10; i++) { // fallen petals
    const a = rand() * Math.PI * 2, r = (3 + rand() * 7) * s;
    vox.box(x + Math.cos(a) * r, 0, z + Math.sin(a) * r, 0.9, 0.12, 0.9, PINK[i % 5], { ry: rand() * 3 });
  }
}

function pagoda(vox, sprites, physics, { x, z }) {
  const tiers = 5;
  let y = 0;
  vox.box(x, 0, z, 30, 2, 30, '#e8e2ee');
  y = 2;
  for (let t = 0; t < tiers; t++) {
    const w = 20 - t * 2.8, h = 8 - t * 0.6;
    vox.box(x, y, z, w, h, w, '#fff6ee');                    // the walls
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.box(x + dx * (w / 2 - 0.6), y, z + dz * (w / 2 - 0.6), 1.4, h, 1.4, RED); // red posts
    for (const sd of [-1, 1]) { // red-framed windows with dark panes, on every side
      for (const off of [-w * 0.25, w * 0.25]) {
        vox.box(x + off, y + 1.6, z + sd * (w / 2 + 0.05), 3.2, h - 3.2, 0.4, RED);
        vox.box(x + off, y + 2.2, z + sd * (w / 2 + 0.2), 2, h - 4.4, 0.3, '#1a1a2a');
        vox.box(x + sd * (w / 2 + 0.05), y + 1.6, z + off, 0.4, h - 3.2, 3.2, RED);
        vox.box(x + sd * (w / 2 + 0.2), y + 2.2, z + off, 0.3, h - 4.4, 2, '#1a1a2a');
      }
    }
    // the roof: wide and dark, its corners turned up
    const rw = w + 9;
    vox.box(x, y + h - 0.3, z, rw + 0.6, 0.5, rw + 0.6, TRIM);
    vox.box(x, y + h, z, rw, 1.4, rw, ROOFC);
    vox.box(x, y + h + 1.4, z, rw - 4, 1.4, rw - 4, ROOFC2);
    vox.box(x, y + h + 2.8, z, rw - 8, 0.4, rw - 8, TRIM);
    for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.box(x + dx * rw / 2, y + h + 1, z + dz * rw / 2, 2, 1.6, 2, ROOFC2, { ry: Math.PI / 4 });
    // a lantern hanging from each corner of the lowest two roofs
    if (t < 2) {
      for (const [dx, dz] of [[-1, 1], [1, 1]]) {
        const lx = x + dx * (rw / 2 - 1), lz = z + dz * (rw / 2 - 1);
        vox.box(lx, y + h - 4, lz, 1.8, 2.4, 1.8, RED);
        vox.box(lx, y + h - 1.6, lz, 1.2, 0.4, 1.2, '#ffd23a');
        const g = glowSprite('#ff6a4a', 7, 0.5); g.position.set(lx, y + h - 2.8, lz); sprites.push(g);
      }
    }
    y += h + 2.8;
  }
  for (let k = 0; k < 4; k++) vox.box(x, y + k * 1.6, z, 1.2, 1.6, 1.2, k % 2 ? '#ffd23a' : '#c89a1a'); // the golden spire
  vox.box(x, y + 6.4, z, 2, 2, 2, '#ffd23a');
  physics.addBox(x - 11, x + 11, z - 11, z + 11);
}

// The shrine hall: on a stone platform with steps, walls of white panels framed in red with dark
// lattice windows, a deep blue roof with gold edges and turned-up corners, and a gold crest.
function shrineHall(vox, sprites, physics, { x, z }) {
  const W = 30, D = 22, H = 12;
  vox.box(x, 0, z, W + 8, 2.4, D + 8, '#d8d2e2');
  for (let i = 0; i < 3; i++) vox.box(x, 0, z + D / 2 + 4 + 1.2 + i * 1.4, 10, 2.4 - i * 0.8, 1.4, '#e2dcec');
  vox.box(x, 2.4, z, W, H, D, '#fffaf4');
  for (let p = 0; p <= 4; p++) { // red posts and beams
    const px = x - W / 2 + (p / 4) * W;
    vox.box(px, 2.4, z + D / 2 + 0.2, 1.4, H, 1.4, RED);
    vox.box(px, 2.4, z - D / 2 - 0.2, 1.4, H, 1.4, RED);
  }
  vox.box(x, 2.4 + H - 1.4, z + D / 2 + 0.3, W + 1, 1.4, 1, RED);
  vox.box(x, 2.4 + 3, z + D / 2 + 0.3, W + 1, 0.8, 1, RED);
  for (let wi = 0; wi < 4; wi++) { // lattice windows and the dark doorway in the middle
    const wx = x - W / 2 + (wi + 0.5) * (W / 4);
    if (wi === 1 || wi === 2) { vox.box(wx, 2.4, z + D / 2 + 0.25, 5, 8, 0.4, '#2a1a1a'); continue; }
    vox.box(wx, 5.6, z + D / 2 + 0.25, 4.4, 4.4, 0.4, '#3a2a2a');
    for (let k = -1; k <= 1; k++) { vox.box(wx + k * 1.4, 5.6, z + D / 2 + 0.4, 0.3, 4.4, 0.3, RED); vox.box(wx, 6.6 + (k + 1) * 1.2, z + D / 2 + 0.4, 4.4, 0.3, 0.3, RED); }
  }
  const ry = 2.4 + H;
  vox.box(x, ry, z, W + 10, 0.8, D + 10, '#ffd23a');          // gold edge
  vox.box(x, ry + 0.8, z, W + 8, 2, D + 8, ROOFC);
  vox.box(x, ry + 2.8, z, W + 2, 2, D + 2, ROOFC2);
  vox.box(x, ry + 4.8, z, W - 6, 1.8, D - 8, ROOFC);
  vox.box(x, ry + 6.6, z, W - 4, 1, 2.4, '#ffd23a');           // the ridge
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.box(x + dx * (W / 2 + 5), ry + 1.4, z + dz * (D / 2 + 5), 2.4, 1.6, 2.4, ROOFC2, { ry: Math.PI / 4 });
  vox.box(x, ry + 2, z + D / 2 + 4.2, 4, 3, 0.5, '#ffd23a');     // the crest over the door
  for (const sd of [-1, 1]) { // lanterns hanging either side of the door
    vox.box(x + sd * 9, 9, z + D / 2 + 2, 2, 2.8, 2, RED);
    const g = glowSprite('#ff6a4a', 7, 0.5); g.position.set(x + sd * 9, 10.4, z + D / 2 + 2); sprites.push(g);
  }
  physics.addSurface(x - W / 2 - 4, x + W / 2 + 4, z - D / 2 - 4, z + D / 2 + 4, 2.4);
  physics.addBox(x - W / 2, x + W / 2, z - D / 2, z + D / 2);
}

function torii(vox, physics, x, z, s = 1) {
  const W = 22 * s, H = 18 * s;
  for (const sd of [-1, 1]) {
    vox.box(x + sd * W * 0.36, 0, z, 2 * s, H, 2 * s, RED);
    vox.box(x + sd * W * 0.36, 0, z, 2.8 * s, 1.6 * s, 2.8 * s, '#2a2a2a');
    physics.addCircle(x + sd * W * 0.36, z, 1.3 * s);
  }
  vox.box(x, H * 0.75, z, W * 0.85, 1.4 * s, 1.4 * s, RED);       // the tie beam
  vox.box(x, H, z, W, 1.6 * s, 2.4 * s, RED);                      // the top beam
  vox.box(x, H + 1.6 * s, z, W + 2 * s, 1.2 * s, 2.8 * s, '#1a1a1a');
  for (const sd of [-1, 1]) vox.box(x + sd * (W / 2 + 0.6 * s), H + 1.9 * s, z, 2 * s, 1 * s, 2.8 * s, '#1a1a1a', { rz: sd * 0.25 }); // turned-up ends
  vox.box(x, H * 0.75 + 1.4 * s, z, 2 * s, H * 0.25 - 1.4 * s, 0.8 * s, '#1a1a1a'); // the name plaque
}

function stoneLantern(vox, sprites, x, z, s = 1) {
  const c = '#c8c4cc', c2 = '#b4b0ba';
  vox.box(x, 0, z, 3 * s, 0.8 * s, 3 * s, c2);
  vox.box(x, 0.8 * s, z, 1.2 * s, 3.2 * s, 1.2 * s, c);
  vox.box(x, 4 * s, z, 2.6 * s, 0.6 * s, 2.6 * s, c2);
  vox.box(x, 4.6 * s, z, 2 * s, 2 * s, 2 * s, '#ffe4a0');
  vox.box(x, 6.6 * s, z, 3.4 * s, 0.8 * s, 3.4 * s, c);
  vox.box(x, 7.4 * s, z, 1.4 * s, 0.8 * s, 1.4 * s, c2);
  const g = glowSprite('#ffd080', 5 * s, 0.5); g.position.set(x, 5.6 * s, z); sprites.push(g);
}

function lanternPost(vox, sprites, x, z) {
  vox.box(x, 0, z, 0.8, 11, 0.8, '#3a2a2a');
  vox.box(x + 1.6, 10.4, z, 3.6, 0.5, 0.5, '#3a2a2a');
  vox.box(x + 3, 6.6, z, 2.4, 3.2, 2.4, RED);
  vox.box(x + 3, 9.8, z, 1.6, 0.4, 1.6, '#ffd23a');
  vox.box(x + 3, 6.2, z, 1.6, 0.4, 1.6, '#ffd23a');
  const g = glowSprite('#ff6a4a', 8, 0.5); g.position.set(x + 3, 8.2, z); sprites.push(g);
}

function bamboo(vox, x, z, s, rand) {
  const poles = 4 + Math.floor(rand() * 4);
  for (let p = 0; p < poles; p++) {
    const px = x + (rand() - 0.5) * 4 * s, pz = z + (rand() - 0.5) * 4 * s, h = (12 + rand() * 8) * s;
    for (let y = 0; y < h; y += 2.4 * s) {
      vox.box(px, y, pz, 0.9 * s, 2.3 * s, 0.9 * s, (y / (2.4 * s)) % 2 < 1 ? '#5ac83a' : '#4ab42e');
      vox.box(px, y + 2.2 * s, pz, 1.05 * s, 0.25 * s, 1.05 * s, '#3a8a2a');
    }
    for (let l = 0; l < 3; l++) vox.box(px + 1.2 * s, h - l * 3 * s, pz, 2.6 * s, 0.25 * s, 0.9 * s, '#6ad84a', { ry: rand() * 3, rz: -0.4 });
  }
}

// Red paper lanterns hanging from the top of the wall's face.
// A Japanese paper lantern (chochin) hanging from an iron bracket on the wall's face: a round body of
// red or yellow paper, fat in the middle, ribbed with dark bamboo hoops, black lacquered caps top and
// bottom, a painted band round its middle and a tassel; it glows.
function chochin(vox, sprites, side, z, y, s, color) {
  const X = 150, cx = side * (X - 3.4 * s);
  vox.box(side * (X - 0.8), y + 6.2 * s, z, 1.6, 0.5, 0.5, '#2a2a2a');                  // the bracket
  vox.box(side * (X - 2.4 * s), y + 6.2 * s, z, 3.2 * s, 0.4, 0.4, '#2a2a2a');
  vox.box(cx, y + 5.2 * s, z, 0.3, 1.2 * s, 0.3, '#2a2a2a');                               // the cord
  vox.box(cx, y + 4.4 * s, z, 2.2 * s, 0.8 * s, 2.2 * s, '#1a1a1a');                       // top cap
  vox.box(cx, y - 0.4 * s, z, 2.2 * s, 0.8 * s, 2.2 * s, '#1a1a1a');                       // bottom cap
  const rows = 6;
  for (let r = 0; r < rows; r++) {
    const t = (r + 0.5) / rows, w = (2.4 + Math.sin(t * Math.PI) * 1.6) * s;
    vox.box(cx, y + 0.4 * s + r * (4 / rows) * s, z, w, (4 / rows) * s - 0.06, w, color);
    vox.box(cx, y + 0.4 * s + (r + 1) * (4 / rows) * s - 0.1, z, w + 0.06, 0.08, w + 0.06, '#8a4a2a'); // bamboo hoop
  }
  vox.box(cx, y + 1.9 * s, z, 4.1 * s, 0.9 * s, 4.1 * s, color === '#ffd23a' ? '#e0141e' : '#ffd23a'); // the painted band
  vox.box(cx, y - 1.6 * s, z, 0.5 * s, 1.2 * s, 0.5 * s, color === '#ffd23a' ? '#e0141e' : '#ffd23a'); // tassel
  const g = glowSprite(color === '#ffd23a' ? '#ffd860' : '#ff5a3a', 10 * s, 0.5); g.position.set(cx, y + 2.2 * s, z); sprites.push(g);
}

// Lanterns along the wall: in pairs and threes at different heights, red and yellow taking turns.
function wallLantern(vox, sprites, side, z, rand, n) {
  const count = 1 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i++) {
    const color = (n + i) % 2 ? '#ffd23a' : '#e0141e';
    chochin(vox, sprites, side, z + (i - (count - 1) / 2) * 7, 22 + rand() * 14, 1.1 + rand() * 0.3, color);
  }
}

const SAKURA_TILES = () => tileSheet(3, (g, i, S) => {
  g.fillStyle = i === 0 ? '#ffd23a' : '#ffffff'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff8f0'; g.fillRect(10, 10, S - 20, S - 20);
  const cx = S / 2, cy = S / 2;
  if (i === 0) { // a fox mask
    g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(cx - 40, 30); g.lineTo(cx - 20, 50); g.lineTo(cx + 20, 50); g.lineTo(cx + 40, 30); g.lineTo(cx + 34, 80); g.lineTo(cx, 106); g.lineTo(cx - 34, 80); g.fill();
    g.strokeStyle = '#e0141e'; g.lineWidth = 5;
    g.beginPath(); g.moveTo(cx - 26, 66); g.lineTo(cx - 10, 72); g.stroke(); g.beginPath(); g.moveTo(cx + 26, 66); g.lineTo(cx + 10, 72); g.stroke();
    g.fillStyle = '#e0141e'; g.fillRect(cx - 36, 36, 8, 14); g.fillRect(cx + 28, 36, 8, 14); g.fillRect(cx - 4, 92, 8, 8);
  } else if (i === 1) { // a cherry blossom
    g.fillStyle = '#ff8fcf';
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2 - Math.PI / 2; g.beginPath(); g.arc(cx + Math.cos(a) * 22, cy + Math.sin(a) * 22, 20, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffd23a'; g.beginPath(); g.arc(cx, cy, 10, 0, Math.PI * 2); g.fill();
  } else { // a red cloud swirl
    g.strokeStyle = '#e0141e'; g.lineWidth = 7;
    for (const [ox, oy, r] of [[-18, 4, 18], [14, -6, 22], [24, 18, 14]]) { g.beginPath(); g.arc(cx + ox, cy + oy, r, Math.PI * 0.1, Math.PI * 1.7); g.stroke(); }
  }
});

export function buildSakura(scene, physics, zone) {
  const rand = rng(8881);
  const vox = new Voxels();
  const tiles = new Geo();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { pagoda: PG, toriis } = SAKURA_PLACES;

  const { hall: HL } = SAKURA_PLACES;
  // build the temples through a proxy that scales everything they place by K about their centre
  const scaled = ({ x: X, z: Z }) => {
    const K = SAKURA_PLACES.K;
    const sx = (x) => X + (x - X) * K, sz = (z) => Z + (z - Z) * K;
    return [{ box: (x, y, z, w, h, d, c, o) => vox.box(sx(x), y * K, sz(z), w * K, h * K, d * K, c, o) },
      { push: (sp) => { sp.position.set(sx(sp.position.x), sp.position.y * K, sz(sp.position.z)); sp.scale.multiplyScalar(K); sprites.push(sp); } },
      {
        addSurface: (a, b, c, d, h) => physics.addSurface(sx(a), sx(b), sz(c), sz(d), h * K),
        addBox: (a, b, c, d, top) => physics.addBox(sx(a), sx(b), sz(c), sz(d), top === undefined ? undefined : top * K),
        addCircle: (x, z, r) => physics.addCircle(sx(x), sz(z), r * K),
      }];
  };
  { const [v, sp, ph] = scaled(PG); pagoda(v, sp, ph, PG); }
  { const [v, sp, ph] = scaled(HL); shrineHall(v, sp, ph, HL); }
  for (const [x, z, s = 1.2] of toriis) torii(vox, physics, x, z, s);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || (Math.abs(x - PG.x) < 16 * SAKURA_PLACES.K + pad && Math.abs(z - PG.z) < 16 * SAKURA_PLACES.K + pad)
    || (Math.abs(x - HL.x) < 20 * SAKURA_PLACES.K + pad && Math.abs(z - HL.z) < 22 * SAKURA_PLACES.K + pad)
    || toriis.some(([tx, tz, s = 1.2]) => Math.abs(tx - x) < 13 * s + pad && Math.abs(tz - z) < 3 + pad);
  const spots = spotter(zone, rand, avoid);

  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 20; z > zone.minZ + 15; z -= 26 + rand() * 24) {
      const x = sd * (136 - rand() * 8);
      if (!spots.free(x, z, 7)) continue;
      if (rand() < 0.7) cherryTree(vox, x, z, 1.2 + rand() * 0.4, rand); else bamboo(vox, x, z, 1.1, rand);
      spots.take(x, z, 9);
    }
    let n = 0;
    for (let z = zone.maxZ - 30; z > zone.minZ + 25; z -= 24 + rand() * 12) wallLantern(vox, sprites, sd, z, rand, n++);
  }
  for (let i = 0; i < 18; i++) { const p = spots.find(8); if (p) cherryTree(vox, p[0], p[1], 1 + rand() * 0.5, rand); }
  for (let i = 0; i < 8; i++) { const p = spots.find(5); if (p) bamboo(vox, p[0], p[1], 0.9 + rand() * 0.3, rand); }
  for (let i = 0; i < 10; i++) { const p = spots.find(3); if (p) stoneLantern(vox, sprites, p[0], p[1], 1 + rand() * 0.3); }
  for (let i = 0; i < 8; i++) { const p = spots.find(4); if (p) lanternPost(vox, sprites, p[0], p[1]); }
  for (let i = 0; i < 60; i++) { // petals drifted over the floor
    const p = spots.find(1, { inner: 6 }); if (p) vox.box(p[0], 0, p[1], 0.9, 0.1, 0.9, PINK[i % 5], { ry: rand() * 3 });
  }

  // koi swimming along the canal
  const koiGroup = new THREE.Group();
  const kois = [];
  for (let i = 0; i < 14; i++) {
    const k = new THREE.Group();
    const c = ['#ff8a2a', '#ffffff', '#ff5a1a', '#ffd23a'][i % 4];
    const m = (col) => new THREE.MeshLambertMaterial({ color: col });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 1), m(c)); k.add(body);
    const spot = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.75, 0.8), m(i % 2 ? '#ffffff' : '#e8141e')); spot.position.x = 0.3; k.add(spot);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(1, 0.2, 1.3), m(c)); tail.position.x = -1.7; k.add(tail);
    k.userData = { x0: -140 + rand() * 280, speed: (4 + rand() * 4) * (rand() < 0.5 ? -1 : 1), off: (rand() - 0.5) * 8, phase: rand() * 6 };
    koiGroup.add(k); kois.push(k);
  }
  scene.add(koiGroup);

  const sheet = SAKURA_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: '#e0141e', inner: '#ffffff', every: 50 });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  scene.add(tileMesh(tiles, sheet));
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      for (const k of kois) {
        const u = k.userData;
        let x = u.x0 + u.speed * time;
        x = ((x + 145) % 290 + 290) % 290 - 145;
        k.position.set(x, -0.05, canalZ(zone, x) + u.off);
        k.rotation.y = u.speed > 0 ? 0 : Math.PI;
        k.children[2].rotation.y = Math.sin(time * 6 + u.phase) * 0.5;
      }
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.85 + 0.15 * Math.sin(time * 2 + i)); });
    },
  };
}

// ------------------------------------------------------------------ the kitsune

// A great white kitsune of blocks: a fox-wolf face with a long muzzle, red war-paint round its eyes
// and swirls of red on its cheeks, shoulders and flanks, tall dark red horn-like ears, a mane of white
// fur, legs with pink claws, and a fan of big white tails tipped in pink rising up behind it, each
// with a red swirl, that sway. When it attacks it rears and snaps.
export class Kitsune extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 20, reach: 32, room: 28, attackTime: 1.3, start: { x: -10, z: -4000 } });
    const W = '#ffffff', W2 = '#eef0f8', R = '#e0141e', DR = '#8a1a2a', PINKT = '#ff8fcf';
    const b = this.body;
    part(b, 8, 7, 15, W, V(0, 12, 0));
    part(b, 7, 2.5, 12, W2, V(0, 8.6, 0));
    for (const sd of [-1, 1]) { // red swirls on its flanks and shoulders
      part(b, 0.3, 3, 3, R, V(sd * 4.05, 13, -3)); part(b, 0.3, 1.2, 1.2, W, V(sd * 4.12, 13, -3));
      part(b, 0.3, 2.4, 2.4, R, V(sd * 4.05, 13, 4)); part(b, 0.3, 1, 1, W, V(sd * 4.12, 13, 4));
    }
    for (let i = 0; i < 8; i++) part(b, 3, 2.4, 2.4, i % 2 ? W : W2, V((i % 2 ? 1 : -1) * 2.6, 15 + (i % 3) * 0.6, 6 - i * 0.4), V(0.3, 0, (i % 2 ? 1 : -1) * 0.4)); // mane
    this.head = joint(b, V(0, 16, 8));
    part(this.head, 6, 5.4, 5.4, W, V(0, 0.8, 1.6));
    part(this.head, 3.6, 2.6, 4.6, W, V(0, -0.2, 6));
    part(this.head, 1.6, 1.2, 1, '#2a1a1a', V(0, 0.6, 8.4));                                  // nose
    for (const sd of [-1, 1]) {
      part(this.head, 1.8, 0.9, 0.3, R, V(sd * 1.6, 2.2, 4.35), V(0, 0, sd * 0.25));          // red war-paint
      part(this.head, 1.2, 0.8, 0.3, '#ff3a3a', V(sd * 1.6, 1.6, 4.4), null, 0.3, { emissive: '#ff1a1a', emissiveIntensity: 0.6 }); // eyes
      part(this.head, 0.3, 2, 2, R, V(sd * 3.05, 0.4, 2)); part(this.head, 0.3, 0.8, 0.8, W, V(sd * 3.12, 0.4, 2)); // cheek swirls
      const ear = joint(this.head, V(sd * 2, 3.6, 0.6));
      ear.rotation.z = -sd * 0.25; ear.rotation.x = -0.3;
      part(ear, 1.6, 4.4, 1.6, DR, V(0, 2.2, 0));
      part(ear, 1, 2, 1, '#5a0a1a', V(0, 4.8, -0.4), V(-0.4, 0, 0));
    }
    this.jaw = joint(this.head, V(0, -1.3, 4));
    part(this.jaw, 3, 1, 4, W2, V(0, -0.5, 2));
    for (const sd of [-1, 1]) part(this.jaw, 0.4, 0.8, 0.4, W, V(sd * 1, 0.2, 3.6));
    this.legs = [];
    for (const [z, front] of [[5, true], [-5, false]]) {
      for (const sd of [-1, 1]) {
        const hip = joint(b, V(sd * 3, 10, z));
        part(hip, 2.8, 5, 3, W, V(0, -2, 0));
        const knee = joint(hip, V(0, -4.4, 0));
        part(knee, 2.2, 5, 2.4, W2, V(0, -2.4, 0));
        part(knee, 2.8, 1, 3.2, W, V(0, -4.9, 0.6));
        for (let c = -1; c <= 1; c++) part(knee, 0.5, 0.6, 0.9, PINKT, V(c * 0.9, -5.1, 2.5));
        this.legs.push({ hip, knee, sd, front });
      }
    }
    // the tails: a fan of big plumes rising up behind
    this.tails = [];
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 1.8;
      const root = joint(b, V(0, 14, -7.5));
      root.rotation.z = a; root.rotation.x = -0.5;
      const seg1 = joint(root, V());
      part(seg1, 2.6, 7, 2.6, W, V(0, 3.5, 0));
      const seg2 = joint(seg1, V(0, 7, 0));
      part(seg2, 3.6, 7, 3.6, W, V(0, 3.5, 0));
      part(seg2, 0.3, 2.4, 2.4, R, V(1.85, 3.5, 0));
      part(seg2, 3, 2.6, 3, PINKT, V(0, 8, 0));
      this.tails.push({ root, seg1, seg2, a, i });
    }
    this.root.scale.setScalar(1.6);
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.sd > 0 ? Math.PI : 0) + (l.front ? 0 : Math.PI));
      l.hip.rotation.x = w * 0.5 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.55 * move;
    }
    const st = this.strike;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.5 * move + st * 2.5 + Math.sin(time * 1.4) * 0.12;
    this.body.rotation.x = -st * 0.3;
    this.jaw.rotation.x = 0.08 + st * 0.6 + (this.mode === 'chase' ? 0.15 : 0);
    let yaw = Math.sin(time * 0.6) * 0.25;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
    for (const t of this.tails) {
      t.root.rotation.z = t.a + Math.sin(time * 1.6 + t.i * 0.6) * 0.08;
      t.seg2.rotation.z = Math.sin(time * 2 + t.i) * 0.2;
    }
  }
}
