// The things standing in the plaza, in the look of the reference video:
//  - the Hammer Shop and Aura Shop: yellow wooden market stalls with a scalloped striped awning
//    (blue / pink), a striped counter front, goods on the counter and a cash register, a framed name
//    board on top (crossed hammers / gold stars over it), on a glowing ring;
//  - the Free Reward chest on a golden glow;
//  - the Animal Merger: a blue machine with a big studded ring round a glowing orb, two glass tanks
//    with domed caps, arms with cyan orbs, on an octagonal platform with a cyan glow;
//  - the friends' egg nest: a big twig nest with five see-through eggs (green plus on each) under an
//    "INVITE FRIENDS" board on two posts with gold coins hanging from it.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { makeBillboard, makeTextPlane, FONT_TITLE, FONT_UI } from '../util/canvasText.js';
import { shineRing, eggGeometry, shade, rng } from '../util/geometry.js';

const WOOD = '#ffc43a';       // the stalls' yellow-painted wood
const WOOD_DARK = '#e8a21f';
const lambert = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });

// ---------------------------------------------------------------- stalls

function stall({ theme, light, glow, name, textColor, stripes, goods, top }) {
  const group = new THREE.Group();
  const vox = new Voxels();
  const W = 9, D = 5;
  const front = D / 2 - 0.6;

  // the base it stands on, in the theme colour
  vox.box(0, 0, 0.2, W + 0.8, 0.5, D + 0.4, theme);
  // the counter front: vertical stripes, a coloured band at the foot
  const n = 10;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + (i + 0.5) * (W / n);
    vox.box(x, 0.5, front, W / n, 2.7, 0.4, stripes[i % stripes.length]);
  }
  vox.box(0, 0.5, front + 0.25, W, 0.45, 0.2, theme);
  vox.box(0, 0.5, -0.2, W - 0.2, 2.7, D - 1.6, '#fff6dc');      // the body of the counter
  // the counter top: a thick yellow plank sticking out in front, with a lighter edge
  vox.box(0, 3.2, 0.1, W + 0.6, 0.5, D - 0.6, WOOD);
  vox.box(0, 3.25, front + 0.6, W + 0.6, 0.4, 0.5, shade(WOOD, 1.1));
  // the back wall: pale with light stripes
  for (let i = 0; i < 6; i++) vox.box(-W / 2 + (i + 0.5) * (W / 6), 3.7, -D / 2 + 0.4, W / 6, 4.2, 0.4, i % 2 ? '#ffffff' : light);
  // four square posts with lighter caps
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * (W / 2 - 0.1), z = sz > 0 ? front + 0.4 : -D / 2 + 0.4;
    vox.box(x, 0.5, z, 0.8, 8.4, 0.8, sz > 0 ? WOOD : WOOD_DARK);
    vox.box(x, 8.9, z, 1, 0.4, 1, '#fff1b8');
  }

  // the awning: stripes sloping down to the front, each ending in a rounded scallop
  const s = 9, sw = (W + 1.2) / s;
  for (let i = 0; i < s; i++) {
    const x = -W / 2 - 0.6 + (i + 0.5) * sw;
    const c = i % 2 ? theme : '#ffffff';
    vox.box(x, 7.4, 0.5, sw + 0.02, 0.45, D + 1.2, c, { rx: 0.22 });
    vox.box(x, 6.4, D / 2 + 1.05, sw - 0.1, 0.8, 0.35, c);
    vox.box(x, 6.0, D / 2 + 1.05, sw - 0.6, 0.45, 0.35, c);
  }
  vox.box(0, 8.3, -0.3, W + 1.2, 0.5, D - 0.6, shade(theme, 0.85));

  // the name board: a yellow frame, a coloured border and a pale middle
  vox.box(0, 8.8, -0.4, W - 0.4, 3.4, 0.6, WOOD);
  vox.box(0, 9.05, -0.1, W - 1, 2.9, 0.2, theme);
  vox.box(0, 9.3, 0.02, W - 1.5, 2.4, 0.2, '#fffbea');
  for (const sx of [-1, 1]) vox.box(sx * (W / 2 - 0.5), 8.8, -0.4, 0.7, 4, 0.8, WOOD_DARK);
  group.add(vox.mesh({ flat: true }));
  const label = makeTextPlane([{ text: name, size: 72, font: FONT_TITLE, weight: 400, fill: textColor, stroke: '#ffffff' }], 1.9);
  label.position.set(0, 10.5, 0.18);
  if (label.geometry.parameters.width > W - 1.8) label.scale.setScalar((W - 1.8) / label.geometry.parameters.width);
  group.add(label);

  // goods on the counter, and a red cash register at the right-hand end
  goods.forEach((g, i) => {
    g.position.set(-W / 2 + 1.2 + i * ((W - 3.6) / (goods.length - 1 || 1)), 3.7, 0.4);
    group.add(g);
  });
  const till = new Voxels();
  till.box(W / 2 - 1.2, 3.7, 0.4, 1.4, 1.1, 1.2, '#e8322e');
  till.box(W / 2 - 1.2, 4.0, 1.02, 1.1, 0.6, 0.05, '#ffffff');
  till.box(W / 2 - 1.2, 4.8, 0.2, 1.2, 0.5, 0.6, '#c42420');
  group.add(till.mesh({ flat: true }));

  if (top) group.add(top);
  group.add(shineRing(8.4, glow[0], glow[1]));
  return group;
}

export function miniHammer(head = '#b9c3cf', handle = '#8a5a30') {
  const vox = new Voxels();
  vox.box(0, 0, 0, 0.35, 1.9, 0.35, handle);
  vox.box(0, 1.8, 0, 1.4, 0.75, 0.75, head);
  vox.box(0.75, 1.88, 0, 0.15, 0.6, 0.6, shade(head, 0.8));
  vox.box(-0.75, 1.88, 0, 0.15, 0.6, 0.6, shade(head, 0.8));
  const m = vox.mesh({ flat: true });
  m.rotation.z = 0.3;
  return m;
}

// a little blue tray with a hammer lying in it
function hammerTray(head) {
  const g = new THREE.Group();
  const vox = new Voxels();
  vox.box(0, 0, 0, 1.6, 0.5, 1.4, '#ffd34a');
  vox.box(0, 0.25, 0, 1.3, 0.3, 1.1, '#2a4fc9');
  g.add(vox.mesh({ flat: true }));
  const h = miniHammer(head);
  h.scale.setScalar(0.75);
  h.position.set(0, 0.4, 0);
  g.add(h);
  return g;
}

function crystal(color) {
  const g = new THREE.Group();
  const vox = new Voxels();
  vox.box(0, 0, 0, 1.4, 0.5, 1.2, '#ffd34a');
  g.add(vox.mesh({ flat: true }));
  const mat = lambert(color, { emissive: color, emissiveIntensity: 0.35 });
  const big = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), mat);
  big.scale.set(0.8, 1.5, 0.8);
  big.position.y = 1.2;
  const small = new THREE.Mesh(new THREE.OctahedronGeometry(0.35, 0), mat);
  small.scale.set(0.8, 1.4, 0.8);
  small.position.set(0.45, 0.9, 0.15);
  small.rotation.z = -0.3;
  g.add(big, small);
  return g;
}

// two hammers crossed over the Hammer Shop's board
function crossedHammers() {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    const vox = new Voxels();
    vox.box(0, -3, 0, 0.45, 4.2, 0.45, '#c0642a');
    vox.box(0, 1, 0, 2.6, 1.4, 1.3, '#dfe6ee');
    vox.box(s * 1.35, 1.1, 0, 0.2, 1.2, 1.1, '#b9c3cf');
    const m = vox.mesh({ flat: true });
    m.rotation.z = s * 0.7;
    m.position.set(s * 1.4, 0, 0);
    g.add(m);
  }
  g.position.set(0, 14.2, -0.4);
  return g;
}

function star(color, size = 1) {
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 ? 0.42 : 1;
    const x = Math.cos(a) * r * size, y = Math.sin(a) * r * size;
    if (i) shape.lineTo(x, y); else shape.moveTo(x, y);
  }
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.35 * size, bevelEnabled: false });
  geo.translate(0, 0, -0.17 * size);
  return new THREE.Mesh(geo, lambert(color, { emissive: color, emissiveIntensity: 0.25 }));
}

// gold stars on the Aura Shop's posts and a cyan one over the board, in a ring of light
function auraStars() {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) {
    const s = star('#ffc928', 0.8);
    s.position.set(sx * 4.4, 10.1, 1.95);
    g.add(s);
  }
  const mid = star('#5ff0ff', 0.9);
  mid.position.set(0, 13.4, -0.4);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.12, 6, 24), lambert('#ffe14a', { emissive: '#ffe14a', emissiveIntensity: 0.4 }));
  halo.position.copy(mid.position);
  g.add(mid, halo);
  return g;
}

export function buildHammerShop() {
  return stall({
    theme: '#2f86ff', light: '#5fd0ff', glow: ['#2f6bff', '#3fe8ff'], name: 'HAMMER SHOP', textColor: '#2b5fd9',
    stripes: ['#ffffff', '#ffd34a'],
    goods: [hammerTray('#cfd6de'), hammerTray('#ffcf3a'), hammerTray('#9fe8ff'), hammerTray('#c9a0ff')],
    top: crossedHammers(),
  });
}

export function buildAuraShop() {
  const shop = stall({
    theme: '#ff4fb4', light: '#ffb8e6', glow: ['#b03dff', '#ff5fc8'], name: 'AURA SHOP', textColor: '#b02fd0',
    stripes: ['#ffffff', '#ff8fd0', '#ffd34a'],
    goods: [crystal('#ff7ad9'), crystal('#5ff0ff'), crystal('#ffe14a'), crystal('#9a5cff')],
    top: auraStars(),
  });
  // a big purple crystal standing beside the stall
  const big = crystal('#a35cff');
  big.scale.setScalar(1.7);
  big.position.set(-6, 0, 2.6);
  shop.add(big);
  return shop;
}

// ---------------------------------------------------------------- free reward chest

export function buildFreeReward() {
  const group = new THREE.Group();
  const vox = new Voxels();
  vox.box(0, 0, 0, 4.4, 2.2, 3, '#e0302a');
  // a rounded lid, in steps
  vox.box(0, 2.2, 0, 4.4, 0.8, 3, '#ec4038');
  vox.box(0, 3.0, 0, 4.4, 0.5, 2.3, '#ec4038');
  vox.box(0, 3.5, 0, 4.4, 0.3, 1.3, '#ec4038');
  // gold bands, rim and lock
  for (const x of [-2.05, 2.05]) vox.box(x, 0, 0, 0.4, 3.85, 3.15, '#ffc928');
  for (const x of [-0.9, 0.9]) vox.box(x, 0, 0, 0.35, 3.85, 3.1, '#ffd84a');
  vox.box(0, 2.05, 0, 4.6, 0.35, 3.25, '#ffc928');
  vox.box(0, 1.3, 1.55, 0.9, 1.2, 0.3, '#ffe680');
  vox.box(0, 1.5, 1.72, 0.3, 0.5, 0.1, '#5a3a00');
  group.add(vox.mesh({ flat: true }));
  for (const x of [-1.5, 1.5]) {   // little red stars on the gold bands of the front
    const s = star('#ff2a2a', 0.35);
    s.position.set(x, 1, 1.62);
    group.add(s);
  }
  group.add(shineRing(5, '#ff9a1a', '#ffe14a'));
  const label = makeBillboard([{ text: 'FREE REWARD', size: 72, font: FONT_TITLE, weight: 400, fill: '#ffe11a', stroke: '#3a2400' }], 2);
  label.position.y = 6;
  group.add(label);
  group.userData.label = label;
  return group;
}

// ---------------------------------------------------------------- animal merger

const NAVY = '#3a74e8';
const PALE = '#e4f3ff';
const CYAN = '#5fe8ff';
const GOLD = '#ffc928';

export function buildAnimalMerger() {
  const group = new THREE.Group();
  const mat = (c, glow = 0) => lambert(c, glow ? { emissive: c, emissiveIntensity: glow } : {});
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; group.add(o); return o; };

  // the octagonal platform, in two steps
  add(new THREE.CylinderGeometry(6.2, 6.4, 0.8, 8), mat(PALE), 0, 0.4, 0).rotation.y = Math.PI / 8;
  add(new THREE.CylinderGeometry(5, 5.2, 0.6, 8), mat('#a8d4ff'), 0, 1.1, -0.3).rotation.y = Math.PI / 8;

  // the front console with a red lever
  const vox = new Voxels();
  vox.box(0, 1.4, 1.9, 4.2, 1.4, 1.6, NAVY);
  vox.box(0, 2.8, 1.9, 4.4, 0.35, 1.8, GOLD);
  vox.box(0, 1.4, -0.6, 3.4, 1.8, 2.4, '#4a86f0');            // the ring's stand
  vox.box(0, 3.2, -0.6, 3.8, 0.4, 2.6, GOLD);
  group.add(vox.mesh({ flat: true }));
  add(new THREE.SphereGeometry(0.35, 10, 8), mat('#ff2a2a', 0.3), 1.4, 3.6, 2.3);
  add(new THREE.CylinderGeometry(0.1, 0.1, 0.7, 6), mat('#444'), 1.4, 3.2, 2.3);

  // the big standing ring: a thick navy ring, a cyan ring inside it, gold studs, a glowing orb
  const cy = 6.8;
  add(new THREE.TorusGeometry(3, 0.75, 10, 32), mat('#4a86f0'), 0, cy, -0.6);
  add(new THREE.TorusGeometry(2.05, 0.3, 8, 32), mat(CYAN, 0.5), 0, cy, -0.6);
  add(new THREE.CircleGeometry(1.9, 28), mat('#7a3a2a'), 0, cy, -0.75);     // the dark inside
  const orb = add(new THREE.SphereGeometry(1.25, 18, 14), mat('#bff6ff', 0.6), 0, cy, -0.5);
  const studs = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.4), mat(GOLD, 0.2));
    s.position.set(Math.cos(a) * 3, Math.sin(a) * 3, 0.75);
    s.rotation.z = a + Math.PI / 4;
    studs.add(s);
  }
  studs.position.set(0, cy, -0.6);
  group.add(studs);
  // the spike on top: gold fins and a cyan orb
  add(new THREE.CylinderGeometry(0.5, 0.9, 1.8, 8), mat('#4a86f0'), 0, cy + 4.3, -0.6);
  for (const s of [-1, 1]) {
    const fin = add(new THREE.ConeGeometry(0.6, 1.4, 3), mat(GOLD, 0.2), s * 1.05, cy + 3.9, -0.6);
    fin.rotation.z = s * -Math.PI / 2;
  }
  add(new THREE.SphereGeometry(0.55, 12, 10), mat(CYAN, 0.6), 0, cy + 5.5, -0.6);

  // the two glass tanks with navy feet, gold bands and domed caps topped with orbs
  const glass = lambert('#c8f2ff', { transparent: true, opacity: 0.7, emissive: '#9fe8ff', emissiveIntensity: 0.25 });
  const arms = [];
  for (const s of [-1, 1]) {
    const x = s * 4.3, z = -0.2;
    add(new THREE.CylinderGeometry(1.5, 1.6, 1.2, 10), mat(NAVY), x, 2, z);
    add(new THREE.CylinderGeometry(1.62, 1.62, 0.3, 10), mat(GOLD), x, 2.7, z);
    add(new THREE.CylinderGeometry(1.25, 1.25, 3, 14), glass, x, 4.3, z);
    add(new THREE.CylinderGeometry(1.5, 1.5, 0.4, 10), mat(GOLD), x, 5.9, z);
    add(new THREE.CylinderGeometry(1.4, 1.5, 0.8, 10), mat(NAVY), x, 6.5, z);
    add(new THREE.SphereGeometry(1.4, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat(NAVY), x, 6.9, z);
    add(new THREE.SphereGeometry(0.45, 10, 8), mat(CYAN, 0.6), x, 8.5, z);
    // an arm arching from the cap over to the ring, with orbs at its joints
    const pts = [new THREE.Vector3(x, 7.6, z), new THREE.Vector3(x * 0.85, 10.2, z - 0.3), new THREE.Vector3(x * 0.45, 10.6, z - 0.5), new THREE.Vector3(s * 1.8, cy + 2.4, -0.6)];
    const curve = new THREE.CatmullRomCurve3(pts);
    add(new THREE.TubeGeometry(curve, 16, 0.32, 6), mat('#4a86f0'), 0, 0, 0);
    for (const p of pts.slice(1)) arms.push(add(new THREE.SphereGeometry(0.42, 10, 8), mat(CYAN, 0.6), p.x, p.y, p.z));
  }

  group.add(shineRing(8.2, '#2f8cff', '#5ff4ff'));
  const label = makeBillboard([{ text: 'Animal Merger', size: 64, font: FONT_TITLE, weight: 400, fill: '#5fd8ff', stroke: '#07243a' }], 1.6);
  label.position.y = 15;
  group.add(label);
  group.userData.spin = (dt) => {
    studs.rotation.z += dt * 0.6;
    const t = performance.now() / 300;
    orb.material.emissiveIntensity = 0.5 + Math.sin(t) * 0.2;
  };
  return group;
}

// ---------------------------------------------------------------- friends' egg nest

// A green plus painted on an egg's front.
function plusMark(scale) {
  const g = new THREE.Group();
  const m = lambert('#3fd84a', { emissive: '#3fd84a', emissiveIntensity: 0.3 });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.75 * scale, 0.22 * scale, 0.1), m));
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.22 * scale, 0.75 * scale, 0.1), m));
  return g;
}

export function buildFriendNest() {
  const outer = new THREE.Group();
  const group = new THREE.Group();   // built big, then drawn at NEST_SCALE
  const NEST_SCALE = 0.5;
  group.scale.setScalar(NEST_SCALE);
  outer.add(group);
  const vox = new Voxels();
  const rand = rng(51);
  const L = 15, R = 3.4; // the nest's half length along x and half depth
  // the inside: a flat light straw bed
  vox.box(0, 0, 0, L * 1.9, 0.9, R * 1.7, '#e8c48a');
  // twigs piled round the rim, leaning every which way, in browns
  const TWIG = ['#a8692e', '#c4843f', '#8a5424', '#d9a25a', '#b87634'];
  for (let i = 0; i < 160; i++) {
    const a = rand() * Math.PI * 2;
    const x = Math.cos(a) * L * (0.9 + rand() * 0.15);
    const z = Math.sin(a) * R * (0.9 + rand() * 0.25);
    const len = 2.2 + rand() * 3;
    vox.box(x, rand() * 1.4, z, len, 0.38, 0.38, TWIG[Math.floor(rand() * TWIG.length)], { ry: a + Math.PI / 2 + (rand() - 0.5) * 1.6, rz: (rand() - 0.5) * 0.5 });
  }
  // light green leaves poking out round the foot
  for (let i = 0; i < 18; i++) {
    const a = rand() * Math.PI * 2;
    vox.box(Math.cos(a) * L * 1.05, 0, Math.sin(a) * R * 1.25, 1.2, 0.25, 0.8, '#7ee85a', { ry: a, rz: 0.4 });
  }
  // the INVITE FRIENDS board on two posts behind the nest, with gold coins hanging under it
  for (const s of [-1, 1]) {
    vox.box(s * 11.5, 0, -R - 1.2, 0.8, 9.4, 0.8, '#b8742f');
    vox.box(s * 11.5, 9.4, -R - 1.2, 1.1, 0.6, 1.1, '#ffc928');
  }
  vox.box(0, 6.4, -R - 1.2, 22.4, 2.8, 0.5, '#ffc928');
  vox.box(0, 6.6, -R - 0.95, 21.6, 2.4, 0.1, '#16358c');
  group.add(vox.mesh({ flat: true }));
  const sign = makeTextPlane([
    { text: 'INVITE FRIENDS', size: 64, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#0a1440' },
    { text: '+10% Cash per Friend!', size: 40, font: FONT_UI, weight: 700, fill: '#5ff04a', stroke: '#0a1440' },
  ], 2.3);
  sign.position.set(0, 7.8, -R - 0.85);
  group.add(sign);
  const coinMat = lambert('#ffc928', { emissive: '#7a5a00', emissiveIntensity: 0.3 });
  for (let i = 0; i < 6; i++) {
    const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.25, 16), coinMat);
    coin.rotation.x = Math.PI / 2;
    coin.position.set(-9 + i * 3.6, 5.6, -R - 1);
    group.add(coin);
  }

  // five see-through eggs with a green plus
  const geo = eggGeometry(3);
  const eggMat = lambert('#f2fbff', { transparent: true, opacity: 0.8, emissive: '#dff6ff', emissiveIntensity: 0.25 });
  for (let i = 0; i < 5; i++) {
    const x = -10 + i * 5;
    const egg = new THREE.Mesh(geo, eggMat);
    egg.position.set(x, 0.8, 0);
    egg.castShadow = true;
    group.add(egg);
    const plus = plusMark(1.5);
    plus.position.set(x, 2.2, 1.05);
    group.add(plus);
  }
  outer.add(shineRing(9.5, '#3fd84a', '#ffe14a'));
  const label = makeBillboard([{ text: '0 / 5 FRIENDS = +0% CASH', size: 54, fill: '#ffffff', stroke: '#1a1030' }], 0.9);
  label.position.y = 5.6;
  outer.add(label);
  return outer;
}
