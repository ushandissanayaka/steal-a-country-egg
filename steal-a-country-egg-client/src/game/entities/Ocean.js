// Stage 4, the Ocean Zone, as in the reference video: a floor the colour of shallow sea water, blue
// walls hung with coral and seaweed and set with shell and starfish tiles, a deep blue canal across
// the start of the zone with a wooden bridge, and past it a wooden sailing ship sunk half into the
// sea bed and tipped on its side (broken masts, a torn sail, corals growing on it), a tall red and
// white lighthouse with its lamp burning, branching corals in pink, purple and orange, tall green
// seaweed, starfish and shells. A giant red octopus guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { glowSprite } from '../util/realistic.js';
import { canalAndBridge, buildSheen, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, joint, Geo, V } from '../util/stageKit.js';

const CORALS = ['#ff5fa8', '#c46cff', '#ff8a3a', '#ff6f8a', '#8a5aff', '#ffb02e'];

export const OCEAN_PLACES = {
  ship: { x: -78, z: -1335, ry: 0.55 },
  lighthouse: { x: 124, z: -1255 },
};

// ------------------------------------------------------------------ the shipwreck

// Built level by level: the hull narrows to its keel and to a pointed bow, planked in two browns with
// a yellow band along it; a deck with a raised stern cabin; two masts, one snapped off; a torn sail.
// The whole ship is then tipped over and sunk into the floor.
function shipwreck(scene, physics, { x, z, ry }, rand) {
  const v = new Voxels();
  const L = 54, W = 15, H = 12;
  const PLANK = ['#7a4a26', '#8a5630', '#6a3e1e'];
  for (let l = 0; l < 6; l++) {
    const y = l * (H / 6);
    const w = W * (0.45 + 0.55 * Math.sin(((l + 0.5) / 6) * Math.PI / 2));
    for (let i = 0; i < 12; i++) {
      const u = -L / 2 + (i + 0.5) * (L / 12);
      const t = (u + L / 2) / L;
      const bow = t > 0.75 ? 1 - (t - 0.75) / 0.25 * 0.85 : 1; // narrowing to the bow (+x)
      const ww = w * bow;
      const c = l === 4 ? '#e8b030' : PLANK[(i + l) % 3];
      for (const s of [-1, 1]) v.box(u, y, s * ww / 2, L / 12 + 0.05, H / 6 - 0.1, 1, c);
      if (l === 0) v.box(u, 0, 0, L / 12, 0.8, ww, '#5a3418');
    }
  }
  v.box(-2, H - 1.4, 0, L * 0.82, 0.6, W * 0.9, '#9a6a3a'); // the deck
  for (let i = 0; i < 6; i++) v.box(-L / 2 + 6 + i * 7, H - 0.8, 0, 4, 0.3, 1.2, '#2a1a0e'); // holes in it
  v.box(-L / 2 + 6, H - 1, 0, 11, 6, W * 0.9, '#8a5630'); // the stern cabin
  v.box(-L / 2 + 6, H + 5, 0, 12, 0.8, W * 0.95, '#e8b030');
  for (const s of [-1, 1]) v.box(-L / 2 + 8, H + 1.6, s * W * 0.46, 2.2, 2, 0.4, '#1a1a2a');
  v.box(L / 2 + 3, H - 3, 0, 10, 1, 1, '#6a3e1e', { rz: 0.3 }); // the bowsprit
  // A torn sail hanging from a yard: strips of old canvas side by side, each frayed off at a
  // different length, with holes ripped through, a few patches and a loose flap.
  const SAIL = ['#efe2c2', '#e6d6b0', '#f4ead0', '#dccaa0'];
  const tornSail = (mx, top, wide, tall, rz) => {
    const strip = 1.3, n = Math.round(wide / strip);
    for (let k = 0; k < n; k++) {
      const zc = -wide / 2 + (k + 0.5) * strip;
      const len = tall * (0.35 + rand() * 0.65);                     // frayed bottom edge
      const hole0 = rand() < 0.35 ? len * (0.25 + rand() * 0.4) : -1;  // a rip through it
      const holeLen = 1.5 + rand() * 3;
      const c = SAIL[Math.floor(rand() * SAIL.length)];
      if (hole0 < 0) v.box(mx, top - len, zc, 0.25, len, strip + 0.02, c, { rz });
      else {
        v.box(mx, top - hole0, zc, 0.25, hole0, strip + 0.02, c, { rz });
        const rest = len - hole0 - holeLen;
        if (rest > 0.5) v.box(mx, top - len, zc, 0.25, rest, strip + 0.02, c, { rz });
      }
      if (rand() < 0.12) v.box(mx + 0.1, top - len * 0.5, zc, 0.3, 1.6, strip * 0.9, '#b89a68', { rz }); // a patch
    }
    v.box(mx + 0.6, top - tall * 0.8, wide * 0.35, 0.25, tall * 0.4, 3, SAIL[1], { rz: rz + 0.5, rx: 0.4 }); // a loose flap
  };
  // three masts: the main mast and the foremast still standing (a little tipped), each with two
  // yards and torn sails; the mizzen snapped off, its top lying across the deck with its sail
  for (const [mx, mh, rz] of [[4, 38, 0.1], [20, 30, 0.16]]) {
    v.box(mx, H - 1, 0, 1.8, mh, 1.8, '#5a3418', { rz });
    for (const [yy, yw] of [[mh * 0.92, W * 1.4], [mh * 0.55, W * 1.7]]) {
      const yx = mx + Math.sin(rz) * yy;
      v.box(yx, H - 1 + yy, 0, 1, 1, yw, '#5a3418');
      tornSail(yx + 0.6, H - 1 + yy, yw * 0.9, mh * 0.34, rz);
    }
    v.box(mx + Math.sin(rz) * mh, H - 1 + mh, 0, 2.4, 1.4, 2.4, '#6a3e1e'); // the crow's nest
  }
  v.box(-12, H - 1, 0, 1.8, 9, 1.8, '#5a3418', { rz: -0.25 });               // the snapped mizzen
  v.box(-20, H + 1, 2, 1.4, 1.4, 22, '#5a3418', { ry: 0.5 });                // its top, fallen
  tornSail(-20, H + 1, 14, 6, 1.2);
  for (let k = 0; k < 6; k++) v.box(-4 + k * 5, H + 8 + k * 2.5, 0, 0.3, 0.3, 4 + k, '#3a2a1a', { rx: 0.5 }); // broken rigging
  // corals and barnacles grown on it
  for (let i = 0; i < 9; i++) {
    const u = (rand() - 0.5) * L * 0.8, s = rand() < 0.5 ? -1 : 1;
    const c = CORALS[Math.floor(rand() * CORALS.length)];
    v.box(u, 2 + rand() * 6, s * (W / 2 + 0.6), 1.2, 3 + rand() * 3, 1.2, c, { rz: (rand() - 0.5) * 0.6 });
  }
  const mesh = v.mesh({ flat: true });
  const g = new THREE.Group();
  g.add(mesh);
  mesh.rotation.x = 0.45;  // tipped onto its side
  mesh.rotation.z = -0.12; // bow down
  g.position.set(x, -6, z);
  g.rotation.y = ry;
  g.scale.setScalar(1.8); // a big ship
  scene.add(g);
  // it blocks: a few circles along its length
  for (let i = -4; i <= 4; i++) physics.addCircle(x + Math.cos(-ry) * i * 10, z + Math.sin(-ry) * i * 10, 11);
}

// ------------------------------------------------------------------ the lighthouse

// A ring of blocks round (x, z): radius r, from y up h, n blocks, in colour c.
function ring(vox, x, z, y, r, h, c, n = Math.max(12, Math.round(r * 3.2))) {
  const w = (2 * Math.PI * r) / n + 0.35;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    vox.box(x + Math.cos(a) * r, y, z + Math.sin(a) * r, 1.6, h, w, c, { ry: -a });
  }
}

// The lighthouse: a tall round tower of red and white bands narrowing as it rises, far taller than the
// walls, on a rocky base; a black gallery with a railing, a lamp room of glass panes round a glowing
// lamp, a domed red roof with a vane, and two beams of light sweeping round from the lamp.
function lighthouse(scene, vox, sprites, physics, { x, z }) {
  for (const [r, y, h, c] of [[16, 0, 2.4, '#c6b89c'], [13, 2.4, 2.2, '#d8ccb2'], [11, 4.6, 1.4, '#bfae90']]) {
    ring(vox, x, z, y, r - 0.8, h, c);
    vox.box(x, y, z, r * 1.45, h, r * 1.45, c, { ry: 0.4 });
  }
  const bands = 18, bh = 6, base = 6;
  for (let i = 0; i < bands; i++) {
    const r = 9 - i * 0.2;
    const c = i % 2 ? '#ffffff' : '#e8323a';
    ring(vox, x, z, base + i * bh, r, bh + 0.05, c);
    vox.box(x, base + i * bh, z, r * 1.45, bh, r * 1.45, c, { ry: Math.PI / 8 }); // fill the inside
  }
  const top = base + bands * bh; // 114, well above the walls
  for (let i = 0; i < 4; i++) vox.box(x + 5.6, base + 10 + i * 24, z, 0.6, 3.4, 2.2, '#1a2a4a'); // windows up the tower
  vox.box(x + 5.4, base, z, 0.8, 7, 3.6, '#5a3a20');                                                // the door
  // the gallery and its railing
  ring(vox, x, z, top, 7.6, 1.2, '#2a2a3a', 24);
  vox.box(x, top, z, 11.6, 1.2, 11.6, '#2a2a3a', { ry: Math.PI / 8 });
  for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; vox.box(x + Math.cos(a) * 8, top + 1.2, z + Math.sin(a) * 8, 0.35, 2.4, 0.35, '#2a2a3a'); }
  ring(vox, x, z, top + 3.4, 8, 0.35, '#2a2a3a', 24);
  // the lamp room: dark frame posts round panes of glass, lit from inside
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; vox.box(x + Math.cos(a) * 5, top + 1.2, z + Math.sin(a) * 5, 0.6, 7, 0.6, '#2a2a3a'); }
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(4.9, 4.9, 7, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#fff2b0', transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false }));
  glass.position.set(x, top + 4.7, z);
  scene.add(glass);
  const lampMesh = new THREE.Mesh(new THREE.SphereGeometry(2.4, 16, 12), new THREE.MeshBasicMaterial({ color: '#fffbe0' }));
  lampMesh.position.set(x, top + 4.7, z);
  scene.add(lampMesh);
  // the roof: a red dome, a ball and a vane
  for (let k = 0; k < 4; k++) ring(vox, x, z, top + 8.2 + k * 1.2, 6 - k * 1.4, 1.2, '#e8323a');
  vox.box(x, top + 8.2, z, 8, 3.6, 8, '#e8323a', { ry: Math.PI / 8 });
  vox.box(x, top + 13, z, 1.6, 1.6, 1.6, '#2a2a3a');
  vox.box(x, top + 14.6, z, 0.4, 3, 0.4, '#2a2a3a');
  vox.box(x + 0.8, top + 16.4, z, 2, 0.8, 0.2, '#2a2a3a');
  // the glow, and two beams sweeping round
  const lamp = glowSprite('#ffe680', 46, 0.9);
  lamp.position.set(x, top + 4.7, z);
  sprites.push(lamp);
  const beams = new THREE.Group();
  beams.position.set(x, top + 4.7, z);
  const beamGeo = new THREE.ConeGeometry(9, 140, 20, 1, true).rotateZ(Math.PI / 2).translate(70, 0, 0);
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff4c0', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  for (const r of [0, Math.PI]) { const m = new THREE.Mesh(beamGeo, beamMat); m.rotation.y = r; beams.add(m); }
  scene.add(beams);
  physics.addCircle(x, z, 10);
  return { top, beams };
}

// ------------------------------------------------------------------ corals, seaweed, sea life

function coral(vox, x, z, s, rand) {
  const c = CORALS[Math.floor(rand() * CORALS.length)];
  const kind = rand();
  if (kind < 0.55) { // a branching coral
    vox.box(x, 0, z, 1.6 * s, 5 * s, 1.6 * s, c);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + rand(), h = (3 + rand() * 3) * s, y = (2 + rand() * 2.5) * s;
      vox.box(x + Math.cos(a) * 1.6 * s, y, z + Math.sin(a) * 1.6 * s, 1.1 * s, 1 * s, 1.1 * s, c);
      vox.box(x + Math.cos(a) * 2.3 * s, y + 0.6 * s, z + Math.sin(a) * 2.3 * s, 1.1 * s, h, 1.1 * s, shade(c, 1.08));
      vox.box(x + Math.cos(a) * 2.3 * s, y + 0.6 * s + h, z + Math.sin(a) * 2.3 * s, 1.4 * s, 0.6 * s, 1.4 * s, shade(c, 1.25));
    }
  } else if (kind < 0.8) { // a fan coral
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) * 0.32;
      vox.box(x + Math.sin(a) * 3 * s, 0, z, 0.9 * s, (6 - Math.abs(i - 2)) * s, 0.5 * s, i % 2 ? c : shade(c, 1.15), { rz: -a });
    }
  } else { // a brain coral
    vox.box(x, 0, z, 4 * s, 2.6 * s, 4 * s, c);
    vox.box(x, 2.6 * s, z, 3 * s, 1 * s, 3 * s, shade(c, 1.15));
  }
}

function seaweed(vox, x, z, s, rand) {
  const blades = 3 + Math.floor(rand() * 3);
  for (let b = 0; b < blades; b++) {
    const a = rand() * Math.PI * 2, ox = Math.cos(a) * 1.2 * s, oz = Math.sin(a) * 1.2 * s;
    const n = 5 + Math.floor(rand() * 4);
    for (let k = 0; k < n; k++) {
      const bend = Math.sin(k * 0.8 + b) * 0.8 * s;
      vox.box(x + ox + bend, k * 2.1 * s, z + oz, 1.2 * s, 2.2 * s, 0.4 * s, k % 2 ? '#3fbf3a' : '#5ad24a', { ry: a, rz: Math.sin(k + b) * 0.25 });
    }
  }
}

function starfish(vox, x, z, s, rand) {
  const c = ['#ff8a3a', '#ff5f6a', '#ffd23a'][Math.floor(rand() * 3)];
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 + rand();
    vox.box(x + Math.cos(a) * 1.3 * s, 0, z + Math.sin(a) * 1.3 * s, 2.6 * s, 0.5 * s, 0.9 * s, c, { ry: -a });
  }
  vox.box(x, 0, z, 1.4 * s, 0.7 * s, 1.4 * s, shade(c, 1.1));
}

function shell(vox, x, z, s, rand) {
  const c = ['#ffd0dc', '#fff0d8', '#f4c8a8'][Math.floor(rand() * 3)];
  for (let i = 0; i < 5; i++) vox.box(x + (i - 2) * 0.55 * s, 0, z, 0.5 * s, (1.6 - Math.abs(i - 2) * 0.3) * s, 2 * s, i % 2 ? c : shade(c, 0.9));
}

// ------------------------------------------------------------------ the wall pictures

const OCEAN_TILES = () => tileSheet(3, (g, i, S) => {
  g.fillStyle = '#ffe6a8'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#fff4d4'; g.fillRect(10, 10, S - 20, S - 20);
  const cx = S / 2, cy = S / 2;
  if (i === 0) { // a starfish
    g.fillStyle = '#ff8a2a'; g.beginPath();
    for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k / 10) * Math.PI * 2, r = k % 2 ? 16 : 44; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.fill();
  } else if (i === 1) { // a scallop shell
    g.fillStyle = '#ff9ab8'; g.beginPath(); g.moveTo(cx, cy + 36); g.arc(cx, cy + 6, 40, Math.PI * 1.08, Math.PI * 1.92); g.closePath(); g.fill();
    g.strokeStyle = '#e8708e'; g.lineWidth = 4;
    for (let k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(cx, cy + 34); g.lineTo(cx + k * 14, cy - 28); g.stroke(); }
  } else { // a spiral shell
    g.strokeStyle = '#c8823a'; g.lineWidth = 7; g.beginPath();
    for (let k = 0; k < 70; k++) { const a = k * 0.3, r = 3 + k * 0.55; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); }
    g.stroke();
  }
});

// ------------------------------------------------------------------ the octopus

// A giant red octopus built of blocks: a big round head (stacked rings of blocks), large eyes with
// slotted pupils, a pale belly, and eight long tentacles of tapering segments with white suckers
// underneath that curl and wave. When it attacks, its front tentacles rear up and slam down.
export class Octopus extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 6, run: 14, reach: 36, room: 30, attackTime: 1.5, start: { x: 30, z: -1450 } });
    const RED = '#e8333a', RED2 = '#c8282e', PALE = '#ff8a8a';
    const b = this.body;
    // the head: rings of blocks, widest a little above the middle
    const rings = [[7, 8], [9.5, 10.5], [10.5, 13], [10, 15.5], [8.5, 18], [6, 20.2], [3, 21.8]];
    rings.forEach(([w, y], i) => part(b, w, 2.6, w * 1.08, i % 2 ? RED : RED2, V(0, y, -0.5)));
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; part(b, 1.1, 1.1, 0.4, '#ff9a9a', V(Math.cos(a) * 4.6, 15 + (i % 3) * 2.2, Math.sin(a) * 5 - 0.5)); } // spots
    for (const s of [-1, 1]) {
      part(b, 3.2, 3.6, 1.2, '#ffffff', V(s * 2.8, 11.8, 4.6));
      part(b, 2.6, 0.9, 1.3, '#1a1a1a', V(s * 2.8, 11.6, 4.7));
      part(b, 3.6, 0.8, 1.2, RED2, V(s * 2.8, 13.9, 4.6), V(0, 0, -s * 0.25)); // a frown
    }
    part(b, 6, 2, 6, PALE, V(0, 6.6, 0)); // the underside, where the arms join
    // eight tentacles, each a chain of segments
    this.arms = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      const root = joint(b, V(Math.cos(a) * 3, 6.4, Math.sin(a) * 3));
      root.rotation.order = 'YXZ'; // turn out to its side first, then droop
      root.rotation.y = -a + Math.PI / 2;
      let parent = root;
      const segs = [];
      for (let k = 0; k < 13; k++) {
        const seg = joint(parent, k ? V(0, 0, 2.8) : V());
        const w = 3.6 - k * 0.23;
        part(seg, w, w * 0.82, 2.9, k % 2 ? RED : RED2, V(0, 0, 1.4));
        part(seg, w * 0.5, 0.35, 1.1, '#ffe0e0', V(-w * 0.18, -w * 0.43, 1.4)); // suckers, in pairs
        part(seg, w * 0.5, 0.35, 1.1, '#ffe0e0', V(w * 0.18, -w * 0.43, 0.7));
        segs.push(seg);
        parent = seg;
      }
      this.arms.push({ root, segs, a, i });
    }
    this.root.scale.setScalar(1.7);
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const st = this.strike;
    for (const arm of this.arms) {
      // front arms (towards its heading) rear up on an attack
      const front = Math.cos(arm.a - Math.PI / 2) > 0.3 ? 1 : 0;
      arm.root.rotation.x = 0.55 - front * st * 1.6 + Math.sin(this.phase * Math.PI * 2 + arm.i) * 0.15 * move;
      arm.segs.forEach((seg, k) => {
        seg.rotation.x = -0.04 + Math.sin(time * 1.8 - k * 0.55 + arm.i * 0.8) * 0.1 + (k > 8 ? -0.2 : 0) + front * st * 0.08;
        seg.rotation.y = Math.sin(time * 1.2 - k * 0.4 + arm.i) * 0.1;
      });
    }
    // it bobs and sways, and rises up when it attacks
    this.body.position.y = Math.sin(time * 1.6) * 0.5 + st * 3 + move * Math.abs(Math.sin(this.phase * Math.PI * 2)) * 0.6;
    this.body.rotation.z = Math.sin(time * 0.9) * 0.05;
    this.body.rotation.x = -st * 0.2;
  }
}

// ------------------------------------------------------------------ all of it

export function buildOcean(scene, physics, zone) {
  const rand = rng(4441);
  const vox = new Voxels();
  const tiles = new Geo();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { ship, lighthouse: LH } = OCEAN_PLACES;

  shipwreck(scene, physics, ship, rand);
  const light = lighthouse(scene, vox, sprites, physics, LH);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || Math.hypot(x - ship.x, z - ship.z) < 52 + pad
    || Math.hypot(x - LH.x, z - LH.z) < 17 + pad;
  const spots = spotter(zone, rand, avoid);

  // big coral gardens by the walls, and corals, seaweed, starfish and shells all over
  for (const s of [-1, 1]) {
    for (let z = zone.maxZ - 16; z > zone.minZ + 12; z -= 18 + rand() * 18) {
      const x = s * (138 - rand() * 8);
      if (!spots.free(x, z, 4)) continue;
      if (rand() < 0.55) coral(vox, x, z, 1.3 + rand() * 0.8, rand); else seaweed(vox, x, z, 1.2 + rand() * 0.6, rand);
      spots.take(x, z, 6);
    }
  }
  for (let i = 0; i < 30; i++) { const p = spots.find(4); if (p) coral(vox, p[0], p[1], 0.9 + rand() * 0.9, rand); }
  for (let i = 0; i < 22; i++) { const p = spots.find(3); if (p) seaweed(vox, p[0], p[1], 0.9 + rand() * 0.6, rand); }
  for (let i = 0; i < 24; i++) { const p = spots.find(2); if (p) (rand() < 0.5 ? starfish : shell)(vox, p[0], p[1], 0.8 + rand() * 0.6, rand); }
  for (let i = 0; i < 40; i++) { // bubbles of pale sand on the floor
    const p = spots.find(2, { inner: 6 }); if (p) vox.box(p[0], 0, p[1], 2 + rand() * 3, 0.15, 2 + rand() * 3, '#f2e6c0');
  }

  const sheet = OCEAN_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: '#ff9ab8', inner: '#ffe6a8' });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  scene.add(tileMesh(tiles, sheet));
  sprites.forEach((sp) => scene.add(sp));
  const sheen = buildSheen(water.rects);
  scene.add(sheen.mesh);

  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      light.beams.rotation.y = time * 0.6;
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.75 + 0.25 * Math.sin(time * 2.2 + i)); });
    },
  };
}
