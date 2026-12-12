// The hotbar's weapons, in blocks:
//  - the bat: a baseball bat, the grip at the origin and the barrel along +Z (the way the avatar holds
//    a tool), wrapped in tape at the grip, a knob at the end. It comes in skins: the plain wooden one
//    you start with, and one more for each stage you complete in the Country Index;
//  - the trap: a steel bear trap, its two toothed jaws open on a round plate with a spring and a
//    chain and peg; it snaps shut (close()) when a player steps in it.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';

// skin -> [wood, darker wood, grip tape, knob]
export const BAT_SKINS = {
  wood: { name: 'Wooden Bat', c: ['#c8945a', '#a8743e', '#2a2a32', '#7a4e2a'] },
  europe: { name: 'Meadow Bat', c: ['#6ad84a', '#3aa83a', '#ffffff', '#2a7a2a'], zone: 1 },
  northamerica: { name: 'Maple Bat', c: ['#e85a2a', '#b83a1a', '#ffd23a', '#7a2a10'], zone: 2 },
  southamerica: { name: 'Jungle Bat', c: ['#2ad8a8', '#1a9a78', '#ffd23a', '#0a5a48'], zone: 3 },
  eastasia: { name: 'Sakura Bat', c: ['#ff9ad2', '#e86aa8', '#ffffff', '#c83a7a'], zone: 4 },
  southeastasia: { name: 'Temple Bat', c: ['#ffd23a', '#e8a01a', '#d8202a', '#a86a10'], zone: 5 },
  northafrica: { name: 'Pharaoh Bat', c: ['#3a8ae8', '#ffd23a', '#1a1a2a', '#c8961a'], zone: 6 },
  africa: { name: 'Savanna Bat', c: ['#ffb830', '#a8541a', '#1a1a1a', '#5a2a0a'], zone: 7 },
  oceania: { name: 'Outback Bat', c: ['#ff7a2a', '#ffffff', '#2a5ae8', '#c84a10'], zone: 8 },
  southasia: { name: 'Marigold Bat', c: ['#ff9933', '#138808', '#ffffff', '#c8641a'], zone: 9 },
  westasia: { name: 'Desert Bat', c: ['#f4dca0', '#3ac8d8', '#2a6ad8', '#c8a060'], zone: 10 },
  arctic: { name: 'Frost Bat', c: ['#bfeaff', '#7ac8f0', '#ffffff', '#3a8ae8'], zone: 11 },
  crystal: { name: 'Crystal Bat', c: ['#d8c8ff', '#5ae8ff', '#ff3ad8', '#8a5ae8'], zone: 12 },
  gold: { name: 'Golden Bat', c: ['#ffd23a', '#f0a81a', '#1a1a1a', '#c88a10'] },
};
export const BAT_FOR_ZONE = Object.fromEntries(Object.entries(BAT_SKINS).filter(([, s]) => s.zone).map(([k, s]) => [s.zone, k]));

export function buildBat(skin = 'wood') {
  const [wood, dark, tape, knob] = (BAT_SKINS[skin] || BAT_SKINS.wood).c;
  const v = new Voxels();
  // built along +Y, then laid along +Z below; the grip is at the origin
  v.box(0, -1.1, 0, 0.62, 0.4, 0.62, knob);                     // the knob
  v.box(0, -0.7, 0, 0.46, 2.4, 0.46, tape);                    // the taped grip
  for (const y of [-0.4, 0.3, 1]) v.box(0, y, 0, 0.5, 0.18, 0.5, '#ffffff');
  const segs = [[1.7, 0.5], [2.6, 0.62], [3.5, 0.76], [4.4, 0.88], [5.3, 0.96], [6.2, 1.0]];
  let y = 1.7;
  for (const [, w] of segs) { v.box(0, y, 0, w, 0.92, w, wood); y += 0.9; }
  v.box(0, y, 0, 0.9, 0.3, 0.9, dark);                         // the rounded end
  for (const yy of [3.1, 5.2]) v.box(0, yy, 0, 0.9, 0.16, 0.9, dark);
  v.box(0.3, 3.6, 0.44, 0.12, 1.6, 0.06, '#ffffff');            // a shine down the barrel
  const m = v.mesh();
  m.rotation.x = Math.PI / 2;                                   // +Y -> +Z
  const g = new THREE.Group();
  g.add(m);
  return g;
}

// A bear trap, open. close() snaps its jaws shut.
export function buildTrap() {
  const steel = '#8a909c', dark = '#4a505c', teeth = '#e8ecf0';
  const base = new Voxels();
  base.box(0, 0, 0, 3.4, 0.25, 3.4, dark);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    base.box(Math.cos(a) * 1.6, 0.05, Math.sin(a) * 1.6, 0.95, 0.3, 0.3, steel, { ry: -a + Math.PI / 2 });
  }
  base.box(0, 0.25, 0, 1.2, 0.15, 1.2, '#c8a030');               // the pressure plate
  base.box(2.1, 0.05, 0, 1.2, 0.35, 0.5, steel);                // the spring
  for (let i = 0; i < 4; i++) base.box(2.9 + i * 0.45, 0.02, 0.2 * (i % 2), 0.5, 0.2, 0.25, dark); // the chain
  base.box(4.8, 0, 0.2, 0.3, 0.7, 0.3, '#6a4428');
  const g = new THREE.Group();
  g.add(base.mesh());
  const jaws = [];
  for (const s of [-1, 1]) {
    const j = new Voxels();
    j.box(0, 0, s * 0.02, 3.2, 0.22, 0.22, steel);
    for (let k = 0; k < 6; k++) j.box(-1.35 + k * 0.54, 0.2, 0, 0.26, 0.55, 0.18, teeth);
    const mesh = j.mesh();
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.3, s * 1.55);
    mesh.position.set(0, 0, 0);
    hinge.add(mesh);
    hinge.rotation.x = s * 1.35; // open: lying back on the ground
    hinge.userData.side = s;
    g.add(hinge);
    jaws.push(hinge);
  }
  g.userData.close = () => { for (const h of jaws) { h.position.z = h.userData.side * 0.3; h.rotation.x = -h.userData.side * 0.1; } };
  return g;
}
