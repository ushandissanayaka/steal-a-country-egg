// Stage 12, the Crystal Zone, the last stage, as in the reference video: a checker floor of hot pink
// and white, walls of pale lilac stone bricks with a band of glowing cyan crystal running along them
// and crystals jutting from their tops, a cyan canal across the start of the zone with a white bridge
// railed in cyan, and past it crystal plants (tall leaf-like shards fanned out in pink, cyan,
// lilac and yellow), crystal lamp posts with a glowing orb, a giant geode (a great lilac sphere of
// faceted crystal plates) and a portal ring of stone, and clusters of crystal everywhere. A huge stone
// golem of lilac rock, bound in gold bands and studded with crystals, guards the eggs.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { glowSprite } from '../util/realistic.js';
import { canalAndBridge, sheenFor, spotter, Guardian, part, joint, V , fitHeight } from '../util/stageKit.js';
import { crystalCluster } from './Volcano.js';
import { trackWallTop } from './Walls.js';

const SHARDS = ['#ff8ad8', '#5ae8ff', '#c8b8ff', '#ffd23a', '#ff5ad8', '#8af0ff'];
const STONE = ['#c4a8f4', '#b096ec', '#d4c0fa', '#a488e4'];

export const CRYSTAL_PLACES = {
  geode: { x: 90, z: -7720 },
  ring: { x: -95, z: -7980 },
};

// ------------------------------------------------------------------ props

// A crystal plant: long flat shards fanned out from a base, each in its own colour, tipped lighter.
function crystalPlant(ice, x, z, s, rand) {
  const n = 6 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.4;
    const lean = 0.25 + rand() * 0.4, h = (8 + rand() * 9) * s, w = (1.6 + rand() * 1.2) * s;
    const c = SHARDS[Math.floor(rand() * SHARDS.length)];
    const rot = { ry: -a, rz: lean };
    ice.box(x + Math.cos(a) * 0.8 * s, 0, z + Math.sin(a) * 0.8 * s, w, h, w * 0.4, c, rot);
    ice.box(x + Math.cos(a) * (0.8 * s + Math.sin(lean) * h), Math.cos(lean) * h - 0.6, z + Math.sin(a) * (0.8 * s + Math.sin(lean) * h), w * 0.55, h * 0.2, w * 0.3, shade(c, 1.25), rot);
  }
  ice.box(x, 0, z, 2.4 * s, 1.4 * s, 2.4 * s, '#b8a8e0');
}

function lampPost(vox, sprites, x, z) {
  vox.box(x, 0, z, 3, 1.2, 3, '#b8a8e0');
  vox.box(x, 1.2, z, 1.2, 12, 1.2, '#e4dcf6');
  for (const y of [3, 8, 12.4]) vox.box(x, y, z, 1.6, 0.6, 1.6, '#ffd23a');
  vox.box(x, 13.2, z, 3.2, 3.2, 3.2, '#ffb8f0');
  vox.box(x, 16.4, z, 1.6, 1.6, 1.6, '#5ae8ff');
  const g = glowSprite('#ff8ae8', 9, 0.55); g.position.set(x, 14.8, z); sprites.push(g);
}

// The geode: a great sphere covered in faceted lilac plates, cracked open at the front to show a
// glowing crystal heart.
function geode(ice, vox, sprites, physics, { x, z }, rand) {
  const R = 17;
  for (let k = -6; k <= 6; k++) {
    const lat = (k / 6.5) * Math.PI / 2, y = R + Math.sin(lat) * R, rr = Math.cos(lat) * R;
    const n = Math.max(6, Math.round(rr * 0.9));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + k * 0.2;
      if (k > -3 && k < 3 && Math.abs(Math.atan2(Math.sin(a - Math.PI / 2), Math.cos(a - Math.PI / 2))) < 0.5) continue; // the crack
      const plate = (2 * Math.PI * rr) / n;
      vox.box(x + Math.cos(a) * rr, y - 1.4, z + Math.sin(a) * rr, plate + 0.4, 3, 1.6, STONE[(i + k + 8) % 4], { ry: -a + Math.PI / 2, rx: -lat * 0.8 });
    }
  }
  vox.box(x, 1, z, R * 1.4, R * 1.7, R * 1.4, '#a898d8'); // the solid inside
  for (let i = 0; i < 6; i++) { // the crystal heart showing through the crack
    const a = Math.PI / 2 + (rand() - 0.5) * 0.6;
    ice.box(x + Math.cos(a) * R * 0.75, R * 0.6 + rand() * R * 0.6, z + Math.sin(a) * R * 0.75, 3, 7 + rand() * 4, 3, SHARDS[i % 6], { rx: (rand() - 0.5) * 0.6, rz: (rand() - 0.5) * 0.6 });
  }
  const g = glowSprite('#ff8ae8', 30, 0.4); g.position.set(x, R, z + R * 0.8); sprites.push(g);
  physics.addCircle(x, z, R);
}

// A standing ring of lilac stone, faceted, with a shimmer inside.
function stoneRing(scene, vox, sprites, physics, { x, z }) {
  const R = 13;
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    vox.box(x + Math.cos(a) * R, R + 1 + Math.sin(a) * R, z, 4.6, 4.6, 5, STONE[i % 4], { rz: a });
  }
  vox.box(x, 0, z, 12, 2, 8, '#b8a8e0');
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R - 2, 32), new THREE.MeshBasicMaterial({ color: '#c8f4ff', transparent: true, opacity: 0.45, side: THREE.DoubleSide }));
  disc.position.set(x, R + 1, z);
  scene.add(disc);
  const g = glowSprite('#8af0ff', 26, 0.35); g.position.set(x, R + 1, z + 2); sprites.push(g);
  physics.addBox(x - R - 2, x + R + 2, z - 2.5, z + 2.5);
}

// A band of glowing crystal along the wall's face, with shards jutting out of its top.
function wallCrystals(ice, side, zFrom, zTo, rand) {
  const X = 149.4;
  for (let z = zTo; z < zFrom; z += 4) {
    ice.box(side * X, 20, z + 2, 0.8, 2.4, 3.9, (Math.floor(z / 4) % 3) ? '#5ae8ff' : '#8af0ff');
    if (rand() < 0.3) ice.box(side * (X - 1), 6 + rand() * 30, z, 1.6, 3 + rand() * 4, 2, SHARDS[Math.floor(rand() * 6)], { rz: side * (0.3 + rand() * 0.3) });
  }
  for (let z = zTo; z < zFrom; z += 9 + rand() * 9) {
    ice.box(side * (X - 2), trackWallTop(side, z) - 2, z, 2.4, 6 + rand() * 6, 2.4, SHARDS[Math.floor(rand() * 6)], { rz: -side * (0.2 + rand() * 0.4) });
  }
}

// ------------------------------------------------------------------ the golem

// A huge stone golem of blocks: lilac rock, a broad chest with a gold band and a window of purple
// crystals in it, a squat head with a heavy brow, glowing blue eyes and a dark mouth, crystals of pink,
// cyan and purple growing from its head and shoulders, great arms with gold cuffs studded with
// gems and heavy fists, and thick legs. It lumbers; when it attacks it raises both fists and pounds
// the ground.
export class CrystalGolem extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 6, run: 15, reach: 64, room: 44, attackTime: 1.6, start: { x: -20, z: -7900 } });
    const S1 = '#b49af0', S2 = '#9a80e0', S3 = '#c8b4f8', GOLD = '#ffd23a';
    const gold = { metalness: 0.4, roughness: 0.3 };
    const glow = (c) => ({ emissive: c, emissiveIntensity: 0.5 });
    const b = this.body;
    part(b, 15, 12, 10, S1, V(0, 25, 0));
    part(b, 12, 7, 9, S2, V(0, 16, 0));
    part(b, 15.6, 1.6, 10.6, GOLD, V(0, 19.8, 0), null, 0.3, gold);
    part(b, 7, 5, 0.6, '#3a2a6a', V(0, 26, 5.1));                                    // the window in its chest
    for (let k = 0; k < 5; k++) part(b, 1.2, 2.4 + (k % 2) * 1.4, 0.8, '#b06aff', V(-2.4 + k * 1.2, 25.6, 5.4), V(0, 0, (k - 2) * 0.2), 0.15, glow('#8a4aff'));
    for (let k = 0; k < 8; k++) part(b, 1.6, 3 + (k % 3), 1.6, SHARDS[k % 6], V((k % 4 - 1.5) * 3, 31 + (k % 3) * 0.6, -3 - Math.floor(k / 4) * 1.6), V(-0.3, 0, (k % 4 - 1.5) * 0.25), 0.15, glow(SHARDS[k % 6])); // crystals on its back
    this.head = joint(b, V(0, 31, 2));
    part(this.head, 8, 6, 7, S3, V(0, 3, 0));
    part(this.head, 8.6, 1.6, 2, S2, V(0, 5, 3));                                    // heavy brow
    for (const sd of [-1, 1]) part(this.head, 2.2, 1.2, 0.4, '#3ac8ff', V(sd * 2, 3.6, 3.6), V(0, 0, sd * -0.2), 0.1, { emissive: '#3ac8ff', emissiveIntensity: 1 });
    part(this.head, 4.4, 1, 0.4, '#3a2a6a', V(0, 1.4, 3.6));
    for (let k = 0; k < 4; k++) part(this.head, 1.4, 3 + k % 2, 1.4, SHARDS[(k + 2) % 6], V(-2.4 + k * 1.6, 6.8, -1), V(-0.2, 0, (k - 1.5) * 0.3), 0.15, glow(SHARDS[(k + 2) % 6]));
    this.arms = [];
    for (const sd of [-1, 1]) {
      const sh = joint(b, V(sd * 9.6, 28, 0));
      part(sh, 6, 6, 6, S1, V(0, 0, 0));
      for (let k = 0; k < 3; k++) part(sh, 1.4, 3, 1.4, SHARDS[(k + (sd > 0 ? 0 : 3)) % 6], V(sd * (0.6 + k), 3.6, (k - 1) * 1.6), V(0, 0, -sd * 0.3), 0.15, glow(SHARDS[k % 6]));
      part(sh, 4.6, 8, 4.6, S2, V(0, -6, 0));
      const el = joint(sh, V(0, -10, 0));
      part(el, 4.4, 6, 4.4, S1, V(0, -3, 0.4));
      part(el, 5.2, 2.4, 5.2, GOLD, V(0, -1.4, 0.4), null, 0.3, gold);             // the gold cuff
      for (const gz of [-1, 1]) part(el, 1, 1, 0.6, gz > 0 ? '#5ae8ff' : '#ff5ad8', V(0, -1.4, 0.4 + gz * 2.8), null, 0.2, glow('#ffffff'));
      part(el, 6, 4.6, 6, S3, V(0, -8, 0.8));                                         // the fist
      this.arms.push({ sh, el, sd });
    }
    this.legs = [];
    for (const sd of [-1, 1]) {
      const hip = joint(b, V(sd * 3.8, 12.6, 0));
      part(hip, 5.6, 6.6, 5.6, S2, V(0, -3, 0));
      const knee = joint(hip, V(0, -6.4, 0));
      part(knee, 5.2, 5, 5.4, S1, V(0, -2.6, 0));
      part(knee, 6.2, 1.6, 7.4, S3, V(0, -5.6, 1));
      this.legs.push({ hip, knee, sd });
    }
    // taller than the walls (like the god before it)
    fitHeight(this.root, WORLD.trackWallHeight * 1.4 + 35); // taller than even the highest stretch of wall (about 90)
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.sd > 0 ? Math.PI : 0));
      l.hip.rotation.x = w * 0.4 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.5 * move;
    }
    const st = this.strike;
    for (const a of this.arms) {
      a.sh.rotation.x = Math.sin(ph + (a.sd > 0 ? 0 : Math.PI)) * 0.35 * move - st * 2.8;
      a.sh.rotation.z = a.sd * 0.12;
      a.el.rotation.x = -0.3 - st * 0.3;
    }
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.5 * move + Math.sin(time * 1.2) * 0.1 + st * 1.2;
    this.body.rotation.z = Math.sin(ph) * 0.05 * move;
    this.body.rotation.x = st * 0.15;
    let yaw = Math.sin(time * 0.4) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
  }
}

// ------------------------------------------------------------------ all of it

export function buildCrystal(scene, physics, zone) {
  const rand = rng(12121);
  const vox = new Voxels();
  const ice = new Voxels();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { geode: GD, ring: RG } = CRYSTAL_PLACES;

  geode(ice, vox, sprites, physics, GD, rand);
  stoneRing(scene, vox, sprites, physics, RG);
  for (const sd of [-1, 1]) wallCrystals(ice, sd, zone.maxZ - 5, zone.minZ + 5, rand);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || Math.hypot(x - GD.x, z - GD.z) < 20 + pad
    || (Math.abs(x - RG.x) < 16 + pad && Math.abs(z - RG.z) < 5 + pad);
  const spots = spotter(zone, rand, avoid);

  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 18; z > zone.minZ + 12; z -= 20 + rand() * 18) {
      const x = sd * (138 - rand() * 6);
      if (spots.free(x, z, 5)) { crystalPlant(ice, x, z, 1.1 + rand() * 0.5, rand); spots.take(x, z, 7); }
    }
  }
  for (let i = 0; i < 22; i++) { const p = spots.find(5); if (p) crystalPlant(ice, p[0], p[1], 0.8 + rand() * 0.5, rand); }
  for (let i = 0; i < 12; i++) { const p = spots.find(4); if (p) lampPost(vox, sprites, p[0], p[1]); }
  for (let i = 0; i < 14; i++) { const p = spots.find(4); if (p) crystalCluster(ice, p[0], p[1], 0.5 + rand() * 0.5, rand, SHARDS); }
  for (let i = 0; i < 60; i++) { // crystal chips on the floor
    const p = spots.find(0.5, { inner: 4, tries: 4 }); if (p) ice.box(p[0], 0, p[1], 0.7, 0.4, 0.7, SHARDS[i % 6], { ry: rand() * 3 });
  }

  scene.add(vox.mesh({ flat: true }));
  const im = new THREE.Mesh(ice.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#8a4ae8', emissiveIntensity: 0.3,
  }));
  im.castShadow = true;
  scene.add(im);
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.8 + 0.2 * Math.sin(time * 2 + i)); });
    },
  };
}
