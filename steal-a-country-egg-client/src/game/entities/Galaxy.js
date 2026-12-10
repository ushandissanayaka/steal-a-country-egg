// Stage 11, the Galaxy Zone, as in the reference video: a checker floor of magenta and indigo,
// walls of starry night sky in purple and blue swirled with spiral galaxies and set with golden
// constellations, a canal of starlight blue across the start of the zone with a silver bridge railed
// in cyan, and past it observatories (white domes on blue towers with a telescope poking out and a
// glowing door), a portal arch of blue stone with a swirling galaxy inside, cosmic trees with
// pink and cyan leaves on dark twisted trunks, clusters of cyan crystal, star projectors, a giant
// ringed planet resting on the floor and little meteors. A giant green alien riding a flying saucer
// guards the eggs.

import * as THREE from 'three';
import { WORLD } from '../../shared/gameData.js';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { glowSprite } from '../util/realistic.js';
import { canalAndBridge, sheenFor, spotter, Guardian, part, joint, V , fitHeight } from '../util/stageKit.js';
import { crystalCluster } from './Volcano.js';

const NIGHT = ['#3a2ab0', '#5a2ac8', '#2a3ad0', '#7a2ad8'];
const LEAVES = ['#ff5ad8', '#ff8ae8', '#5ae0ff', '#8af0ff', '#c86aff'];
const CYAN = ['#5ae0ff', '#3ac0ff', '#8af0ff', '#2a9ae8'];

export const GALAXY_PLACES = {
  observatories: [[95, -6620], [-100, -6900]],
  portal: { x: -95, z: -6610 },
  planet: { x: 85, z: -7050 },
};

// ------------------------------------------------------------------ props

function observatory(vox, sprites, physics, x, z) {
  const R = 9;
  for (let i = 0; i < 12; i++) { // the tower: a ring of blue blocks, each course a little different
    const a = (i / 12) * Math.PI * 2;
    vox.box(x + Math.cos(a) * R * 0.85, 0, z + Math.sin(a) * R * 0.85, 4.8, 14, 2.2, i % 2 ? '#2a3a8a' : '#33459e', { ry: -a + Math.PI / 2 });
  }
  vox.box(x, 0, z, R * 1.6, 14, R * 1.6, '#24306e');
  vox.box(x, 14, z, R * 2.2, 1, R * 2.2, '#e8e8f4');
  for (let k = 0; k < 6; k++) { // the dome
    const w = R * 2 * Math.cos((k / 6) * Math.PI / 2);
    vox.box(x, 15 + k * 1.6, z, w, 1.6, w, k % 2 ? '#f4f4ff' : '#e0e0f0');
  }
  vox.box(x, 18, z + R * 0.6, 3, 10, 2.4, '#1a1a3a', { rx: -0.2 });              // the slot in the dome
  vox.box(x, 21, z + 4, 2.6, 2.6, 12, '#d8d8e8', { rx: -0.6 });                  // the telescope
  vox.box(x, 27, z + 9.6, 3.2, 3.2, 1.2, '#ffd23a', { rx: -0.6 });
  vox.box(x, 0, z + R * 0.85 + 0.6, 4, 7, 0.6, '#ff5ad8');                       // a glowing door
  vox.box(x, 7, z + R * 0.85 + 0.7, 5, 1, 0.8, '#ffd23a');
  for (const sd of [-1, 1]) vox.box(x + sd * 4, 1, z + R * 0.85 + 1, 1.4, 6, 1.4, '#5ae0ff');  // crystal lamps
  const g = glowSprite('#ff5ad8', 10, 0.5); g.position.set(x, 3.6, z + R + 1); sprites.push(g);
  physics.addCircle(x, z, R + 0.5);
}

function portalArch(scene, vox, sprites, physics, { x, z }) {
  const W = 20, H = 24;
  for (const sd of [-1, 1]) for (let k = 0; k < 8; k++) vox.box(x + sd * (W / 2 - 2), k * 2.6, z, 4, 2.6, 5, k % 2 ? '#3a5ab8' : '#4a6ad0');
  for (let k = 0; k <= 10; k++) { // the arch
    const a = (k / 10) * Math.PI, r = W / 2 - 2;
    vox.box(x + Math.cos(a) * r, 20.8 + Math.sin(a) * 5, z, 4, 3, 5, k % 2 ? '#3a5ab8' : '#5a7ae0');
  }
  vox.box(x, 0, z, W + 4, 1.2, 8, '#2a3a8a');
  for (const sd of [-1, 1]) crystalCluster(vox, x + sd * (W / 2 + 3), z + 2, 0.7, Math.random, CYAN);
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, '#ffffff'); grad.addColorStop(0.25, '#8af0ff'); grad.addColorStop(0.6, '#5a3ad8'); grad.addColorStop(1, '#1a1060');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,180,255,0.6)'; g.lineWidth = 7;
  for (let arm = 0; arm < 2; arm++) { g.beginPath(); for (let k = 0; k < 90; k++) { const a = arm * Math.PI + k * 0.09, r = k * 1.4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); } g.stroke(); }
  for (let i = 0; i < 40; i++) { g.fillStyle = '#ffffff'; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(W - 8, H - 4), new THREE.MeshBasicMaterial({ map: tex }));
  disc.position.set(x, (H - 4) / 2, z);
  scene.add(disc);
  const gl = glowSprite('#8a6aff', 26, 0.4); gl.position.set(x, 11, z + 3); sprites.push(gl);
  physics.addBox(x - W / 2 - 1, x + W / 2 + 1, z - 2.5, z + 2.5);
  return disc;
}

function cosmicTree(vox, x, z, s, rand) {
  let px = x, pz = z, y = 0;
  for (let k = 0; k < 5; k++) { // a dark twisted trunk with glowing seams
    vox.box(px, y, pz, (2.4 - k * 0.2) * s, 2.8 * s, (2.4 - k * 0.2) * s, '#2a1a4a', { ry: k * 0.5 });
    vox.box(px + 1.1 * s, y, pz, 0.3 * s, 2.8 * s, 0.6 * s, '#5ae0ff', { ry: k * 0.5 });
    px += Math.sin(k) * 0.4 * s; y += 2.6 * s;
  }
  for (let i = 0; i < 7; i++) { // the leaves: big bright blocks, pink and cyan mixed
    const a = rand() * Math.PI * 2, r = rand() * 3.4 * s, w = (4 + rand() * 3) * s;
    vox.box(px + Math.cos(a) * r, y - 1 * s + rand() * 3 * s, pz + Math.sin(a) * r, w, w * 0.7, w, LEAVES[Math.floor(rand() * LEAVES.length)]);
  }
  vox.box(px, y + 4 * s, pz, 1.6 * s, 1.6 * s, 1.6 * s, '#ffd23a'); // a little star on top
}

function projector(vox, x, z, rand) {
  vox.box(x, 0, z, 2, 5, 2, '#6a6a8a');
  vox.box(x, 5, z, 6, 3.6, 3.6, '#a8a8c8', { ry: rand() * 3 });
  vox.box(x, 5.6, z, 2.4, 2.4, 3.8, '#ff5ad8', { ry: rand() * 3 });
}

function ringedPlanet(vox, sprites, physics, { x, z }) {
  const R = 16;
  for (let k = -6; k <= 6; k++) { // the ball, layer by layer, in bands of pink, white and purple
    const y = R + k * (R / 6), w = 2 * R * Math.sqrt(1 - (k / 6.4) ** 2);
    vox.box(x, y - R / 12, z, w, R / 6 + 0.05, w, ['#f4e8ff', '#ff8ae8', '#c86aff', '#ffffff', '#8a8aff'][(k + 6) % 5]);
  }
  for (let i = 0; i < 28; i++) { // the ring, tipped a little
    const a = (i / 28) * Math.PI * 2;
    vox.box(x + Math.cos(a) * R * 1.55, R + Math.sin(a) * 3, z + Math.sin(a) * R * 1.55, 6, 1, 3.4, i % 2 ? '#ff5ad8' : '#8af0ff', { ry: -a });
  }
  const g = glowSprite('#ff8ae8', 60, 0.25); g.position.set(x, R, z); sprites.push(g);
  physics.addCircle(x, z, R);
}

function meteor(vox, x, z, s) {
  vox.box(x, 0, z, 3 * s, 2.6 * s, 3 * s, '#5a4a7a', { ry: 0.5 });
  vox.box(x + 0.6 * s, 2 * s, z, 2 * s, 1.4 * s, 2 * s, '#7a6a9a');
  vox.box(x - 1 * s, 1 * s, z + 1.2 * s, 0.8 * s, 0.8 * s, 0.8 * s, '#5ae0ff');
}

// Galaxies and constellations on the walls.
function wallSky(vox, side, z, rand) {
  const X = 149.3, y = 12 + rand() * 22;
  if (rand() < 0.5) { // a spiral galaxy
    for (let k = 0; k < 26; k++) {
      const a = k * 0.45, r = k * 0.35;
      for (const arm of [0, Math.PI]) vox.box(side * X, y + Math.sin(a + arm) * r, z + Math.cos(a + arm) * r, 0.6, 1.2, 1.2, k < 8 ? '#ffffff' : k % 2 ? '#ff8ae8' : '#8af0ff');
    }
  } else { // a constellation: gold stars joined by lines
    const pts = Array.from({ length: 5 }, () => [y + (rand() - 0.5) * 12, z + (rand() - 0.5) * 16]);
    pts.forEach(([py, pz], i) => {
      vox.box(side * X, py, pz, 0.6, 1.6, 1.6, '#ffd23a');
      const n = pts[i + 1]; if (!n) return;
      const len = Math.hypot(n[0] - py, n[1] - pz);
      vox.box(side * X, (py + n[0]) / 2, (pz + n[1]) / 2, 0.5, 0.3, len, '#ffe680', { rx: -Math.atan2(n[0] - py, n[1] - pz) });
    });
  }
  for (let i = 0; i < 6; i++) vox.box(side * X, 6 + rand() * 38, z + (rand() - 0.5) * 30, 0.5, 0.6, 0.6, '#ffffff'); // stars
}

// ------------------------------------------------------------------ the alien

// A giant green alien of blocks riding a flying saucer: a silver saucer with a ring of coloured
// lights and a glass dome, the alien standing in it, its chest plated with a purple panel and a cross,
// a big head with huge black eyes and two antennae with glowing tips, and long arms. The saucer
// hovers and bobs as it drifts after the player; when it attacks it rises and slams down, lights
// flashing.
export class SaucerAlien extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 19, reach: 64, room: 44, attackTime: 1.5, start: { x: -10, z: -6800 } });
    const G = '#8aff5a', G2 = '#6ae83a', SILVER = '#d8d8e8';
    const glossy = { roughness: 0.2, emissive: '#2a8a10', emissiveIntensity: 0.25 };
    const b = this.body;
    // the saucer
    this.saucer = joint(b, V(0, 7, 0));
    part(this.saucer, 30, 2.4, 30, SILVER, V(0, 0, 0), null, 0.25, { metalness: 0.5 });
    part(this.saucer, 22, 2.4, 22, '#b8b8cc', V(0, -2, 0), null, 0.25, { metalness: 0.5 });
    part(this.saucer, 24, 1, 24, '#ff5ad8', V(0, 1.6, 0));
    this.lights = [];
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      this.lights.push(part(this.saucer, 1.6, 1.2, 1.6, ['#5ae0ff', '#ffd23a', '#ff5ad8'][i % 3], V(Math.cos(a) * 14.6, 0, Math.sin(a) * 14.6), null, 0.3, { emissive: '#ffffff', emissiveIntensity: 0.5 }));
    }
    // the alien
    this.alien = joint(this.saucer, V(0, 2, 0));
    const a = this.alien;
    part(a, 7, 7, 5, G, V(0, 6, 0), null, 0.2, glossy);
    part(a, 6, 5, 0.6, '#6a3ab8', V(0, 7, 2.6));
    part(a, 3, 0.8, 0.2, '#5ae0ff', V(0, 7.4, 2.95)); part(a, 0.8, 3, 0.2, '#5ae0ff', V(0, 7.4, 2.95));
    for (const sd of [-1, 1]) for (let k = 0; k < 3; k++) part(a, 2, 1.6, 1.6, G2, V(sd * 3.4, 3 + k * 1.8, -1 - k * 0.6), null, 0.2, glossy); // spines
    this.head = joint(a, V(0, 10, 0));
    part(this.head, 9, 7, 7.6, G, V(0, 3.4, 0.4), null, 0.2, glossy);
    for (const sd of [-1, 1]) {
      part(this.head, 3, 2.4, 0.4, '#0a0a14', V(sd * 2.2, 4, 4.3), V(0, 0, sd * -0.3), 0.05);   // huge eyes
      part(this.head, 0.8, 0.8, 0.3, '#ffffff', V(sd * 2.6, 4.5, 4.5));
      const ant = joint(this.head, V(sd * 2, 6.8, 0));
      ant.rotation.z = -sd * 0.3;
      part(ant, 0.6, 4, 0.6, G2, V(0, 2, 0), null, 0.2, glossy);
      part(ant, 1.4, 1.4, 1.4, '#ff5ad8', V(0, 4.4, 0), null, 0.2, { emissive: '#ff5ad8', emissiveIntensity: 0.8 });
    }
    part(this.head, 3, 0.5, 0.3, '#1a5a0a', V(0, 1.4, 4.25));
    this.arms = [];
    for (const sd of [-1, 1]) {
      const sh = joint(a, V(sd * 4.4, 8.4, 0));
      part(sh, 2.4, 7, 2.4, G, V(0, -3, 0), null, 0.2, glossy);
      part(sh, 2.8, 2.4, 2.8, G2, V(0, -7.2, 0.4), null, 0.2, glossy);
      this.arms.push({ sh, sd });
    }
    // the glass dome round it
    const dome = new THREE.Mesh(new THREE.SphereGeometry(10, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#c8f0ff', transparent: true, opacity: 0.18, roughness: 0.05, depthWrite: false }));
    dome.position.y = 1.2;
    dome.scale.y = 1.6;
    this.saucer.add(dome);
    // a beam of light under it
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(8, 12, 7, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#8af0ff', transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 3.5;
    b.add(beam);
    // taller than the walls (like the god before it)
    fitHeight(this.root, WORLD.trackWallHeight * 1.4 + 35); // taller than even the highest stretch of wall (about 90)
  }

  animate(dt, time, player) {
    const st = this.strike;
    this.body.position.y = Math.sin(time * 1.6) * 1.2 + st * 6 - (st > 0.85 ? (st - 0.85) * 20 : 0);
    this.saucer.rotation.y += dt * (0.6 + st * 4);
    this.alien.rotation.y = -this.saucer.rotation.y; // the alien keeps facing forward while the saucer spins
    this.body.rotation.z = Math.sin(time * 1.1) * 0.05 + Math.sin(this.phase * Math.PI * 2) * 0.03 * Math.min(1, this.speed / 5);
    this.body.rotation.x = Math.min(0.15, this.speed * 0.008);
    this.lights.forEach((l, i) => { l.material.emissiveIntensity = 0.3 + 0.5 * Math.max(0, Math.sin(time * (4 + st * 10) - i)); });
    for (const arm of this.arms) arm.sh.rotation.x = Math.sin(time * 2 + arm.sd) * 0.2 - st * 1.8;
    let yaw = Math.sin(time * 0.6) * 0.25;
    if (player && this.mode === 'chase') {
      const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
      yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a))));
    }
    this.head.rotation.y += (yaw - this.head.rotation.y) * Math.min(1, dt * 4);
  }
}

// ------------------------------------------------------------------ all of it

export function buildGalaxy(scene, physics, zone) {
  const rand = rng(11111);
  const vox = new Voxels();
  const crystals = new Voxels();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { observatories, portal: PT, planet: PL } = GALAXY_PLACES;

  for (const [x, z] of observatories) observatory(vox, sprites, physics, x, z);
  const disc = portalArch(scene, vox, sprites, physics, PT);
  ringedPlanet(vox, sprites, physics, PL);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || observatories.some(([ox, oz]) => Math.hypot(ox - x, oz - z) < 14 + pad)
    || (Math.abs(x - PT.x) < 16 + pad && Math.abs(z - PT.z) < 6 + pad)
    || Math.hypot(x - PL.x, z - PL.z) < 27 + pad;
  const spots = spotter(zone, rand, avoid);

  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 15; z > zone.minZ + 10; z -= 26 + rand() * 18) wallSky(vox, sd, z, rand);
    for (let z = zone.maxZ - 20; z > zone.minZ + 15; z -= 30 + rand() * 22) {
      const x = sd * (136 - rand() * 6);
      if (!spots.free(x, z, 6)) continue;
      if (rand() < 0.55) cosmicTree(vox, x, z, 1.2 + rand() * 0.4, rand); else crystalCluster(crystals, x, z, 1 + rand() * 0.5, rand, CYAN);
      spots.take(x, z, 8);
    }
  }
  for (let i = 0; i < 14; i++) { const p = spots.find(7); if (p) cosmicTree(vox, p[0], p[1], 0.9 + rand() * 0.5, rand); }
  for (let i = 0; i < 12; i++) { const p = spots.find(5); if (p) crystalCluster(crystals, p[0], p[1], 0.6 + rand() * 0.5, rand, CYAN); }
  for (let i = 0; i < 8; i++) { const p = spots.find(4); if (p) projector(vox, p[0], p[1], rand); }
  for (let i = 0; i < 12; i++) { const p = spots.find(3); if (p) meteor(vox, p[0], p[1], 0.8 + rand() * 0.6); }
  for (let i = 0; i < 80; i++) { // tiny stars glinting on the floor
    const p = spots.find(0.5, { inner: 4, tries: 4 }); if (p) vox.box(p[0], 0, p[1], 0.6, 0.12, 0.6, rand() < 0.5 ? '#ffffff' : '#ffe680');
  }

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  const cm = new THREE.Mesh(crystals.geometry(), new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.9, emissive: '#2a8ae8', emissiveIntensity: 0.35,
  }));
  cm.castShadow = true;
  scene.add(cm);
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      disc.rotation.z -= dt * 0.4;
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.8 + 0.2 * Math.sin(time * 2 + i)); });
    },
  };
}
