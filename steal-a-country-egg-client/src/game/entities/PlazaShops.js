// The Starting Place's shops and props, after the reference video and stills
// (references/Screen Recording 2026-12-11 003730.mp4), all in chunky toy-brick blocks with studs:
//  - the Trails Shop and Sell stall: open booths on four brick posts with grey stone feet, a brick
//    counter, a gable roof in red-and-white (Trails) or blue-and-white (Sell) stripes with a scalloped
//    edge and a wooden ridge beam, a shopkeeper behind the counter, a ring on the ground in front;
//  - the Christmas Shop: a log cabin stall on candy-cane posts under a snowy striped roof with
//    icicles, a shelf of sweets (a snowman, a gingerbread man, a lollipop, candy canes), a string of
//    lights, a garland and a wreath on the counter, gifts at its side and Santa behind the counter;
//  - the Fuse Machine: a big navy-and-blue machine with three glass tubes, a glass capsule dome, a
//    porthole fan, a hatch with a ramp, chimneys, vents, pipes, a gauge and a control desk;
//  - the FREE gift, the King Egg (built of little blocks) and the Limited country balls (round,
//    with eyes, Greece in a crested bronze helmet and Portugal in a pith helmet);
//  - strings of Christmas lights along the walls.
// Everything is built in local units and drawn bigger by the caller (see StartingPlace). A shop's
// userData.npc says where its shopkeeper stands (local units) and in what costume.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { makeBillboard, canvasTexture, FONT_TITLE, FONT_UI } from '../util/canvasText.js';
import { shade, rng } from '../util/geometry.js';

const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const STONE = '#8f949c';
const BRICK = '#c8662e';
const BRICK_LIGHT = '#e08a44';
const BEAM = '#9a4e22';

// ---------------------------------------------------------------- little helpers

// A floating name over a shop (bold outlined title).
function title(text, fill, stroke, y, size = 1.6, extra = null) {
  const lines = [{ text, size: 80, font: FONT_TITLE, weight: 400, fill, stroke }];
  if (extra) lines.push(extra);
  const label = makeBillboard(lines, size * lines.length);
  label.position.y = y;
  return label;
}

// Toy-brick studs on a face: a row from x0 to x1 at height y, sticking out of z (front faces +z).
function studsX(v, x0, x1, y, z, color, step = 0.7) {
  for (let x = x0; x <= x1 + 1e-6; x += step) v.box(x, y, z, 0.34, 0.34, 0.18, color);
}
// Studs on top of a block (pointing up).
function studsTop(v, x0, x1, z0, z1, y, color, step = 0.7) {
  for (let x = x0; x <= x1 + 1e-6; x += step) for (let z = z0; z <= z1 + 1e-6; z += step) v.box(x, y, z, 0.34, 0.16, 0.34, color);
}

// A brick post: rows of slightly different shades, studs on its front, a stone foot and cap.
function brickPost(v, x, z, h, w = 0.95, color = BRICK) {
  v.box(x, 0, z, w + 0.35, 0.55, w + 0.35, STONE);
  const rows = Math.round((h - 0.55) / 0.6);
  for (let i = 0; i < rows; i++) v.box(x, 0.55 + i * ((h - 0.55) / rows), z, w, (h - 0.55) / rows, w, shade(color, i % 2 ? 0.92 : 1.04));
  for (let y = 1; y < h - 0.6; y += 1.2) v.box(x, y, z + w / 2, 0.3, 0.3, 0.14, shade(color, 1.12));
}

// A post striped like a candy cane (the stripes climb round it).
function candyPost(v, x, z, h, w = 1.1, hook = 0) {
  v.box(x, 0, z, w + 0.4, 0.5, w + 0.4, STONE);
  const n = Math.round(h / 0.55);
  for (let i = 0; i < n; i++) v.box(x, 0.5 + i * (h / n), z, w, h / n + 0.01, w, i % 2 ? '#ffffff' : '#e8202a', { ry: i * 0.18 });
  if (hook) { // the cane's crook over the top
    const top = 0.5 + h;
    v.box(x + hook * 0.5, top, z, 1.6, w, w, '#e8202a');
    v.box(x + hook * 0.7, top, z, 0.4, w, w + 0.02, '#ffffff');
    v.box(x + hook * 1.3, top - 0.9, z, w, 1.4, w, '#ffffff');
    v.box(x + hook * 1.3, top - 1.1, z, w + 0.02, 0.4, w + 0.02, '#e8202a');
  }
}

// A gift box with a ribbon cross and a bow.
function addGift(v, x, y, z, s, box, ribbon, h = 0.85) {
  v.box(x, y, z, s, s * h, s, box);
  v.box(x, y, z, s + 0.04, s * h + 0.02, s * 0.2, ribbon);
  v.box(x, y, z, s * 0.2, s * h + 0.02, s + 0.04, ribbon);
  v.box(x - s * 0.2, y + s * h, z, s * 0.34, s * 0.26, s * 0.2, ribbon, { rz: 0.5 });
  v.box(x + s * 0.2, y + s * h, z, s * 0.34, s * 0.26, s * 0.2, ribbon, { rz: -0.5 });
}

// The ring on the ground in front of a shop: a thick coloured ring round a pale disc.
function floorRing(r, ring, inner, z) {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 36), new THREE.MeshBasicMaterial({ color: inner, transparent: true, opacity: 0.55, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.04;
  const band = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.07, 6, 36), lambert(ring, { emissive: ring, emissiveIntensity: 0.35 }));
  band.rotation.x = -Math.PI / 2;
  band.scale.z = 0.6;
  band.position.y = 0.12;
  g.add(disc, band);
  g.position.z = z;
  return g;
}

// A gable roof: the ridge runs along x at height `ridge`, the eaves at `eave` a distance `out` in
// front of and behind it. Stripes alternate along x; the front edge hangs in scallops.
function gableRoof(v, { W, ridge, eave, out, a, b, thick = 0.45, scallops = true }) {
  const rise = ridge - eave;
  const L = Math.hypot(out, rise) + 0.3;
  const ang = Math.atan2(rise, out);
  const n = Math.max(5, Math.round(W / 1.25));
  const sw = W / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * sw;
    const c = i % 2 ? a : b;
    for (const s of [1, -1]) v.box(x, (ridge + eave) / 2 - thick / 2, s * out / 2, sw + 0.02, thick, L, c, { rx: s * ang });
    if (scallops) {
      v.box(x, eave - 0.55, out + 0.05, sw - 0.12, 0.6, 0.35, c);
      v.box(x, eave - 0.85, out + 0.05, sw - 0.55, 0.35, 0.35, c);
    }
  }
}

// A wooden ridge beam over a roof, sticking out past both ends with a little drop at each end.
function ridgeBeam(v, W, y) {
  v.box(0, y, 0, W + 2.6, 0.55, 0.6, BEAM);
  for (const s of [-1, 1]) {
    v.box(s * (W / 2 + 1.1), y - 0.55, 0, 0.5, 0.6, 0.6, BEAM);
    studsTop(v, s * (W / 2 + 0.2), s * (W / 2 + 0.2), 0, 0, y + 0.55, shade(BEAM, 1.15));
  }
}

// ---------------------------------------------------------------- the open booths (Trails, Sell)

function booth({ roofA, roofB, ring, ringInner, name, nameFill, nameStroke, costume, goods }) {
  const group = new THREE.Group();
  const v = new Voxels();
  const W = 8, D = 4.4, POST = 5.6;
  const fz = D / 2, bz = -D / 2;
  // the brick floor
  v.box(0, 0, 0, W + 1.2, 0.35, D + 1.2, shade(BRICK, 0.8));
  // four posts with stone feet
  for (const sx of [-1, 1]) for (const z of [fz, bz]) brickPost(v, sx * W / 2, z, POST);
  // the counter: a brick front with studs, short sides, a thick top with a lighter lip
  const CT = 2.5;
  for (let r = 0; r < 4; r++) v.box(0, 0.35 + r * ((CT - 0.35) / 4), fz - 0.1, W - 0.9, (CT - 0.35) / 4, 0.7, shade(BRICK_LIGHT, r % 2 ? 0.93 : 1.02));
  studsX(v, -W / 2 + 0.9, W / 2 - 0.9, 1.3, fz + 0.25, shade(BRICK_LIGHT, 1.1), 0.9);
  for (const sx of [-1, 1]) v.box(sx * (W / 2 - 0.55), 0.35, 0, 0.6, CT - 0.35, D - 1, shade(BRICK_LIGHT, 0.9));
  v.box(0, CT, fz - 0.05, W + 0.4, 0.4, 1.3, '#f0a050');
  v.box(0, CT + 0.05, fz + 0.62, W + 0.4, 0.3, 0.2, '#ffc070');
  // the roof and its ridge beam
  gableRoof(v, { W: W + 1.4, ridge: POST + 2.5, eave: POST + 0.2, out: D / 2 + 1, a: roofA, b: roofB });
  ridgeBeam(v, W + 1.4, POST + 2.6);
  // studs along the eaves' beams
  for (const z of [fz, bz]) { v.box(0, POST - 0.1, z, W + 0.9, 0.45, 0.8, BEAM); studsX(v, -W / 2, W / 2, POST, z + 0.4, shade(BEAM, 1.2), 1); }
  goods?.(v, CT + 0.4, fz);
  group.add(v.mesh({ flat: true }));
  group.add(floorRing(2.8, ring, ringInner, fz + 3.6));
  group.add(title(name, nameFill, nameStroke, POST + 5));
  group.userData.npc = { x: 0, y: 0.35, z: bz + 1.2, costume };
  return group;
}

export function buildTrailsShop() {
  const group = booth({
    roofA: '#e8202a', roofB: '#ffffff', ring: '#ff2a2a', ringInner: '#ffe9a0',
    name: 'Trails Shop', nameFill: '#ffc0d8', nameStroke: '#4a1a2a', costume: 'hooded',
    goods: (v, y, fz) => ['#ff3fd0', '#4fe0ff', '#ffe14a', '#7a5cff'].forEach((c, i) => {
      const x = -2.7 + i * 1.8; // trail samples: glowing streaks on little stands
      v.box(x, y, fz - 0.1, 0.8, 0.25, 0.8, '#5a3a20');
      v.box(x, y + 0.25, fz - 0.1, 0.3, 1, 0.3, c);
      v.box(x + 0.3, y + 1.05, fz - 0.1, 0.8, 0.3, 0.3, shade(c, 1.25));
    }),
  });
  return group;
}

export function buildSellStall() {
  return booth({
    roofA: '#2f86ff', roofB: '#ffffff', ring: '#2fc0ff', ringInner: '#bff4ff',
    name: 'Sell', nameFill: '#8fd8ff', nameStroke: '#0a2a5a', costume: 'suit',
    goods: (v, y, fz) => {
      for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) v.box(-2.4 + i * 0.9, y + j * 0.28, fz - 0.1, 0.7, 0.26, 0.7, j % 2 ? '#ffd84a' : '#ffc928');
      v.box(2.2, y, fz - 0.1, 1.3, 0.9, 1, '#4fbf3a');                    // a cash bag
      v.box(2.2, y + 0.9, fz - 0.1, 0.6, 0.35, 0.6, '#3a9a2a');
      v.box(2.2, y + 0.3, fz + 0.42, 0.5, 0.4, 0.05, '#ffffff');
    },
  });
}

// ---------------------------------------------------------------- the Christmas Shop

// Small figures for the shelf: a snowman, a gingerbread man, a lollipop and candy canes.
function snowman(v, x, y, z) {
  v.box(x, y, z, 0.9, 0.8, 0.8, '#ffffff');
  v.box(x, y + 0.8, z, 0.7, 0.65, 0.65, '#f4f8ff');
  v.box(x, y + 1.05, z + 0.33, 0.12, 0.12, 0.25, '#ff8a1a');           // the carrot nose
  for (const s of [-1, 1]) v.box(x + s * 0.15, y + 1.2, z + 0.33, 0.1, 0.1, 0.04, '#1a1a1a');
  v.box(x, y + 1.45, z, 0.8, 0.12, 0.8, '#1a1a1a');                    // the hat
  v.box(x, y + 1.57, z, 0.5, 0.45, 0.5, '#1a1a1a');
  v.box(x, y + 0.78, z, 0.75, 0.15, 0.7, '#e8202a');                   // the scarf
}
function gingerbread(v, x, y, z) {
  const c = '#b8662a';
  v.box(x, y, z, 0.7, 0.75, 0.3, c);
  for (const s of [-1, 1]) { v.box(x + s * 0.2, y - 0.45, z, 0.25, 0.5, 0.3, c); v.box(x + s * 0.5, y + 0.4, z, 0.45, 0.22, 0.3, c, { rz: s * 0.4 }); }
  v.box(x, y + 0.75, z, 0.55, 0.5, 0.3, c);
  for (const s of [-1, 1]) v.box(x + s * 0.12, y + 1, z + 0.16, 0.08, 0.08, 0.02, '#ffffff');
  v.box(x, y + 0.35, z + 0.16, 0.08, 0.08, 0.02, '#e8202a');
  v.box(x, y + 0.12, z + 0.16, 0.08, 0.08, 0.02, '#2fae4a');
}
function lollipop(v, x, y, z) {
  v.box(x, y, z, 0.12, 1.1, 0.12, '#ffffff');
  const r = 0.55;
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    v.box(x + Math.cos(a) * r * 0.55, y + 1.5 + Math.sin(a) * r * 0.55, z, 0.42, 0.42, 0.16, i % 2 ? '#ffffff' : '#e8202a', { rz: a });
  }
  v.box(x, y + 1.3, z, 0.4, 0.4, 0.17, '#2fae4a');
}
function candyCane(v, x, y, z, h = 1.4) {
  for (let i = 0; i < 5; i++) v.box(x, y + i * (h / 5), z, 0.18, h / 5, 0.18, i % 2 ? '#ffffff' : '#e8202a');
  v.box(x + 0.18, y + h, z, 0.45, 0.18, 0.18, '#e8202a');
  v.box(x + 0.36, y + h - 0.3, z, 0.18, 0.35, 0.18, '#ffffff');
}
// A wreath: a ring of green blocks with coloured baubles and a red bow at its foot.
function wreath(v, x, y, z, r = 0.85) {
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    v.box(x + Math.cos(a) * r, y + Math.sin(a) * r, z, 0.55, 0.55, 0.35, i % 2 ? '#1f8a3a' : '#2fae4a', { rz: a });
    if (i % 3 === 0) v.box(x + Math.cos(a) * r, y + Math.sin(a) * r, z + 0.22, 0.2, 0.2, 0.1, ['#ffd21f', '#3ad0ff', '#e8202a'][i % 3 ? 1 : (i / 3) % 3]);
  }
  for (const s of [-1, 1]) v.box(x + s * 0.28, y - r - 0.15, z + 0.2, 0.45, 0.3, 0.12, '#e8202a', { rz: s * 0.5 });
  v.box(x, y - r - 0.15, z + 0.24, 0.2, 0.25, 0.12, '#b81a22');
}

export function buildChristmasShop() {
  const group = new THREE.Group();
  const v = new Voxels();
  const W = 9, D = 4.8, POST = 5.8;
  const fz = D / 2, bz = -D / 2;
  v.box(0, 0, 0, W + 1.4, 0.35, D + 1.4, '#8a5a30');
  // the candy-cane posts (the front ones crooked over the top), and log back corners
  for (const sx of [-1, 1]) {
    candyPost(v, sx * W / 2, fz, POST);
    candyPost(v, sx * W / 2, bz, POST);
  }
  // the log back wall: planks in two browns, with a shelf across it
  for (let i = 0; i < 10; i++) v.box(-W / 2 + 0.6 + i * ((W - 1.2) / 9), 0.35, bz + 0.1, (W - 1.2) / 9 + 0.02, POST - 0.3, 0.45, i % 2 ? '#8a5228' : '#a0622e');
  v.box(0, 3.4, bz + 0.6, W - 1.2, 0.25, 1, '#6a3e1e');
  v.box(0, 5, bz + 0.6, W - 1.2, 0.25, 1, '#6a3e1e');
  snowman(v, -2.6, 3.65, bz + 0.6);
  gingerbread(v, -1, 4.1, bz + 0.6);
  lollipop(v, 2.6, 3.65, bz + 0.6);
  candyCane(v, 1.2, 3.65, bz + 0.6);
  candyCane(v, 3.6, 3.65, bz + 0.6, 1.1);
  addGift(v, -3.3, 5.25, bz + 0.6, 0.6, '#2fae4a', '#ffd21f');
  addGift(v, 0.4, 5.25, bz + 0.6, 0.55, '#e8202a', '#ffffff');
  addGift(v, 3, 5.25, bz + 0.6, 0.65, '#2f6bff', '#ffffff');
  // the counter: a log front with a grey stone footing, a garland along its top and a wreath
  const CT = 2.5;
  v.box(0, 0.35, fz - 0.15, W - 1.2, 0.45, 0.85, STONE);
  for (let i = 0; i < 12; i++) v.box(-W / 2 + 0.6 + (i + 0.5) * ((W - 1.2) / 12), 0.8, fz - 0.15, (W - 1.2) / 12 + 0.02, CT - 0.8, 0.7, i % 2 ? '#8a5228' : '#a8682e');
  v.box(0, 0.8, fz + 0.25, W - 1.2, 0.3, 0.12, '#2fae4a');
  v.box(0, CT, fz - 0.15, W - 0.8, 0.35, 1.2, '#6a3e1e');
  for (let i = 0; i < 16; i++) {
    const x = -W / 2 + 0.7 + i * ((W - 1.4) / 15);
    v.box(x, CT - 0.5 + (i % 2) * 0.1, fz + 0.45, 0.7, 0.7, 0.45, i % 3 ? '#1f8a3a' : '#2fae4a', { rz: (i % 2 ? 0.3 : -0.3) });
    if (i % 4 === 1) v.box(x, CT - 0.55, fz + 0.72, 0.24, 0.24, 0.12, ['#e8202a', '#ffd21f', '#3ad0ff'][i % 3]);
  }
  wreath(v, 0, 1.6, fz + 0.32);
  // the snowy striped roof, icicles under its front edge and a string of lights under that
  gableRoof(v, { W: W + 1.6, ridge: POST + 2.6, eave: POST + 0.3, out: D / 2 + 1.1, a: '#e8202a', b: '#ffffff', thick: 0.5, scallops: false });
  const rise = 2.3, out = D / 2 + 1.1, ang = Math.atan2(rise, out);
  for (const s of [1, -1]) v.box(0, POST + 1.45 + 0.4, s * out * 0.42, W + 1.9, 0.55, Math.hypot(out, rise) * 0.75, '#ffffff', { rx: s * ang });
  v.box(0, POST + 2.75, 0, W + 2, 0.6, 1.2, '#ffffff');
  const ice = rng(5);
  for (let x = -W / 2 - 0.6; x <= W / 2 + 0.6; x += 0.55) {
    const l = 0.4 + ice() * 0.9;
    v.box(x, POST + 0.25 - l, out, 0.22, l, 0.22, '#d8f2ff');
  }
  v.box(0, POST + 0.05, out + 0.1, W + 1.9, 0.45, 0.4, '#ffffff');  // snow on the eave
  const BULB = ['#e8202a', '#ffd21f', '#2fae4a', '#3ad0ff', '#ff7ad9'];
  for (let i = 0; i < 15; i++) {
    const u = i / 14, x = -W / 2 + 0.4 + u * (W - 0.8);
    v.box(x, POST - 0.75 - Math.sin(u * Math.PI * 3) ** 2 * 0.35, fz + 0.3, 0.3, 0.38, 0.3, BULB[i % BULB.length]);
  }
  // a little candy-cane arch at each side, with gifts piled by it
  for (const sx of [-1, 1]) {
    candyPost(v, sx * (W / 2 + 1.5), fz + 0.4, 3.6, 0.8, -sx);
    addGift(v, sx * (W / 2 + 1.5), 0, fz + 1.6, 1.3, sx > 0 ? '#e8202a' : '#2f6bff', sx > 0 ? '#ffd21f' : '#ffffff');
    addGift(v, sx * (W / 2 + 1.6), 1.1, fz + 1.6, 0.8, '#2fae4a', '#ffffff');
  }
  addGift(v, -W / 2 - 1.2, 0, bz + 0.6, 1.4, '#ffd21f', '#e8202a', 1.1);
  group.add(v.mesh({ flat: true }));
  group.add(floorRing(2.8, '#ff2a2a', '#ffe9a0', fz + 3.6));
  group.add(title('Christmas Shop', '#ff5a5a', '#4a0a10', POST + 5.2));
  group.userData.npc = { x: 0, y: 0.35, z: bz + 1.75, costume: 'santa' };
  return group;
}

// ---------------------------------------------------------------- Fuse Machine

export function buildFuseMachine() {
  const group = new THREE.Group();
  const v = new Voxels();
  const NAVY = '#1c2a5e', BLUE = '#2f6bff', LIGHT = '#5fb4ff', YEL = '#ffd21f', ORANGE = '#ff9a2a';
  // the base: a hazard-striped plinth
  v.box(0, 0, 0, 12.4, 0.5, 7.2, '#2a2f3a');
  for (let i = 0; i < 14; i++) v.box(-5.6 + i * 0.86, 0.5, 3.45, 0.86, 0.6, 0.2, i % 2 ? '#1a1a1a' : YEL);

  // the left block: navy, with three tall glass tubes at the front between white columns,
  // three round yellow lights over them
  v.box(-3.2, 0.5, 0, 5.6, 5.2, 6, NAVY);
  v.box(-3.2, 5.7, 0, 5.9, 0.45, 6.3, LIGHT);
  for (let i = 0; i < 4; i++) v.box(-5.6 + i * 1.6, 0.9, 3.05, 0.45, 4.2, 0.3, '#f2f6ff');
  for (let i = 0; i < 3; i++) {
    const x = -4.8 + i * 1.6;
    v.box(x, 0.9, 3.05, 1.1, 4.2, 0.12, '#bfe8ff');
    v.box(x, 1.4 + i * 0.6, 3.1, 1.1, 2.2, 0.1, YEL);      // what is fusing, in yellow
    for (let k = 0; k < 4; k++) v.box(x, 1.3 + k * 1, 3.15, 1.1, 0.12, 0.06, '#ffffff');
    v.box(x, 5.15, 3.1, 0.7, 0.7, 0.2, '#ffe14a');          // a round lamp
  }
  // a pressure gauge and a little screen on its left side
  v.box(-6.05, 2.6, 0.6, 0.2, 1.8, 1.8, '#ffffff');
  v.box(-6.1, 3.4, 0.6, 0.1, 0.8, 0.12, '#e8202a', { rx: 0.6 });
  v.box(-6.05, 1, -1.4, 0.2, 1.2, 1.6, '#16224a');
  v.box(-6.1, 1.2, -1.4, 0.06, 0.8, 1.2, '#2ad0ff');

  // the right block: blue, a big porthole fan on its side, white roof vents, two chimneys
  v.box(2.8, 0.5, -0.3, 6.4, 4.6, 5.6, BLUE);
  v.box(2.8, 5.1, -0.3, 6.6, 0.4, 5.8, NAVY);
  for (let i = 0; i < 5; i++) v.box(2.2 + i * 0.6, 5.5, -0.6, 0.35, 0.3, 3.4, '#f2f6ff', { rz: 0.5 });
  for (const [x, z, h] of [[4.9, -2, 3.2], [3.6, -2.4, 2.4]]) {
    v.box(x, 5.5, z, 1.1, h, 1.1, '#9aa4b0');
    v.box(x, 5.5 + h, z, 1.3, 0.35, 1.3, '#c8d0da');
  }
  // the hatch at the front: a dark arch with a yellow rim and a ramp out of it
  v.box(1.6, 0.5, 2.55, 2.6, 2.8, 0.3, YEL);
  v.box(1.6, 0.6, 2.62, 2.1, 2.4, 0.3, '#10131c');
  v.box(1.6, 0.4, 3.6, 2.2, 0.3, 2.2, '#c8d0da', { rx: 0.25 });
  // a control desk at the left front, with coloured buttons
  v.box(-6.2, 0.5, 2.8, 1.6, 1.8, 1.6, NAVY);
  v.box(-6.2, 2.3, 2.9, 1.8, 0.3, 1.8, '#2a3a7a', { rx: -0.3 });
  ['#e8202a', '#ffd21f', '#3aff6a', '#3ad0ff'].forEach((c, i) => v.box(-6.6 + (i % 2) * 0.8, 2.55, 2.6 + Math.floor(i / 2) * 0.6, 0.4, 0.2, 0.4, c));
  // orange pipes along the top and down the right block, with a red valve
  v.box(-1.2, 5.9, 2.2, 4.8, 0.55, 0.55, ORANGE);
  v.box(-3.6, 5.9, 2.2, 0.75, 0.75, 0.75, shade(ORANGE, 1.1));
  v.box(5.9, 1, 1.2, 0.5, 3.6, 0.5, ORANGE);
  v.box(5.9, 4.4, 1.2, 0.5, 0.5, 1.4, ORANGE);
  v.box(6.15, 2.4, 1.2, 0.3, 0.8, 0.8, '#e8202a');
  group.add(v.mesh({ flat: true }));

  // the porthole fan on the right block's front
  const fan = new THREE.Group();
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.28, 8, 24), lambert('#f2f6ff'));
  const back = new THREE.Mesh(new THREE.CircleGeometry(1.3, 24), lambert('#2a2f3a'));
  back.position.z = -0.05;
  const blades = new THREE.Group();
  for (let i = 0; i < 6; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.15, 0.08), lambert('#c8d0da'));
    b.position.set(Math.cos((i / 6) * Math.PI * 2) * 0.55, Math.sin((i / 6) * Math.PI * 2) * 0.55, 0.05);
    b.rotation.z = (i / 6) * Math.PI * 2 - Math.PI / 2 + 0.4;
    blades.add(b);
  }
  fan.add(rim, back, blades);
  fan.position.set(4.4, 2.8, 2.5);
  group.add(fan);

  // the glass capsule on top of the left block, with yellow rings, a cyan cap and a knob,
  // and a swirl of colour turning inside it
  const glass = lambert('#c8f2ff', { transparent: true, opacity: 0.45, emissive: '#9fe8ff', emissiveIntensity: 0.3 });
  const cap = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.set(-3.2, y, 0); group.add(m); return m; };
  cap(new THREE.CylinderGeometry(2.4, 2.6, 0.6, 20), lambert(NAVY), 6.45);
  cap(new THREE.CylinderGeometry(2.3, 2.3, 0.35, 20), lambert(YEL), 6.9);
  cap(new THREE.CylinderGeometry(2.1, 2.1, 3, 20), glass, 8.6);
  cap(new THREE.CylinderGeometry(2.3, 2.3, 0.35, 20), lambert(YEL), 10.25);
  cap(new THREE.SphereGeometry(2.2, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), lambert(LIGHT), 10.4);
  cap(new THREE.SphereGeometry(0.6, 14, 10), lambert('#7ff4ff', { emissive: '#5ff0ff', emissiveIntensity: 0.7 }), 12.75);
  const swirl = new THREE.Group();
  ['#ff5ad8', '#5a7aff', '#ffffff', '#ff5ad8', '#5a7aff'].forEach((c, i) => {
    const s = new THREE.Mesh(new THREE.TorusGeometry(0.55 + (i % 2) * 0.12, 0.12, 6, 16), lambert(c, { emissive: c, emissiveIntensity: 0.5 }));
    s.rotation.x = Math.PI / 2;
    s.position.y = -0.9 + i * 0.45;
    swirl.add(s);
  });
  swirl.position.set(-3.2, 8.6, 0);
  group.add(swirl);

  // a blue egg with a gold star pattern sitting on the ramp, ready to go in
  const egg = new THREE.Mesh(new THREE.SphereGeometry(0.75, 16, 12), lambert('#2f5ad8'));
  egg.scale.set(1, 1.25, 1);
  egg.position.set(1.6, 1.4, 4);
  group.add(egg);

  group.add(title('Fuse Machine', '#9fd8ff', '#0a1a3a', 15.2, 1.3, { text: '0/3', size: 64, font: FONT_UI, weight: 800, fill: '#d8ecff', stroke: '#0a1a3a' }));
  group.userData.spin = (dt, t) => {
    blades.rotation.z -= dt * 3;
    swirl.rotation.y += dt * 1.6;
    swirl.position.y = 8.6 + Math.sin(t * 1.8) * 0.2;
  };
  return group;
}

// ---------------------------------------------------------------- the "???" board (coming soon)

// A chalkboard on two posts, tilted back a little, with "???" and a small "coming soon" line.
export function buildMysteryBoard() {
  const group = new THREE.Group();
  const v = new Voxels();
  for (const s of [-1, 1]) {
    v.box(s * 1.9, 0, 0, 0.45, 3.6, 0.45, '#6a3e22');
    v.box(s * 1.9, 0, 0, 0.75, 0.4, 0.75, STONE);
  }
  v.box(0, 1.5, 0, 4.6, 2.9, 0.35, '#7a4a28');
  v.box(0, 1.7, 0.2, 4.1, 2.5, 0.06, '#24302a');
  const board = v.mesh({ flat: true });
  board.rotation.x = -0.12;
  group.add(board);
  const text = makeBillboard([
    { text: 'New Mutation', size: 34, font: FONT_UI, weight: 800, fill: '#ff6a6a', stroke: '#111111' },
    { text: '???', size: 96, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#111111' },
  ], 1.9);
  text.position.set(0, 3, 0.5);
  group.add(text);
  return group;
}

// ---------------------------------------------------------------- the FREE gift

export function buildFreeGift() {
  const group = new THREE.Group();
  const v = new Voxels();
  const W = 2.6, H = 3, Y = '#ffd21f', R = '#e8202a';
  v.box(0, 0, 0, W, H, W, R);
  for (let y = 0.5; y < H; y += 1) studsX(v, -W / 2 + 0.4, W / 2 - 0.4, y, W / 2, shade(R, 1.1), 0.9);
  v.box(0, H, 0, W + 0.3, 0.6, W + 0.3, R);                  // the lid
  v.box(0, -0.01, 0, W + 0.04, H + 0.62, 0.55, Y);           // ribbons both ways
  v.box(0, -0.01, 0, 0.55, H + 0.62, W + 0.04, Y);
  for (const s of [-1, 1]) {                                 // the bow: two loops and tails
    v.box(s * 0.55, H + 0.6, 0, 1, 0.9, 0.45, Y, { rz: s * -0.6 });
    v.box(s * 0.3, H + 0.6, 0.4, 0.35, 0.7, 0.35, shade(Y, 0.9), { rx: 0.5, rz: s * 0.3 });
  }
  v.box(0, H + 0.6, 0, 0.5, 0.5, 0.5, shade(Y, 1.1));
  const box = v.mesh({ flat: true });
  const holder = new THREE.Group();
  box.position.y = 0.6;
  holder.add(box);
  group.add(holder);
  const glow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.6, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;
  group.add(glow);
  const label = makeBillboard([{ text: 'FREE!', size: 96, font: FONT_TITLE, weight: 400, fill: '#6aff5a', stroke: '#0a1a10' }], 1.8);
  label.position.y = H + 3;
  group.add(label);
  group.userData.spin = (dt, t) => {
    holder.rotation.y += dt * 0.7;
    holder.position.y = 0.4 + Math.sin(t * 2.2) * 0.3;
    label.position.y = H + 3 + Math.sin(t * 2.2) * 0.3;
  };
  return group;
}

// ---------------------------------------------------------------- the King Egg (little blocks)

// An egg built of little cubes: gold on top with lighter flecks, red flames licking up from the
// bottom through an orange band. Its foot is at y = 0, in the units it is built in.
export function buildBlockEgg(H = 3.6, cell = 0.24) {
  const v = new Voxels();
  const R = H * 0.38, c = H * 0.44;
  const rand = rng(23);
  const rAt = (y) => {
    const t = (y - c) / (y > c ? H - c : c);
    const r = R * Math.sqrt(Math.max(0, 1 - t * t));
    return y > c ? r * (1 - 0.12 * t) : r;
  };
  const n = Math.ceil(R / cell) + 1;
  for (let iy = 0; iy * cell < H; iy++) {
    const y = (iy + 0.5) * cell;
    const r = rAt(y);
    for (let ix = -n; ix <= n; ix++) for (let iz = -n; iz <= n; iz++) {
      const x = ix * cell, z = iz * cell, d = Math.hypot(x, z);
      if (d > r || d < r - cell * 1.8) continue; // only the shell
      const a = Math.atan2(z, x);
      const flame = H * (0.32 + 0.16 * Math.abs(Math.sin(a * 3)) + 0.06 * Math.sin(a * 7));
      let col;
      if (y < flame - 0.25) col = rand() < 0.15 ? '#c81a1a' : '#e8282e';
      else if (y < flame + 0.1) col = '#ff7a1a';
      else col = rand() < 0.18 ? '#fff08a' : rand() < 0.3 ? '#ffc21a' : '#ffd82a';
      v.box(x, iy * cell, z, cell, cell, cell, col);
    }
  }
  const mesh = v.mesh({ flat: true });
  mesh.castShadow = true;
  return mesh;
}

// The King Egg's spot: a golden glow on the ground and its title. The egg itself is held up by
// a character (see StartingPlace / Shopkeeper).
export function buildKingEggSpot() {
  const group = new THREE.Group();
  const glow = new THREE.Mesh(new THREE.CircleGeometry(3.6, 32), new THREE.MeshBasicMaterial({ color: '#fff3a0', transparent: true, opacity: 0.7, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.05;
  const ring = new THREE.Mesh(new THREE.RingGeometry(3.4, 3.9, 36), new THREE.MeshBasicMaterial({ color: '#ffd21f', transparent: true, opacity: 0.9, depthWrite: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.06;
  group.add(glow, ring);
  const label = makeBillboard([
    { text: '[NEW!]', size: 60, font: FONT_TITLE, weight: 400, fill: '#ff9a2a', stroke: '#3a1400' },
    { text: 'KING EGG', size: 84, font: FONT_TITLE, weight: 400, fill: '#ff6ad8', stroke: '#2a0a3a' },
  ], 2.8);
  label.position.y = 9.6;
  group.add(label);
  return group;
}

// ---------------------------------------------------------------- the Limited country balls

const FLAGS = {
  // blue and white stripes, with the blue corner and its white cross at the upper front-left
  greece(g, w, h) {
    for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#1a5fd0'; g.fillRect(0, (i * h) / 9, w, h / 9 + 1); }
    const x0 = w * 0.08, cw = w * 0.17, ch = (h * 5) / 9;
    g.fillStyle = '#1a5fd0'; g.fillRect(x0, 0, cw, ch);
    g.fillStyle = '#ffffff'; g.fillRect(x0 + cw * 0.4, 0, cw * 0.2, ch); g.fillRect(x0, ch * 0.4, cw, ch * 0.2);
  },
  // green on the left of the front, red round the rest, the yellow sphere-and-shield on the line
  portugal(g, w, h) {
    g.fillStyle = '#e8202a'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#1f8a3a'; g.fillRect(0, 0, w * 0.2, h); g.fillRect(w * 0.78, 0, w * 0.22, h);
    const cx = w * 0.2, cy = h * 0.55, r = h * 0.12;
    g.strokeStyle = '#ffd21f'; g.lineWidth = h * 0.035;
    g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.ellipse(cx, cy, r, r * 0.35, 0, 0, Math.PI * 2); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(cx - r * 0.45, cy - r * 0.55, r * 0.9, r * 1.1);
    g.fillStyle = '#e8202a'; g.fillRect(cx - r * 0.35, cy - r * 0.45, r * 0.7, r * 0.9);
    g.fillStyle = '#1a3fa8'; for (const [dx, dy] of [[0, 0], [-0.18, -0.2], [0.18, -0.2], [-0.18, 0.2], [0.18, 0.2]]) g.fillRect(cx + dx * r - r * 0.07, cy + dy * r - r * 0.07, r * 0.14, r * 0.14);
  },
};

function flagTexture(flag) {
  const cv = document.createElement('canvas');
  cv.width = 512; cv.height = 256;
  (FLAGS[flag] || FLAGS.greece)(cv.getContext('2d'), cv.width, cv.height);
  return canvasTexture(cv);
}

// A countryball eye on the ball's surface (pointing out along `dir`): a black-rimmed white oval
// with a pupil, looking a little to the side.
function eye(r, dir, look) {
  const g = new THREE.Group();
  const rimM = lambert('#111111');
  const rim = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), rimM);
  rim.scale.set(0.42 * r, 0.55 * r, 0.12 * r);
  const white = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), lambert('#ffffff'));
  white.scale.set(0.36 * r, 0.49 * r, 0.12 * r);
  white.position.z = 0.03 * r;
  const pupil = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), rimM);
  pupil.scale.set(0.15 * r, 0.2 * r, 0.08 * r);
  pupil.position.set(look * 0.12 * r, -0.04 * r, 0.1 * r);
  const shine = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), lambert('#ffffff', { emissive: '#ffffff', emissiveIntensity: 0.6 }));
  shine.scale.set(0.05 * r, 0.06 * r, 0.04 * r);
  shine.position.set(look * 0.12 * r + 0.06 * r, 0.06 * r, 0.16 * r);
  g.add(rim, white, pupil, shine);
  g.position.copy(dir).multiplyScalar(r * 0.98);
  g.lookAt(dir.clone().multiplyScalar(r * 3));
  return g;
}

// Greece's helmet: a bronze dome with cheek guards and a nose guard, and a tall red horsehair
// crest fanning over the top from front to back.
function crestedHelmet(r) {
  const g = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: '#c8a048', metalness: 0.6, roughness: 0.35 });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 1.04, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), bronze);
  dome.position.y = r * 0.12;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.83, r * 0.86, r * 0.16, 24, 1, true), bronze);
  band.position.y = r * 0.36;
  g.add(dome, band);
  for (const s of [-1, 1]) {                       // cheek guards hanging down each side
    const guard = new THREE.Mesh(new THREE.BoxGeometry(r * 0.12, r * 0.55, r * 0.5), bronze);
    guard.position.set(s * r * 0.86, r * 0.15, r * 0.15);
    guard.rotation.z = s * 0.15;
    g.add(guard);
  }
  // the crest: a holder ridge and bristles fanning out from it
  const red = lambert('#e01818');
  const ridge = new THREE.Mesh(new THREE.BoxGeometry(r * 0.14, r * 0.2, r * 1.6), bronze);
  ridge.position.y = r * 1.1;
  g.add(ridge);
  const rand = rng(9);
  for (let i = 0; i < 70; i++) {
    const t = (i / 69 - 0.5) * 2.4;               // front to back along the top
    const len = r * (0.75 + rand() * 0.25) * (1 - Math.abs(t) * 0.12);
    const b = new THREE.Mesh(new THREE.BoxGeometry(r * 0.05, len, r * 0.05), red);
    const a = t * 0.95;                            // fan angle
    b.position.set((rand() - 0.5) * r * 0.08, r * 1.15 + Math.cos(a) * len * 0.5, Math.sin(a) * len * 0.5 + t * r * 0.15);
    b.rotation.x = a;
    g.add(b);
  }
  return g;
}

// Portugal's pith helmet: a khaki dome with a band, a small knob on top and a wide sloping brim.
function pithHelmet(r) {
  const g = new THREE.Group();
  const khaki = lambert('#a89668');
  const dome = new THREE.Mesh(new THREE.SphereGeometry(r * 0.82, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), khaki);
  dome.scale.y = 0.75;
  dome.position.y = r * 0.62;
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.95, r * 1.18, r * 0.1, 28), lambert('#968458'));
  brim.position.y = r * 0.6;
  const band = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.83, r * 0.84, r * 0.14, 28), lambert('#6a5a3a'));
  band.position.y = r * 0.7;
  const knob = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.12, r * 0.12, 10), khaki);
  knob.position.y = r * 1.26;
  g.add(dome, brim, band, knob);
  g.rotation.z = -0.12;
  return g;
}

export function buildLimitedEgg({ name, income, flag, price = '499', left = '883 / 1,000' }) {
  const group = new THREE.Group();
  const pad = new Voxels();
  pad.box(0, 0, 0, 6, 0.6, 6, '#2fd8b8');
  pad.box(0, 0.6, 0, 5.2, 0.15, 5.2, '#7ff8e0');
  pad.box(0, -0.02, 0, 6.6, 0.12, 6.6, '#f4f8ff');
  group.add(pad.mesh({ flat: true }));

  const r = 2.4;
  const ball = new THREE.Group();
  const body = new THREE.Mesh(new THREE.SphereGeometry(r, 40, 28), new THREE.MeshStandardMaterial({ map: flagTexture(flag), roughness: 0.55 }));
  body.castShadow = true;
  ball.add(body);
  // the eyes, a little apart on its front, looking slightly sideways
  const look = flag === 'greece' ? -1 : 1;
  for (const s of [-1, 1]) ball.add(eye(r, new THREE.Vector3(s * 0.38, 0.1, 0.92).normalize(), look));
  ball.add(flag === 'portugal' ? pithHelmet(r) : crestedHelmet(r));
  ball.position.y = 0.75 + r;
  group.add(ball);

  const head = makeBillboard([
    { text: 'Limited', size: 52, font: FONT_UI, weight: 800, fill: '#ffa21a', stroke: '#3a1a00' },
    { text: name, size: 80, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#1a1a2a' },
    { text: income, size: 56, font: FONT_UI, weight: 800, fill: '#c8ff3a', stroke: '#1a2a00' },
  ], 3.8);
  head.position.y = 0.75 + r * 2 + 3.4;
  group.add(head);
  const stock = makeBillboard([
    { text: `⬢ ${price}`, size: 56, font: FONT_UI, weight: 800, fill: '#3aff8a', stroke: '#0a2a14' },
    { text: left, size: 50, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#111111' },
    { text: 'Remaining', size: 36, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#111111' },
  ], 2, { depthTest: false, renderOrder: 6 });
  stock.position.set(0, 0.75 + r * 0.95, r + 0.4);
  group.add(stock);
  let t0 = Math.random() * 6;
  group.userData.spin = (dt, t) => {
    ball.rotation.y = Math.sin((t + t0) * 0.6) * 0.35;   // it looks about
    ball.position.y = 0.75 + r + Math.abs(Math.sin((t + t0) * 2.2)) * 0.25;
  };
  return group;
}

// ---------------------------------------------------------------- Christmas lights on the walls

// Strings of coloured bulbs hanging in loops along the given wall faces, just below their tops.
// runs: [{ a: [x, z], b: [x, z] }] in world units; y: the hooks' height.
export function buildWallLights(scene, runs, { y, hookEvery = 16, sag = 3.2, bulbEvery = 2 }) {
  const COLORS = ['#ff3a3a', '#ffe14a', '#3ad0ff', '#3aff6a', '#ff7ad9', '#ff9a1a'].map((c) => new THREE.Color(c));
  const pts = [];   // the bulbs
  const segs = [];  // the wire, as pairs of points for LineSegments
  for (const { a, b } of runs) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const loops = Math.max(1, Math.round(len / hookEvery));
    const per = Math.max(2, Math.round(len / loops / bulbEvery));
    for (let l = 0; l < loops; l++) {
      let prev = null;
      for (let i = 0; i <= per; i++) {
        const t = (l + i / per) / loops, u = i / per;
        const p = new THREE.Vector3(a[0] + (b[0] - a[0]) * t, y - sag * 4 * u * (1 - u), a[1] + (b[1] - a[1]) * t);
        if (prev) segs.push(prev, p);
        if (i > 0 && i < per) pts.push(p.clone().setY(p.y - 0.5));
        prev = p;
      }
    }
  }
  const line = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(segs), new THREE.LineBasicMaterial({ color: '#2a3a2a' }));
  scene.add(line);

  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ color: '#ffffff' }), pts.length);
  const m = new THREE.Matrix4();
  pts.forEach((p, i) => {
    m.makeScale(1, 1.35, 1).setPosition(p);
    bulbs.setMatrixAt(i, m);
    bulbs.setColorAt(i, COLORS[i % COLORS.length]);
  });
  bulbs.frustumCulled = false;
  scene.add(bulbs);

  // a gentle twinkle: every half second the colours step along the string
  let acc = 0, shift = 0;
  return (dt) => {
    acc += dt;
    if (acc < 0.6) return;
    acc = 0;
    shift = (shift + 1) % COLORS.length;
    for (let i = 0; i < pts.length; i++) bulbs.setColorAt(i, COLORS[(i + shift) % COLORS.length]);
    bulbs.instanceColor.needsUpdate = true;
  };
}
