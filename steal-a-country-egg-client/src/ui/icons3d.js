// The HUD's and the shops' icons, made in 3D: each is a little three.js model (glossy, with a dark
// cartoon outline) rendered once into a picture and kept. icon3d(name) gives the picture's URL.
//
// Names: egg, globe, cart, book, mystery, dumbbell, cash, crown, pin, clover, gift, chest, bag,
// vault, kingegg, coin, star; bat:<skin>, trap; strength:1..7 and money:1..7 (the packs, bigger and
// bigger); trail:<c1>,<c2> (a trail's flag and runner in its colours).

import * as THREE from 'three';
import { renderIcon, scheduleIcon } from './iconRenderer.js';
import { buildBat, buildTrap } from '../game/entities/Weapons.js';
import { buildBlockEgg } from '../game/entities/PlazaShops.js';
import { makeEggMesh } from '../game/entities/EggSpawner.js';
import { ZONE_EGGS } from '../shared/gameData.js';

const SIZE = 256;
const cache = new Map();
let scene = null, camera = null; // drawn with the shared icon renderer (iconRenderer.js)

function setup() {
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#ffffff', '#6a6a88', 2.1));
  const key = new THREE.DirectionalLight('#ffffff', 2.2);
  key.position.set(-3, 6, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight('#bfe4ff', 0.9);
  rim.position.set(4, 2, -3);
  scene.add(rim);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
}

const mats = new Map();
const M = (c, rough = 0.32, metal = 0.05, extra = {}) => {
  const k = `${c}|${rough}|${metal}|${JSON.stringify(extra)}`;
  if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, ...extra }));
  return mats.get(k);
};
const OUTLINE = new THREE.MeshBasicMaterial({ color: '#16131f', side: THREE.BackSide });

function mesh(geo, color, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, typeof color === 'string' ? M(color, opts.rough, opts.metal) : color);
  m.position.set(x, y, z);
  if (opts.rx) m.rotation.x = opts.rx;
  if (opts.ry) m.rotation.y = opts.ry;
  if (opts.rz) m.rotation.z = opts.rz;
  return m;
}
const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const rbox = (w, h, d, c, x, y, z, o = {}) => mesh(roundedBox(w, h, d, o.r ?? Math.min(w, h, d) * 0.18), c, x, y, z, o);

function roundedBox(w, h, d, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d - r, bevelEnabled: true, bevelThickness: r / 2, bevelSize: r / 2, bevelSegments: 3, curveSegments: 6 });
  g.translate(0, 0, -(d - r) / 2);
  return g;
}

// every mesh gets a dark outline: a slightly bigger copy of it, drawn inside out
function outline(root, k = 0.06) {
  const list = [];
  root.traverse((o) => { if (o.isMesh && !o.userData.noOutline) list.push(o); });
  for (const o of list) {
    o.geometry.computeBoundingBox();
    const s = new THREE.Vector3();
    o.geometry.boundingBox.getSize(s);
    const c = o.geometry.boundingBox.getCenter(new THREE.Vector3());
    const hull = new THREE.Mesh(o.geometry, OUTLINE);
    hull.userData.noOutline = true;
    const g = (n) => 1 + k * 2 / Math.max(n, 0.25) * Math.max(s.x, s.y, s.z) * 0.12;
    hull.scale.set(g(s.x), g(s.y), g(s.z));
    hull.position.copy(c).multiply(new THREE.Vector3(1 - hull.scale.x, 1 - hull.scale.y, 1 - hull.scale.z));
    o.add(hull);
  }
  return root;
}

// ---------------------------------------------------------------- the models

function bill(c = '#4fc85a', band = '#ffc928') {
  const g = new THREE.Group();
  g.add(rbox(2.6, 0.32, 1.4, c, 0, 0, 0, { r: 0.08 }));
  g.add(box(2.62, 0.08, 1.2, '#7fe88a', 0, 0.15, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.06, 18), '#2f9a3a', 0, 0.2, 0));
  g.add(rbox(0.5, 0.38, 1.44, band, 0, 0, 0, { r: 0.06 }));
  return g;
}
function stack(n = 4) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) { const b = bill(); b.position.y = i * 0.34; b.rotation.y = (i % 2 ? 0.06 : -0.05); g.add(b); }
  return g;
}
function dumbbell(plate = '#e8282e') {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.18, 3.2, 14), '#4a4a58', 0, 0, 0, { rz: Math.PI / 2, metal: 0.5 }));
  for (const s of [-1, 1]) {
    g.add(mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.42, 24), plate, s * 1.05, 0, 0, { rz: Math.PI / 2 }));
    g.add(mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.32, 22), plate, s * 1.42, 0, 0, { rz: Math.PI / 2 }));
    g.add(mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.2, 12), '#d8d8e0', s * 1.7, 0, 0, { rz: Math.PI / 2, metal: 0.6 }));
  }
  return g;
}
// the fitness icon: a flexed arm with a big bicep, a sweatband, and a dumbbell in its fist
function fitness() {
  const g = new THREE.Group();
  const skin = '#ffc23a', shade = '#f0a020';
  g.add(mesh(new THREE.CapsuleGeometry(0.55, 1.7, 6, 16), skin, -0.55, 0, 0, { rz: Math.PI / 2 }));     // upper arm
  const bicep = mesh(new THREE.SphereGeometry(0.78, 22, 16), skin, -0.45, 0.42, 0); bicep.scale.set(1.45, 1.12, 1); g.add(bicep);
  const peak = mesh(new THREE.SphereGeometry(0.34, 14, 10), '#ffe07a', -0.62, 0.98, 0.42); peak.scale.set(1.3, 0.6, 0.6); g.add(peak); // shine on the bicep
  g.add(mesh(new THREE.SphereGeometry(0.58, 18, 14), shade, 0.55, 0, 0));                               // elbow
  g.add(mesh(new THREE.CapsuleGeometry(0.5, 1.5, 6, 16), skin, 0.72, 1.05, 0, { rz: 0.22 }));          // forearm
  g.add(mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.34, 20), '#e8282e', 0.55, 1.78, 0, { rz: 0.22 })); // sweatband
  g.add(box(0.54, 0.06, 0.02, '#ffffff', 0.55, 1.78, 0.56, { rz: 0.22 }));
  g.add(rbox(1.15, 0.95, 1.05, skin, 0.42, 2.3, 0, { r: 0.3 }));                                          // fist
  for (let i = 0; i < 3; i++) g.add(box(0.04, 0.5, 0.02, shade, 0.12 + i * 0.28, 2.32, 0.54));          // finger lines
  g.add(mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 20), '#2f6ae8', -1.55, 0, 0, { rz: Math.PI / 2 })); // vest sleeve
  const d = dumbbell(); d.scale.setScalar(0.72); d.position.set(0.42, 2.35, 0.55); d.rotation.set(0.25, 0.3, 0.12); g.add(d);
  return g;
}
function coin() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.22, 28), '#ffc928', 0, 0, 0, { rx: Math.PI / 2, metal: 0.35, rough: 0.25 }));
  g.add(box(0.2, 0.7, 0.05, '#fff4b0', 0, 0, 0.13));
  return g;
}
function chestBox(fill) {
  const g = new THREE.Group();
  g.add(rbox(3.4, 1.8, 2.2, '#2a5ad8', 0, 0, 0, { r: 0.15 }));
  for (const x of [-1.3, 1.3]) g.add(box(0.32, 1.86, 2.26, '#ffc928', x, 0, 0, { metal: 0.4 }));
  g.add(box(3.46, 0.3, 2.26, '#ffc928', 0, 0.8, 0, { metal: 0.4 }));
  g.add(rbox(0.6, 0.7, 0.2, '#ffc928', 0, 0.2, 1.15, { metal: 0.4 }));
  const lid = rbox(3.4, 0.9, 2.2, '#3a6ae8', 0, 1.6, -0.6, { r: 0.2, rx: -0.9 });
  g.add(lid);
  const heap = fill();
  heap.position.set(0, 1, 0.1);
  g.add(heap);
  return g;
}
function moneyHeap(n = 10, r = 1.3) {
  const g = new THREE.Group();
  for (let i = 0; i < n; i++) {
    const b = stack(1 + (i % 3));
    const a = i * 2.4, rr = (i / n) * r;
    b.position.set(Math.cos(a) * rr, (1 - i / n) * 0.6, Math.sin(a) * rr);
    b.rotation.set((i % 3 - 1) * 0.3, a, (i % 2 - 0.5) * 0.4);
    b.scale.setScalar(0.62);
    g.add(b);
  }
  return g;
}
function dumbbellHeap(n = 5, r = 1.1) {
  const g = new THREE.Group();
  const cols = ['#e8282e', '#2f6ae8', '#ffc928', '#3fc84a'];
  for (let i = 0; i < n; i++) {
    const d = dumbbell(cols[i % cols.length]);
    const a = i * 2.2, rr = (i / n) * r;
    d.position.set(Math.cos(a) * rr, (1 - i / n) * 0.7, Math.sin(a) * rr);
    d.rotation.set(0, a, (i % 2 - 0.5) * 0.5);
    d.scale.setScalar(0.5);
    g.add(d);
  }
  return g;
}
function duffel(fill) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CapsuleGeometry(1.1, 1.8, 6, 16), '#2a2a34', 0, 0, 0, { rz: Math.PI / 2, rough: 0.5 }));
  for (const x of [-0.8, 0.8]) g.add(mesh(new THREE.TorusGeometry(0.6, 0.12, 8, 18, Math.PI), '#1a1a22', x, 0.9, 0));
  const f = fill(); f.position.y = 0.8; f.scale.setScalar(0.9); g.add(f);
  return g;
}
function vault() {
  const g = new THREE.Group();
  g.add(rbox(3, 3, 2.4, '#4a5060', 0, 0, 0, { r: 0.2, metal: 0.5 }));
  g.add(rbox(2.4, 2.4, 0.3, '#5a6272', -0.2, 0, 1.25, { r: 0.1, metal: 0.5 }));
  g.add(mesh(new THREE.TorusGeometry(0.55, 0.12, 8, 20), '#ffc928', -0.2, 0, 1.45, { metal: 0.5 }));
  for (let i = 0; i < 4; i++) g.add(box(1.1, 0.12, 0.12, '#ffc928', -0.2, 0, 1.45, { rz: (i * Math.PI) / 4, metal: 0.5 }));
  const h = moneyHeap(8, 1); h.position.set(0.9, 1.3, 0.6); h.scale.setScalar(0.9); g.add(h);
  return g;
}
function crown() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.4, 1.25, 0.9, 24, 1, true), M('#ffc928', 0.25, 0.45, { side: THREE.DoubleSide }), 0, 0, 0));
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    g.add(mesh(new THREE.ConeGeometry(0.42, 1.2, 4), '#ffc928', Math.cos(a) * 1.3, 1, Math.sin(a) * 1.3, { metal: 0.45, rough: 0.25 }));
    g.add(mesh(new THREE.SphereGeometry(0.17, 10, 8), '#fff0a0', Math.cos(a) * 1.3, 1.65, Math.sin(a) * 1.3));
  }
  g.add(mesh(new THREE.OctahedronGeometry(0.5), '#ff3a8a', 0, 0.1, 1.35, { metal: 0.2, rough: 0.15 }));
  g.add(mesh(new THREE.TorusGeometry(1.33, 0.12, 8, 32), '#e8a01a', 0, -0.4, 0, { rx: Math.PI / 2, metal: 0.4 }));
  g.rotation.x = 0.25;
  return g;
}
function pin() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(1.0, 1.0, 0.5, 24), '#e8283a', 0, 1.3, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.55, 0.8, 1.2, 20), '#ff4a5a', 0, 0.5, 0));
  g.add(mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.35, 26), '#e8283a', 0, -0.15, 0));
  g.add(mesh(new THREE.ConeGeometry(0.1, 1.6, 10), '#c8c8d0', 0, -1.1, 0, { rx: Math.PI, metal: 0.7 }));
  g.rotation.z = -0.55;
  return g;
}
function clover() {
  const g = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    for (const s of [-1, 1]) g.add(mesh(new THREE.SphereGeometry(0.75, 18, 14), '#4ad84a', Math.cos(a) * 0.95 + Math.cos(a + s * 1.2) * 0.3, Math.sin(a) * 0.95 + Math.sin(a + s * 1.2) * 0.3, 0, { rough: 0.4 }));
  }
  g.add(mesh(new THREE.SphereGeometry(0.4, 14, 10), '#3ac83a', 0, 0, 0.2));
  g.add(mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.6, 8), '#2fa83a', 0.5, -1.7, 0, { rz: 0.35 }));
  g.children.forEach((m) => m.scale.z = 0.4);
  return g;
}
function gift() {
  const g = new THREE.Group();
  g.add(rbox(2.4, 2, 2.4, '#3a8ae8', 0, 0, 0, { r: 0.15 }));
  g.add(rbox(2.7, 0.55, 2.7, '#4a9aff', 0, 1.15, 0, { r: 0.12 }));
  g.add(box(0.5, 2.62, 2.74, '#ff9a1a', 0, 0.15, 0));
  g.add(box(2.74, 2.62, 0.5, '#ff9a1a', 0, 0.15, 0));
  for (const s of [-1, 1]) g.add(mesh(new THREE.TorusGeometry(0.55, 0.2, 10, 20), '#ffb82a', s * 0.55, 1.85, 0, { ry: Math.PI / 2, rz: s * 0.5 }));
  return g;
}
function egg(c = '#f4f4fa') {
  const pts = [];
  for (let i = 0; i <= 20; i++) { const t = i / 20, a = -Math.PI / 2 + t * Math.PI; pts.push(new THREE.Vector2(Math.cos(a) * (1 - 0.18 * (t)) * 1.25, Math.sin(a) * 1.7)); }
  const g = new THREE.Group();
  g.add(mesh(new THREE.LatheGeometry(pts, 28), c, 0, 0, 0, { rough: 0.3 }));
  return g;
}
function globe() {
  const cv = document.createElement('canvas');
  cv.width = 256; cv.height = 128;
  const x = cv.getContext('2d');
  x.fillStyle = '#2a8ae8'; x.fillRect(0, 0, 256, 128);
  x.fillStyle = '#4ad84a';
  for (const [cx, cy, rx, ry] of [[40, 40, 28, 22], [60, 80, 16, 24], [120, 36, 26, 18], [136, 74, 20, 28], [190, 44, 38, 20], [210, 90, 16, 12], [100, 110, 40, 8]]) { x.beginPath(); x.ellipse(cx, cy, rx, ry, 0.4, 0, Math.PI * 2); x.fill(); }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(1.6, 32, 24), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.3 }), 0, 0, 0, { ry: 2.2 }));
  return g;
}
function cart() {
  const g = new THREE.Group();
  g.add(rbox(2.6, 1.5, 1.7, '#ff4a8a', 0, 0.3, 0, { r: 0.15 }));
  for (let i = 0; i < 3; i++) g.add(box(0.12, 1.2, 1.74, '#ffffff', -0.8 + i * 0.8, 0.35, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8), '#d8d8e0', -1.6, 0.9, 0, { rz: 0.5, metal: 0.6 }));
  for (const [x, z] of [[-0.9, 0.7], [0.9, 0.7], [-0.9, -0.7], [0.9, -0.7]]) g.add(mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.2, 14), '#2a2a34', x, -0.75, z, { rx: Math.PI / 2 }));
  return g;
}
function book() {
  const g = new THREE.Group();
  g.add(rbox(2.2, 2.8, 0.7, '#2a7ae8', 0, 0, 0, { r: 0.12 }));
  g.add(box(2.0, 2.6, 0.55, '#ffffff', 0.12, 0, 0));
  g.add(rbox(2.2, 2.8, 0.18, '#3a8aff', 0, 0, 0.36, { r: 0.08 }));
  g.add(box(0.3, 1.2, 0.05, '#e8283a', 0.6, -1.5, 0.42));
  g.add(mesh(new THREE.OctahedronGeometry(0.4), '#ffc928', 0, 0.2, 0.5));
  g.rotation.y = -0.35;
  return g;
}
function mystery() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.SphereGeometry(1.5, 28, 20), '#1a1a22', 0, 0, 0, { rough: 0.25 }));
  g.add(box(0.6, 0.5, 0.6, '#1a1a22', 0, 1.6, 0));
  const q = new THREE.Group();
  q.add(mesh(new THREE.TorusGeometry(0.42, 0.14, 8, 18, Math.PI * 1.3), '#ffffff', 0, 0.35, 1.45, { rz: -0.6 }));
  q.add(box(0.26, 0.4, 0.2, '#ffffff', 0.05, -0.2, 1.48));
  q.add(box(0.26, 0.24, 0.2, '#ffffff', 0.05, -0.65, 1.42));
  g.add(q);
  return g;
}
function trail(c1, c2) {
  const g = new THREE.Group();
  const geo = new THREE.PlaneGeometry(3, 2.2, 16, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 1.6) * 0.35);
  geo.computeVertexNormals();
  const cv = document.createElement('canvas');
  cv.width = 64; cv.height = 8;
  const x = cv.getContext('2d');
  const gr = x.createLinearGradient(0, 0, 64, 0);
  gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, c1);
  x.fillStyle = gr; x.fillRect(0, 0, 64, 8);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  g.add(mesh(geo, new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.4 }), -0.9, 0.5, -0.4));
  // the runner, mid-stride
  const r = new THREE.Group();
  r.add(rbox(0.9, 1.1, 0.6, c2, 0, 0, 0, { r: 0.12 }));
  r.add(rbox(0.7, 0.7, 0.7, c2, 0, 0.95, 0, { r: 0.18 }));
  r.add(rbox(0.36, 1.2, 0.4, c2, -0.35, -1.0, 0, { r: 0.1, rz: 0.55 }));
  r.add(rbox(0.36, 1.2, 0.4, c2, 0.35, -1.0, 0, { r: 0.1, rz: -0.6 }));
  r.add(rbox(0.32, 1.0, 0.36, c2, -0.6, 0.1, 0, { r: 0.1, rz: -0.9 }));
  r.add(rbox(0.32, 1.0, 0.36, c2, 0.6, 0.1, 0, { r: 0.1, rz: 0.9 }));
  r.position.set(0.7, -0.2, 0.4);
  r.rotation.z = -0.5;
  g.add(r);
  return g;
}

const STRENGTH_ART = {
  1: () => { const d = dumbbell(); d.rotation.z = 0.35; return d; },
  2: () => { const g = new THREE.Group(); const a = dumbbell(); a.position.set(-0.4, -0.4, 0); a.rotation.z = 0.3; const b = dumbbell('#2f6ae8'); b.position.set(0.4, 0.6, -0.4); b.rotation.z = -0.3; g.add(a, b); return g; },
  3: () => dumbbellHeap(3, 0.8),
  4: () => dumbbellHeap(6, 1.2),
  5: () => duffel(() => dumbbellHeap(4, 0.9)),
  6: () => chestBox(() => dumbbellHeap(5, 1)),
  7: () => { const g = chestBox(() => dumbbellHeap(8, 1.2)); const c = coin(); c.position.set(-1.8, 1.8, 1); g.add(c); return g; },
};
const MONEY_ART = {
  1: () => stack(3),
  2: () => { const g = new THREE.Group(); const a = stack(3); a.position.x = -0.9; const b = stack(4); b.position.set(0.9, 0, -0.3); const c = stack(2); c.position.set(0, 0.9, 0.5); c.rotation.y = 0.5; g.add(a, b, c); return g; },
  3: () => moneyHeap(10, 1.3),
  4: () => moneyHeap(18, 1.8),
  5: () => duffel(() => moneyHeap(8, 1)),
  6: () => vault(),
  7: () => { const g = vault(); const c = coin(); c.position.set(-1.6, 1.6, 1.2); g.add(c); return g; },
};

function build(name) {
  const [kind, arg] = name.split(':');
  switch (kind) {
    case 'egg': return egg();
    case 'globe': return globe();
    case 'cart': return cart();
    case 'book': return book();
    case 'mystery': return mystery();
    case 'fitness': return fitness();
    case 'dumbbell': { const d = dumbbell(); d.rotation.z = 0.35; return d; }
    case 'cash': return stack(3);
    case 'crown': return crown();
    case 'pin': return pin();
    case 'clover': return clover();
    case 'gift': return gift();
    case 'coin': return coin();
    case 'strength': return (STRENGTH_ART[arg] || STRENGTH_ART[1])();
    case 'money': return (MONEY_ART[arg] || MONEY_ART[1])();
    case 'eggkind': { const [z, id] = (arg || '').split('.'); const k = (ZONE_EGGS[z] || []).find((e) => e.id === id); return k ? makeEggMesh(k) : egg(); }
    case 'kingegg': { const e = buildBlockEgg(3.6, 0.24); return e; }
    case 'bat': { const b = buildBat(arg || 'wood'); b.rotation.set(-0.5, 0.9, 0.9); return b; }
    case 'goldbat': { const b = buildBat('gold'); b.rotation.set(-0.5, 0.9, 0.9); return b; }
    case 'trap': { const t = buildTrap(); t.rotation.x = 0.5; return t; }
    case 'trail': { const [c1, c2] = (arg || '#ffffff,#c8ccd8').split(','); return trail(c1, c2); }
    default: return egg();
  }
}

// The picture for an icon: straight from the cache, or '' for a moment while it is drawn (queued, so
// opening a panel never freezes the game - see scheduleIcon).
export function icon3d(name) {
  if (cache.has(name)) return cache.get(name);
  if (typeof document === 'undefined') return '';
  scheduleIcon('3d:' + name, () => drawIcon3d(name));
  return '';
}

// draws an icon ahead of time, in a spare moment
export function preloadIcon3d(name) {
  if (!cache.has(name) && typeof document !== 'undefined') scheduleIcon('3d:' + name, () => drawIcon3d(name), false);
}

function drawIcon3d(name) {
  if (cache.has(name)) return;
  if (!scene) setup();
  const obj = build(name);
  const voxel = name.startsWith('bat') || name.startsWith('goldbat') || name === 'trap' || name === 'kingegg' || name.startsWith('eggkind');
  if (!voxel) outline(obj);
  obj.rotation.y += name === 'globe' || name === 'kingegg' || name.startsWith('eggkind') ? 0 : 0.25;
  scene.add(obj);
  obj.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(obj);
  const c = bounds.getCenter(new THREE.Vector3()), s = bounds.getSize(new THREE.Vector3());
  const r = Math.max(s.x, s.y, s.z) * 0.56;
  camera.position.set(c.x + r * 0.25, c.y + r * 0.8, c.z + r * 3.4);
  camera.lookAt(c);
  const url = renderIcon(scene, camera, SIZE);
  scene.remove(obj);
  if (url) cache.set(name, url); // nothing came out (the browser dropped the context): drawn again when asked
}

// <Icon3D name="egg" /> for the UI
export const iconImg = (name, cls = '') => ({ src: icon3d(name), className: `i3d ${cls}`, alt: '', draggable: false });
