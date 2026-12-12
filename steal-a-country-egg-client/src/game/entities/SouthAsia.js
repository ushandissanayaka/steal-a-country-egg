// Stage 9, South Asia, after the reference video: bright lime grass, studded like the rest of the
// world, with a path of cream tiles down the middle.
//  - great banyan trees with purple-grey trunks, roots hanging from their crowns and coloured thread
//    tied round them;
//  - pink two-storey houses: dark timber framing, yellow shutters, a blue lattice veranda below, a
//    wooden balcony above, little yellow domed pavilions on the roof corners and pennants; a low pink
//    wall round the yard, its gate hung with a marigold garland;
//  - poles of prayer flags on heaps of stones, tall dark cypresses, marigold bushes, resting cows;
//  - the egg paddock: pale sand behind an orange fence, its sign, and a man in a kurta and turban
//    asleep in it.

import * as THREE from 'three';
import { addLamp } from '../systems/NightLights.js';
import { ChunkedVoxels, Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { rng } from '../util/geometry.js';
import { banyan } from './SoutheastAsia.js';
import { buildPaddock, tilePath } from './paddockKit.js';
import { addGrassTuft } from './GardenDecor.js';

const pick = (rand, list) => list[Math.floor(rand() * list.length)];

const GRASS = '#d8f040';
const PINK = ['#f4a8b8', '#f0a0b2', '#f8b4c2'];
const TIMBER = '#6a3a24';
const FLAGS = ['#2a6ad8', '#ffffff', '#e8302a', '#3ab83a', '#ffd21f'];

// ---------------------------------------------------------------- pieces

// A tall cypress: a dark green cone of stacked layers on a short trunk.
function cypress(v, x, z, s, rand) {
  v.box(x, 0, z, 0.8 * s, 2 * s, 0.8 * s, '#6a4a2a');
  for (let k = 0; k < 9; k++) {
    const w = (3.6 - k * 0.32) * s;
    v.box(x + (rand() - 0.5) * 0.3, (1.5 + k * 1.4) * s, z + (rand() - 0.5) * 0.3, w, 1.6 * s, w, pick(rand, ['#2f8a3a', '#3a9a40', '#277a32']), { ry: rand() });
  }
}

// A pole of prayer flags: a heap of stones, a wooden pole, and a string of little coloured flags
// running from its top down to a stake in the ground.
function prayerFlags(v, x, z, ry, rand, s = 1) {
  for (let i = 0; i < 8; i++) v.box(x + (rand() - 0.5) * 3 * s, 0, z + (rand() - 0.5) * 3 * s, (1.4 + rand()) * s, (0.8 + rand() * 0.8) * s, (1.2 + rand()) * s, pick(rand, ['#d8d8d4', '#c8c8c4', '#e8e8e4']), { ry: rand() * 3 });
  v.box(x, 0, z, 0.5 * s, 9 * s, 0.5 * s, '#7a4a26');
  const ex = x + Math.cos(ry) * 12 * s, ez = z - Math.sin(ry) * 12 * s, n = 10;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n, px = x + (ex - x) * t, pz = z + (ez - z) * t, py = (8.8 - t * 7.8 - Math.sin(t * Math.PI) * 1.2) * s;
    v.box(px, py - 1 * s, pz, 0.9 * s, 0.9 * s, 0.08 * s, FLAGS[i % FLAGS.length], { ry });
  }
  v.box((x + ex) / 2, 4.3 * s, (z + ez) / 2, 12.3 * s, 0.1 * s, 0.1 * s, '#3a2a1a', { ry, rz: Math.atan2(7.8, 12) });
  v.box(ex, 0, ez, 0.3 * s, 1.2 * s, 0.3 * s, '#7a4a26');
}

function marigolds(v, x, z, rand) {
  v.box(x, 0, z, 3, 1, 3, '#3a9a30');
  for (let i = 0; i < 10; i++) v.box(x + (rand() - 0.5) * 2.6, 1, z + (rand() - 0.5) * 2.6, 0.6, 0.5, 0.6, pick(rand, ['#ff9a1a', '#ffc21a', '#ff7a1a']));
}

// A white cow lying in the grass, legs tucked under, a hump, short horns.
function cow(v, x, z, ry, k = 1) {
  const c = Math.cos(ry), s = Math.sin(ry);
  const at = (lx, lz) => [x + c * lx * k + s * lz * k, z - s * lx * k + c * lz * k];
  const box = (lx, y, lz, w, h, d, col) => { const [px, pz] = at(lx, lz); v.box(px, y * k, pz, w * k, h * k, d * k, col, { ry }); };
  box(0, 0, 0, 3.4, 2.4, 6, '#f4f2ec');
  box(0, 2.4, 1.6, 2, 1, 1.6, '#e8e4dc');
  box(0, 1.6, 3.6, 1.8, 1.8, 2, '#f4f2ec');
  box(0, 1.7, 4.7, 1.2, 0.9, 0.6, '#e8b8b0');
  for (const sx of [-0.6, 0.6]) { box(sx, 3.4, 3.4, 0.3, 0.8, 0.3, '#3a3a3a'); box(sx * 1.6, 2.7, 3.3, 0.6, 0.35, 0.3, '#e8e4dc'); }
  box(0, 0.5, -3.1, 0.3, 1.4, 0.3, '#e8e4dc');
}

// A pink two-storey house (front +z): timber-framed pink walls, windows with yellow shutters, a door,
// a veranda across the front with a blue lattice rail, a wooden balcony above it, a flat roof with a
// parapet, yellow domed pavilions on its corners, and pennants on a pole.
function buildPinkHouse(rand) {
  const v = new Voxels();
  const W = 22, D = 14, H1 = 8, H2 = 7;
  v.box(0, 0, 0, W + 1, 0.8, D + 6, '#d8c8b0');
  for (const [y, h] of [[0.8, H1], [0.8 + H1, H2]]) {
    v.box(0, y, 0, W, h, D, pick(rand, PINK));
    v.box(0, y + h - 0.5, 0, W + 0.3, 0.5, D + 0.3, TIMBER);
    for (let i = 0; i <= 5; i++) {
      const x = -W / 2 + (i * W) / 5;
      v.box(x, y, D / 2 + 0.05, 0.5, h, 0.3, TIMBER);
      v.box(x, y, -D / 2 - 0.05, 0.5, h, 0.3, TIMBER);
    }
    for (const sx of [-1, 1]) for (let i = 0; i <= 3; i++) v.box(sx * (W / 2 + 0.05), y, -D / 2 + (i * D) / 3, 0.3, h, 0.5, TIMBER);
  }
  const win = (x, y) => {
    v.box(x, y, D / 2 + 0.15, 1.6, 2.4, 0.2, '#3a2a3a');
    v.box(x, y + 1.1, D / 2 + 0.2, 0.15, 1.3, 0.1, '#ffffff');
    for (const sx of [-1, 1]) v.box(x + sx * 1.3, y, D / 2 + 0.25, 1, 2.4, 0.2, '#ffd23a');
  };
  for (const x of [-6.6, 6.6]) win(x, 3);
  for (const x of [-6.6, 0, 6.6]) win(x, H1 + 3.2);
  v.box(0, 0.8, D / 2 + 0.15, 2.6, 4.8, 0.3, '#a8282a');
  v.box(0, 5.6, D / 2 + 0.2, 3.2, 0.5, 0.4, TIMBER);
  // the veranda and its blue lattice rail; the balcony over it
  v.box(0, 0.8, D / 2 + 2.6, W, 0.3, 5, '#b88a5a');
  for (let i = 0; i < 22; i++) {
    const x = -W / 2 + 0.5 + i * (W - 1) / 21;
    if (Math.abs(x) < 2) continue;
    v.box(x, 1.1, D / 2 + 5, 0.25, 2, 0.25, '#3a6ad8', { rz: i % 2 ? 0.5 : -0.5 });
  }
  v.box(0, 3, D / 2 + 5, W, 0.3, 0.4, '#3a6ad8');
  for (const sx of [-1, 1]) for (const x of [W / 2 - 0.4, W / 6]) v.box(sx * x, 1.1, D / 2 + 5, 0.5, H1 - 0.3, 0.5, TIMBER);
  v.box(0, H1 + 0.8, D / 2 + 2.6, W + 0.6, 0.5, 5.4, '#8a5a32');
  for (let i = 0; i < 24; i++) v.box(-W / 2 + 0.5 + i * (W - 1) / 23, H1 + 1.3, D / 2 + 5.1, 0.25, 1.8, 0.25, '#8a5a32');
  v.box(0, H1 + 3.1, D / 2 + 5.1, W, 0.3, 0.4, '#8a5a32');
  for (let i = 0; i < 8; i++) v.box(-W / 2 + 1.5 + i * 2.7, H1 + 0.4, D / 2 + 5.2, 1.6, 0.5, 0.1, FLAGS[i % FLAGS.length]);
  // the roof: parapet, pavilions on the corners, a pennant pole
  const ry = 0.8 + H1 + H2;
  for (const sz of [-1, 1]) v.box(0, ry, sz * (D / 2 - 0.3), W, 1, 0.6, PINK[2]);
  for (const sx of [-1, 1]) v.box(sx * (W / 2 - 0.3), ry, 0, 0.6, 1, D, PINK[2]);
  for (const [sx, sz] of [[-1, 1], [1, 1], [-1, -1]]) {
    const cx = sx * (W / 2 - 2.2), cz = sz * (D / 2 - 2.2);
    for (const [px, pz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) v.box(cx + px * 1.1, ry, cz + pz * 1.1, 0.4, 2.6, 0.4, '#ffd23a');
    v.box(cx, ry + 2.6, cz, 3.2, 0.4, 3.2, '#ffc21a');
    v.box(cx, ry + 3, cz, 2.4, 0.8, 2.4, '#ffd23a');
    v.box(cx, ry + 3.8, cz, 1.4, 0.6, 1.4, '#ffd23a');
    v.box(cx, ry + 4.4, cz, 0.3, 0.8, 0.3, '#e8a018');
  }
  v.box(4, ry, -2, 0.25, 6, 0.25, '#8a5a32');
  v.box(5, ry + 5, -2, 2, 1.2, 0.1, '#e8302a', { rz: -0.2 });
  const g = new THREE.Group();
  g.add(v.mesh());
  return g;
}

// A low pink wall round a yard in front of a house (local, front +z), with a gate in the middle under
// a marigold garland strung between two yellow pillars.
function yardWall(v, rand) {
  const W = 34, D = 22, H = 2.4;
  const seg = (ax, az, bx, bz) => {
    const len = Math.hypot(bx - ax, bz - az), alongX = Math.abs(bx - ax) > 0.1;
    v.box((ax + bx) / 2, 0, (az + bz) / 2, alongX ? len : 1.2, H, alongX ? 1.2 : len, PINK[0]);
    v.box((ax + bx) / 2, H, (az + bz) / 2, alongX ? len + 0.3 : 1.5, 0.4, alongX ? 1.5 : len + 0.3, '#f8c4d0');
  };
  seg(-W / 2, -2, -W / 2, D);
  seg(W / 2, -2, W / 2, D);
  seg(-W / 2, D, -3.5, D);
  seg(3.5, D, W / 2, D);
  for (const sx of [-1, 1]) {
    v.box(sx * 3.2, 0, D, 1.8, 4.6, 1.8, '#ffd23a');
    v.box(sx * 3.2, 4.6, D, 2.2, 0.5, 2.2, '#f0b818');
  }
  for (let i = 0; i < 12; i++) {
    const t = (i + 0.5) / 12, x = -3 + 6 * t, y = 4.2 - Math.sin(t * Math.PI) * 1.4;
    v.box(x, y, D + 0.9, 0.7, 0.7, 0.7, i % 2 ? '#ff9a1a' : '#ffc21a');
  }
  v.box(-10, 0, D - 3, 5, 0.12, 3, '#e8d4a8');
}

// ---------------------------------------------------------------- the stage

export function buildSouthAsia(scene, physics, zone) {
  const stud = new ChunkedVoxels(160);
  const flat = new ChunkedVoxels(160);
  const rand = rng(9909);
  const HX = WORLD.halfX;
  const Z = (d) => zone.maxZ - d;
  const taken = [];
  const take = (x, z, r) => taken.push({ x, z, r });
  const P = { x0: 26, x1: 88, z0: Z(702), z1: Z(640) };
  const pad = buildPaddock(stud, scene, physics, zone, P, { floor: '#fff6e0', edge: '#f0e0b8', post: '#ff8a10', rail: '#ffa82a' });
  const free = (x, z, r) => Math.abs(x) > 9 + r && !taken.some((t) => Math.hypot(t.x - x, t.z - z) < t.r + r) && !pad.contains(x, z, r);
  const place = (obj, x, z, ry = 0, s = 1) => {
    obj.position.set(x, 0, z);
    obj.rotation.y = ry;
    obj.scale.multiplyScalar(s);
    scene.add(obj);
    return obj;
  };

  const ground = new Voxels();
  ground.box(0, -0.2, (zone.maxZ + zone.minZ) / 2, HX * 2, 0.27, zone.depth, GRASS);
  scene.add(ground.mesh({ castShadow: false }));
  for (let i = 0; i < 70; i++) {
    const x = (rand() * 2 - 1) * (HX - 10), z = Z(5 + rand() * (zone.depth - 10));
    if (Math.abs(x) < 10) continue;
    flat.box(x, 0.075, z, 6 + rand() * 12, 0.02, 4 + rand() * 8, rand() < 0.5 ? '#e8f860' : '#b8e030', { ry: rand() });
  }
  tilePath(stud, zone, rand, ['#f4f0e0', '#ece6d0', '#fbf8ec', '#e4dcc4']);

  // lamp pillars down both sides of the path: a pink stone foot, a brass pillar wound with a marigold
  // garland, and on top a little domed pavilion (a chhatri) with a lamp glowing inside, its flame
  // warm orange behind four slim pillars
  const glow = new Voxels();
  for (let d = 22, i = 0; d < zone.depth - 10; d += 40, i++) {
    for (const side of [-1, 1]) {
      const x = side * 11, z = Z(d);
      if (!free(x, z, 1.8)) continue;
      stud.box(x, 0, z, 3, 0.8, 3, '#f0a0b8');
      stud.box(x, 0.8, z, 2.2, 0.6, 2.2, '#f8c0d0');
      stud.box(x, 1.4, z, 1, 8.6, 1, '#d8a030');
      for (const y of [1.6, 5, 9.6]) stud.box(x, y, z, 1.4, 0.4, 1.4, '#f0c040');
      for (let y = 2.2; y < 9.4; y += 0.6) {
        const a = y * 1.9;
        stud.box(x + Math.cos(a) * 0.62, y, z + Math.sin(a) * 0.62, 0.45, 0.45, 0.45, y % 1.2 < 0.6 ? '#ff8a10' : '#ffc21a');
      }
      stud.box(x, 10, z, 3, 0.5, 3, '#f8c0d0');
      for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) stud.box(x + dx * 1.1, 10.5, z + dz * 1.1, 0.35, 2.6, 0.35, '#f0c040');
      glow.box(x, 10.6, z, 1.1, 1.5, 1.1, '#ffb040');
      glow.box(x, 11.9, z, 0.5, 0.8, 0.5, '#fff0a0');
      stud.box(x, 13.1, z, 3.2, 0.5, 3.2, '#f0c040');
      stud.box(x, 13.6, z, 2.4, 0.8, 2.4, '#ffd23a');
      stud.box(x, 14.4, z, 1.4, 0.7, 1.4, '#ffd23a');
      stud.box(x, 15.1, z, 0.4, 1, 0.4, '#ff8a10');
      addLamp(x, 11.6, z, '#ffb040', { r: 13, size: 1.1 });
      physics.addCircle(x, z, 1.5);
      take(x, z, 3.5);
    }
  }

  // the pink houses and their yards, facing the path
  // (a house is about 22 tall at scale 1, so 57 and 66 here; its yard reaches 23 toward the path)
  for (const [x, d, s] of [[112, 110, 2.6], [-114, 520, 3.0]]) {
    const ry = x < 0 ? Math.PI / 2 : -Math.PI / 2;
    const yard = new Voxels();
    yardWall(yard, rand);
    const yg = new THREE.Group();
    yg.add(yard.mesh());
    place(yg, x, Z(d), ry, s);
    place(buildPinkHouse(rand), x, Z(d), ry, s);
    const hd = 11 * s, hw = 7 * s;
    physics.addBox(x - hw, x + hw, Z(d) - hd, Z(d) + hd);
    take(x - Math.sign(x) * 8 * s, Z(d), 20 * s);
  }

  // banyans: about 17 tall at scale 1 under a crown about 13 in radius, so 37 to 51 here; each stands
  // far enough out that its crown stays off the path and inside the walls
  for (const [x, d, s] of [[-90, 50, 2.8], [-60, 200, 2.4], [100, 290, 3.0], [-95, 345, 2.8], [60, 440, 2.2], [100, 560, 2.6], [-90, 700, 3.0], [95, 820, 2.8], [-80, 870, 2.4]]) {
    if (!free(x, Z(d), 6)) continue;
    banyan(stud, x, Z(d), s, rand);
    physics.addCircle(x, Z(d), 2.2 * s);
    take(x, Z(d), 13 * s);
  }
  // cypresses, in twos and threes: about 14 tall at scale 1, so 43 to 64 here, tall narrow spires
  // rising over the banyans
  for (const [x, d] of [[130, 215], [-130, 260], [130, 680], [-36, 610], [40, 760], [36, 895], [-132, 790]]) {
    for (let i = 0; i < 2 + Math.floor(rand() * 2); i++) {
      const px = x + (rand() - 0.5) * 16, pz = Z(d) + (rand() - 0.5) * 16, s = 3 + rand() * 1.5;
      if (!free(px, pz, 2)) continue;
      cypress(stud, px, pz, s, rand);
      physics.addCircle(px, pz, 0.6 * s);
      take(px, pz, 1.5 * s);
    }
  }
  // prayer flags (twice the size), marigolds, cows (two and a half times)
  for (const [x, d, ry] of [[26, 60, 0.4], [-30, 400, 2.6], [30, 560, -0.3], [-40, 760, 0.8]]) {
    prayerFlags(stud, x, Z(d), ry, rand, 2);
    physics.addCircle(x, Z(d), 3);
    take(x, Z(d), 14);
  }
  for (const [x, d, ry] of [[-60, 110, 0.6], [80, 370, 2.2], [-80, 640, -0.8]]) {
    if (!free(x, Z(d), 4)) continue;
    cow(stud, x, Z(d), ry, 2.5);
    physics.addCircle(x, Z(d), 2.6 * 2.5);
    take(x, Z(d), 12);
  }
  for (let n = 0, tries = 0; n < 16 && tries < 300; tries++) {
    const x = (rand() * 2 - 1) * (HX - 8), z = Z(10 + rand() * (zone.depth - 20));
    if (!free(x, z, 2)) continue;
    n++;
    marigolds(stud, x, z, rand);
    take(x, z, 3);
  }
  for (let n = 0, tries = 0; n < 140 && tries < 1500; tries++) {
    const x = (rand() * 2 - 1) * (HX - 4), z = Z(4 + rand() * (zone.depth - 8));
    if (!free(x, z, 1)) continue;
    n++;
    addGrassTuft(flat, x, z, 1.4, rand);
  }

  const meshes = [...stud.meshes((v) => v.mesh()), ...flat.meshes((v) => v.mesh({ flat: true })), glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true }) })];
  meshes.forEach((m) => scene.add(m));

  return {
    meshes,
    update: () => {},
    inWater: () => false,
    spots: pad.spots,
    // the paddock's guard: a man in a kurta and turban asleep in its back corner, under India's flag
    guard: { x: 80, z: Z(695), facing: Math.PI / 2, country: 'india', costume: 'kurta' },
    labelSigns: pad.labelSigns,
  };
}
