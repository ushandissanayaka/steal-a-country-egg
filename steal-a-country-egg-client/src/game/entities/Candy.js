// Stage 10, the Candy Zone, as in the reference video: a pink and lilac floor scattered with
// sprinkles, walls of chocolate and gingerbread under pink icing poured over their tops, studded
// with gummy bears, peppermints, stars and hearts and fenced with candy canes, a purple syrup canal
// across the start of the zone with a chocolate wafer bridge railed in candy cane, and past it a
// gingerbread house with a pink-iced roof, giant rainbow lollipops, giant cupcakes, candy canes and
// ice-cream cones. A green gummy titan with a candy club guards the eggs.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { canalAndBridge, sheenFor, spotter, Guardian, part, joint, V , fitHeight } from '../util/stageKit.js';

const SPRINKLES = ['#5ac8ff', '#ffd23a', '#5ad84a', '#ff4a8a', '#b06aff', '#ff8a3a'];
const RAINBOW = ['#ff5aa8', '#ffd23a', '#5ad84a', '#5ac8ff', '#b06aff', '#ff8a3a'];

export const CANDY_PLACES = {
  house: { x: 85, z: -5640 },
  houses: [[-95, -5900, 0.8]],
};

// ------------------------------------------------------------------ props

function gingerbreadHouse(vox, physics, x, z, s = 1) {
  const W = 26 * s, D = 20 * s, H = 13 * s;
  vox.box(x, 0, z, W + 2 * s, 1 * s, D + 2 * s, '#3a2a2a');
  vox.box(x, 1 * s, z, W, H, D, '#a8602e');
  // white icing trim along the corners and under the eaves
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) vox.box(x + dx * W / 2, 1 * s, z + dz * D / 2, 1.2 * s, H, 1.2 * s, '#ffffff');
  vox.box(x, H, z + D / 2 + 0.1, W + 0.6, 0.8 * s, 0.6, '#ffffff');
  // a door between two candy-cane posts, and windows with white frames
  vox.box(x, 1 * s, z + D / 2 + 0.2, 5 * s, 8 * s, 0.5, '#6a3418');
  vox.box(x, 1 * s, z + D / 2 + 0.3, 0.6 * s, 8 * s, 0.4, '#3a1a0a');
  for (const sd of [-1, 1]) {
    for (let k = 0; k < 7; k++) vox.box(x + sd * 3.6 * s, 1 * s + k * 1.3 * s, z + D / 2 + 0.8, 1 * s, 1.3 * s, 1 * s, k % 2 ? '#e8141e' : '#ffffff');
    vox.box(x + sd * 3.6 * s - sd * 0.6 * s, 10 * s, z + D / 2 + 0.8, 1.6 * s, 1 * s, 1 * s, '#e8141e');
    vox.box(x + sd * 8.5 * s, 5 * s, z + D / 2 + 0.2, 5 * s, 5 * s, 0.4, '#ffffff');
    vox.box(x + sd * 8.5 * s, 5.6 * s, z + D / 2 + 0.35, 3.8 * s, 3.8 * s, 0.3, '#5a2a14');
    vox.box(x + sd * 8.5 * s, 5.6 * s, z + D / 2 + 0.5, 0.4 * s, 3.8 * s, 0.2, '#ffffff');
    vox.box(x + sd * 8.5 * s, 7.3 * s, z + D / 2 + 0.5, 3.8 * s, 0.4 * s, 0.2, '#ffffff');
  }
  // the roof: pink icing in steps, dripping over the edge, sprinkled
  for (let k = 0; k < 7; k++) {
    const w = D + 4 * s - k * (D / 7);
    vox.box(x, H + 1 * s + k * 1.4 * s, z, W + 4 * s, 1.4 * s, w, k % 2 ? '#ff6ad0' : '#ff8ad8');
  }
  for (let i = 0; i < 12; i++) vox.box(x - W / 2 - 1.5 * s + i * (W + 3 * s) / 11, H + 0.2 * s, z + D / 2 + 1.8 * s, 1.6 * s, 1.4 * s + (i % 3) * 0.6 * s, 0.6 * s, '#ffffff');
  for (let i = 0; i < 30; i++) vox.box(x + (i * 37 % 100 / 100 - 0.5) * W, H + 2 * s + (i % 7) * 1.4 * s, z + ((i * 53 % 100) / 100 - 0.5) * D * 0.8, 0.8 * s, 0.3 * s, 0.3 * s, SPRINKLES[i % 6]);
  // a lollipop either side of the door
  for (const sd of [-1, 1]) lollipop(vox, null, x + sd * (W / 2 + 3 * s), z + D / 2 + 2 * s, 0.6 * s);
  physics.addBox(x - W / 2 - 1, x + W / 2 + 1, z - D / 2 - 1, z + D / 2 + 1);
}

// A giant lollipop: a white stick and a disc of rainbow swirl (rings of colour), facing the track.
function lollipop(vox, physics, x, z, s = 1) {
  const H = 16 * s, R = 6 * s;
  vox.box(x, 0, z, 0.9 * s, H, 0.9 * s, '#ffffff');
  for (let ring = 0; ring < 6; ring++) {
    const r = R * (1 - ring / 6);
    const n = Math.max(6, Math.round(r * 2.4));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      vox.box(x + Math.cos(a) * r, H + Math.sin(a) * r, z, 1.4 * s, 1.4 * s, 1.2 * s, RAINBOW[(ring + Math.floor(i / n * 6)) % 6]);
    }
  }
  vox.box(x, H, z, 1.6 * s, 1.6 * s, 1.3 * s, '#ffffff');
  if (physics) physics.addCircle(x, z, 1 * s);
}

function cupcake(vox, physics, x, z, s = 1) {
  const wr = ['#5ac8ff', '#ffffff'];
  for (let i = 0; i < 10; i++) { // the striped paper case, widening upward
    const a = (i / 10) * Math.PI * 2;
    vox.box(x + Math.cos(a) * 4.4 * s, 0, z + Math.sin(a) * 4.4 * s, 2.8 * s, 6 * s, 1.2 * s, wr[i % 2], { ry: -a + Math.PI / 2 });
  }
  vox.box(x, 0, z, 8 * s, 6 * s, 8 * s, '#c8783a');
  for (let k = 0; k < 4; k++) vox.box(x, 6 * s + k * 1.8 * s, z, (11 - k * 2.4) * s, 1.8 * s, (11 - k * 2.4) * s, k % 2 ? '#ffb0dc' : '#ff9ad0'); // the frosting swirl
  vox.box(x, 13.2 * s, z, 2.4 * s, 2.4 * s, 2.4 * s, '#e8141e');                                         // the cherry
  vox.box(x + 0.6 * s, 15.6 * s, z, 0.3 * s, 1.8 * s, 0.3 * s, '#3a8a2a', { rz: -0.3 });
  for (let i = 0; i < 14; i++) { const a = i * 2.4; vox.box(x + Math.cos(a) * 3.6 * s, 7.8 * s + (i % 3) * 1.4 * s, z + Math.sin(a) * 3.6 * s, 0.8 * s, 0.3 * s, 0.3 * s, SPRINKLES[i % 6], { ry: a }); }
  if (physics) physics.addCircle(x, z, 4.6 * s);
}

function candyCane(vox, x, z, s, ry) {
  const H = 14 * s;
  for (let k = 0; k * 1.4 * s < H; k++) vox.box(x, k * 1.4 * s, z, 1.4 * s, 1.4 * s, 1.4 * s, k % 2 ? '#e8141e' : '#ffffff');
  const c = Math.cos(ry), sn = Math.sin(ry);
  for (let i = 1; i <= 6; i++) { // the hook
    const a = (i / 6) * Math.PI, u = (1 - Math.cos(a)) * 2 * s;
    vox.box(x + u * c, H + Math.sin(a) * 2.2 * s, z + u * sn, 1.4 * s, 1.4 * s, 1.4 * s, i % 2 ? '#e8141e' : '#ffffff');
  }
}

function iceCream(vox, x, z, s) {
  for (let k = 0; k < 6; k++) vox.box(x, k * 1.2 * s, z, (1 + k * 0.6) * s, 1.2 * s, (1 + k * 0.6) * s, k % 2 ? '#d89a4a' : '#e8b060');
  const scoops = ['#ffb0dc', '#ffffff', '#8a5a3a'];
  for (let k = 0; k < 2; k++) vox.box(x, 7.2 * s + k * 3 * s, z, (4.6 - k) * s, 3 * s, (4.6 - k) * s, scoops[(Math.round(x + z) + k) % 3]);
  vox.box(x, 13.2 * s, z, 1.4 * s, 1.4 * s, 1.4 * s, '#e8141e');
}

function gummyBear(vox, x, y, z, s, color, side = 0) {
  const fx = side ? -side * 0.3 : 0;
  vox.box(x + fx, y, z, 3 * s, 3.4 * s, 2.4 * s, color);
  vox.box(x + fx, y + 3.4 * s, z, 2.4 * s, 2.2 * s, 2 * s, color);
  for (const sd of [-1, 1]) {
    vox.box(x + fx + (side ? 0 : sd * 0.9 * s), y + 5.6 * s, z + (side ? sd * 0.9 * s : 0), 0.8 * s, 0.8 * s, 0.8 * s, color);
    vox.box(x + fx + (side ? 0 : sd * 1.8 * s), y + 1.8 * s, z + (side ? sd * 1.8 * s : 0), 1 * s, 1.4 * s, 1 * s, color);
    vox.box(x + fx + (side ? 0 : sd * 0.9 * s), y - 0.8 * s, z + (side ? sd * 0.9 * s : 0), 1.1 * s, 1 * s, 1.1 * s, color);
  }
}

// Candy on the walls: gummy bears, peppermints, stars and hearts, a candy-cane fence along the top.
function wallCandy(vox, side, z, rand) {
  const X = 149.2, y = 14 + rand() * 20;
  const kind = Math.floor(rand() * 4);
  const fx = side * X;
  if (kind === 0) gummyBear(vox, fx - side * 0.6, y, z, 1.6, ['#e8141e', '#5ad84a', '#ffd23a', '#ff8a3a'][Math.floor(rand() * 4)], side);
  else if (kind === 1) { // a peppermint
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; vox.box(fx - side * 0.5, y + Math.sin(a) * 2.6, z + Math.cos(a) * 2.6, 1, 2.4, 2.4, i % 2 ? '#e8141e' : '#ffffff'); }
    vox.box(fx - side * 0.7, y, z, 1, 2, 2, '#ffffff');
  } else if (kind === 2) { // a star
    vox.box(fx - side * 0.5, y, z, 1, 3, 3, '#ffd23a');
    for (const [dy, dz] of [[2.6, 0], [-1.6, 2], [-1.6, -2], [0.6, 2.8], [0.6, -2.8]]) vox.box(fx - side * 0.5, y + dy, z + dz, 1, 1.8, 1.8, '#ffd23a');
  } else { // a heart
    for (const [dy, dz, w] of [[1.4, -1.2, 2.4], [1.4, 1.2, 2.4], [0, 0, 4.4], [-1.4, 0, 2.8], [-2.4, 0, 1.2]]) vox.box(fx - side * 0.5, y + dy, z + dz, 1, 1.6, w, '#ff3a6a');
  }
}

// ------------------------------------------------------------------ the gummy titan

// A towering titan of green gummy: a huge chest and shoulders, a scowling head with pink eyes under a
// heavy brow, white fangs and little yellow horns, white claws, and a red candy club in its fist, its
// gummy glossy and a little see-through. It stomps; when it attacks it lifts the club and smashes it
// down.
export class GummyTitan extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 6, run: 16, reach: 64, room: 44, attackTime: 1.6, start: { x: -20, z: -5800 } });
    const G = '#5ae83a', G2 = '#3ac828';
    const gummy = { roughness: 0.15, transparent: true, opacity: 0.92, emissive: '#2a8a10', emissiveIntensity: 0.25 };
    const b = this.body;
    part(b, 14, 11, 9, G, V(0, 24, 0), null, 0.15, gummy);
    part(b, 11, 7, 8, G2, V(0, 16, 0), null, 0.15, gummy);
    for (let i = 0; i < 4; i++) part(b, 3, 2.4, 0.6, '#8af06a', V((i % 2 ? 1 : -1) * 2.4, 22 + Math.floor(i / 2) * 3.2, 4.6), null, 0.15, gummy); // muscles
    this.head = joint(b, V(0, 29.5, 1));
    part(this.head, 7, 6.4, 6.4, G, V(0, 3, 0), null, 0.15, gummy);
    part(this.head, 7.4, 1.4, 2, G2, V(0, 4.8, 2.9), null, 0.15, gummy);                       // heavy brow
    for (const sd of [-1, 1]) {
      part(this.head, 1.8, 1.2, 0.4, '#ff5aa8', V(sd * 1.7, 3.6, 3.25), null, 0.2, { emissive: '#ff3a8a', emissiveIntensity: 0.7 });
      part(this.head, 0.7, 0.7, 0.4, '#2a1a2a', V(sd * 1.7, 3.6, 3.4));
      part(this.head, 1, 2.2, 1, '#ffd23a', V(sd * 2.4, 7, 0.4), V(0, 0, sd * -0.3));            // horns
      part(this.head, 0.7, 1.3, 0.5, '#ffffff', V(sd * 1.8, 0.4, 3.3));                            // fangs
    }
    part(this.head, 4, 0.8, 0.4, '#2a6a1a', V(0, 1.4, 3.25));                                      // the scowl
    this.arms = [];
    for (const sd of [-1, 1]) {
      const sh = joint(b, V(sd * 8.6, 27, 0));
      part(sh, 5, 5, 5, G, V(0, 0, 0), null, 0.15, gummy);
      part(sh, 4, 7, 4, G2, V(0, -5, 0), null, 0.15, gummy);
      const el = joint(sh, V(0, -8.4, 0));
      part(el, 3.6, 6, 3.6, G, V(0, -3, 0.4), null, 0.15, gummy);
      part(el, 4.4, 3.4, 4.4, G2, V(0, -7.4, 0.6), null, 0.15, gummy);
      for (let c = -1; c <= 1; c++) part(el, 0.8, 1.2, 0.8, '#ffffff', V(c * 1.3, -9.4, 2.4));
      this.arms.push({ sh, el, sd });
    }
    // the candy club in its right fist: red and white bands, chunky
    this.club = joint(this.arms[1].el, V(0, -7.6, 1.8));
    for (let k = 0; k < 8; k++) part(this.club, 2 + k * 0.25, 1.6, 2 + k * 0.25, k % 2 ? '#ffffff' : '#e8141e', V(0, 0, k * 1.6), V(Math.PI / 2, 0, 0), 0.3);
    part(this.club, 4.6, 4.6, 4.6, '#ff5aa8', V(0, 0, 13.6), null, 0.3);
    this.legs = [];
    for (const sd of [-1, 1]) {
      const hip = joint(b, V(sd * 3.4, 12.6, 0));
      part(hip, 5, 6.6, 5, G, V(0, -3, 0), null, 0.15, gummy);
      const knee = joint(hip, V(0, -6.4, 0));
      part(knee, 4.4, 5.4, 4.6, G2, V(0, -2.8, 0), null, 0.15, gummy);
      part(knee, 5, 1.2, 6.2, G, V(0, -5.8, 0.8), null, 0.15, gummy);
      for (let c = -1; c <= 1; c++) part(knee, 0.8, 0.8, 1, '#ffffff', V(c * 1.4, -6, 4.2));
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
      l.hip.rotation.x = w * 0.45 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.55 * move;
    }
    const st = this.strike;
    const [left, right] = this.arms;
    left.sh.rotation.x = Math.sin(ph) * 0.4 * move;
    right.sh.rotation.x = -Math.sin(ph) * 0.2 * move - st * 2.6;
    right.el.rotation.x = -0.5 - st * 0.4;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.6 * move + Math.sin(time * 1.3) * 0.15;
    this.body.rotation.x = st * 0.12;
    this.body.rotation.z = Math.sin(ph) * 0.04 * move;
    let yaw = Math.sin(time * 0.5) * 0.2;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
  }
}

// ------------------------------------------------------------------ all of it

export function buildCandy(scene, physics, zone) {
  const rand = rng(10101);
  const vox = new Voxels();
  const water = canalAndBridge(vox, zone, physics, rand);
  const { house: HS, houses } = CANDY_PLACES;

  gingerbreadHouse(vox, physics, HS.x, HS.z, 1);
  for (const [x, z, s] of houses) gingerbreadHouse(vox, physics, x, z, s);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || (Math.abs(x - HS.x) < 22 + pad && Math.abs(z - HS.z) < 16 + pad)
    || houses.some(([hx, hz, s]) => Math.abs(hx - x) < 20 * s + pad && Math.abs(hz - z) < 14 * s + pad);
  const spots = spotter(zone, rand, avoid);

  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 15; z > zone.minZ + 10; z -= 14 + rand() * 14) wallCandy(vox, sd, z, rand);
    for (let z = zone.maxZ - 10; z > zone.minZ + 10; z -= 18) candyCane(vox, sd * 147, z, 1, sd > 0 ? Math.PI : 0); // a fence of canes along the foot of the wall
    for (let z = zone.maxZ - 25; z > zone.minZ + 20; z -= 40 + rand() * 30) {
      const x = sd * (132 - rand() * 6);
      if (spots.free(x, z, 7)) { (rand() < 0.5 ? cupcake(vox, physics, x, z, 1.1 + rand() * 0.4) : lollipop(vox, physics, x, z, 1.1 + rand() * 0.4)); spots.take(x, z, 9); }
    }
  }
  for (let i = 0; i < 10; i++) { const p = spots.find(8); if (p) lollipop(vox, physics, p[0], p[1], 0.9 + rand() * 0.5); }
  for (let i = 0; i < 8; i++) { const p = spots.find(8); if (p) cupcake(vox, physics, p[0], p[1], 0.8 + rand() * 0.5); }
  for (let i = 0; i < 10; i++) { const p = spots.find(3); if (p) candyCane(vox, p[0], p[1], 0.8 + rand() * 0.4, rand() * Math.PI * 2); }
  for (let i = 0; i < 8; i++) { const p = spots.find(4); if (p) iceCream(vox, p[0], p[1], 0.9 + rand() * 0.4); }
  for (let i = 0; i < 10; i++) { const p = spots.find(3); if (p) gummyBear(vox, p[0], 0.8, p[1], 1 + rand() * 0.5, ['#e8141e', '#5ad84a', '#ffd23a', '#ff8a3a', '#b06aff'][i % 5]); }
  // sprinkles scattered all over the floor
  for (let i = 0; i < 400; i++) {
    const p = spots.find(0.5, { inner: 4, tries: 4 }); if (!p) continue;
    vox.box(p[0], 0, p[1], 1.4, 0.25, 0.4, SPRINKLES[i % 6], { ry: rand() * 3 });
  }

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return { avoid, inWater: water.inWater, update: sheen.update };
}
