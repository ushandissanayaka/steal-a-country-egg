// The 7 frames (pens) in the Starting Place, one per player, placed like Grow and Steal an Egg's plots
// (five along the back wall facing the track, one by each side wall facing the middle) and looking
// like the reference video's: a wooden fence with an opening at the front, navy flags at the front
// corners, an "Upgrade Pen" board at the gate, and in front of it a dumbbell on a white lifting spot
// with its own "Upgrade Dumbbell" board. Pets you bring home stand inside the pen.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { PLOTS, PLOT, PLOT_SCALE, plotToWorld } from '../../shared/gameData.js';
import { makeSignBoard, bobArrow } from './Signs.js';
import { shineRing, rng } from '../util/geometry.js';
import { addSmallFlower, addMushroom, addGrassTuft, addFlowerBush, PETALS } from './GardenDecor.js';
import { makeTextPlane } from '../util/canvasText.js';
import { DUMBBELLS } from '../systems/shopData.js';
import { OwnerPin } from './OwnerPin.js';

// The wood fades from dark brown at the foot through orange and yellow to light gold at the top.
const WOOD_FADE = ['#7a4a1e', '#a8601f', '#d9801f', '#f0a426', '#ffc43a', '#ffd95c', '#ffe98a'];
const fadeAt = (fade, t) => fade[Math.min(fade.length - 1, Math.max(0, Math.floor(t * fade.length)))];
const woodAt = (t) => fadeAt(WOOD_FADE, t);

// How each frame level looks: the fence's colours (fading up each post), its caps and flags, and the
// mixed colours of the stepped base it stands on. Level 1 is the plain wooden frame on the ground;
// every level after stands 2 steps higher.
export const FRAME_LEVELS = [
  null,
  { steps: 0, fade: WOOD_FADE, cap: '#fff2a8', flag: '#22306e', base: [] },
  { steps: 2, fade: ['#1f6e3a', '#2f8f4a', '#3fb85a', '#5fd86a', '#8af07a', '#b6f89a', '#dcffc0'], cap: '#fff2a8', flag: '#1f8f4a', base: ['#5fd86a', '#3fb85a', '#ffd23a', '#8af07a', '#2f8f4a'] },
  { steps: 4, fade: ['#1a3a8a', '#2a5ac8', '#3a8af0', '#5ab0ff', '#8ad0ff', '#c0e8ff', '#ffffff'], cap: '#ffffff', flag: '#2a5ac8', base: ['#5ab0ff', '#ffffff', '#3a8af0', '#8ad0ff', '#ffd23a'] },
  { steps: 6, fade: ['#4a1a7a', '#7a2ab8', '#a84ae8', '#d06af0', '#ff8ad8', '#ffb0e8', '#ffd8f4'], cap: '#ffe14a', flag: '#a84ae8', base: ['#d06af0', '#ff8ad8', '#7a2ab8', '#ffb0e8', '#5ae0ff'] },
  { steps: 8, fade: ['#8a1a1a', '#c8281e', '#f0501a', '#ff8a1a', '#ffc21a', '#ffe14a', '#fff6b0'], cap: '#ffffff', flag: '#c8281e', base: ['#ffc21a', '#f0501a', '#c8281e', '#ffe14a', '#ff8a1a'] },
  { steps: 10, fade: ['#ff4a8a', '#ff8a3a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff', '#e8a8ff'], cap: '#ffffff', flag: '#ffd23a', base: ['#ff4a8a', '#ffd23a', '#5ae04a', '#3ac8ff', '#8a6aff', '#ff8a3a'] },
];
export const MAX_FRAME_LEVEL = FRAME_LEVELS.length - 1;
export const STEP_H = 0.9;      // one step (a player walks straight up it)
const TREAD = 2.6;              // how deep each stair is, in plot units
const POST_H = 4.2;
const RAILS = [1.3, 2.9];
const POST_GAP = 4;

// A fence along a path of world points: posts every POST_GAP along it (and at both ends), two rails
// following each piece of the path at its own angle, and a low wall for every piece.
function fencePath(vox, physics, pts, y0 = 0, theme = FRAME_LEVELS[1]) {
  const fade = theme.fade;
  const colorAt = (t) => fadeAt(fade, t);
  let carry = 0;
  const post = (p) => {
    // the post in bands, each a shade lighter going up, and a cap
    const n = fade.length, h = POST_H / n;
    for (let k = 0; k < n; k++) vox.box(p.x, y0 + k * h, p.z, 1.4, h + 0.01, 1.4, fade[k]);
    vox.box(p.x, y0 + POST_H, p.z, 1.6, 0.45, 1.6, theme.cap);
  };
  post(pts[0]);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    if (len < 0.01) continue;
    const ry = Math.atan2(-dz, dx);
    // each rail takes the wood colour of its height, a darker underside and a lighter top
    for (const y of RAILS) {
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
      const t = (y + 0.4) / POST_H;
      vox.box(mx, y0 + y, mz, len + 0.35, 0.85, 0.6, colorAt(t), { ry });
      vox.box(mx, y0 + y + 0.65, mz, len + 0.37, 0.22, 0.64, colorAt(t + 0.2), { ry });
      vox.box(mx, y0 + y - 0.02, mz, len + 0.37, 0.2, 0.64, colorAt(t - 0.25), { ry });
    }
    // posts along it, carrying the spacing on round the corners
    let d = POST_GAP - carry;
    while (d < len - 0.3) { post({ x: a.x + (dx * d) / len, z: a.z + (dz * d) / len }); d += POST_GAP; }
    carry = len - (d - POST_GAP);
    const t = 0.5;
    physics.addBox(Math.min(a.x, b.x) - t, Math.max(a.x, b.x) + t, Math.min(a.z, b.z) - t, Math.max(a.z, b.z) + t, y0 + 3.4);
  }
  post(pts[pts.length - 1]);
}

// The pen's outline in plot units, from one side of the gate round the back to the other, with
// each corner rounded off in a quarter circle of radius r.
function penOutline(x0, x1, hz, g, r) {
  const pts = [{ x: x1, z: -g }];
  const arc = (cx, cz, from, to) => {
    const n = 8;
    for (let i = 0; i <= n; i++) {
      const a = from + ((to - from) * i) / n;
      pts.push({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r });
    }
  };
  arc(x1 - r, -hz + r, 0, -Math.PI / 2);              // front-left corner
  arc(x0 + r, -hz + r, -Math.PI / 2, -Math.PI);       // back-left
  arc(x0 + r, hz - r, Math.PI, Math.PI / 2);          // back-right
  arc(x1 - r, hz - r, Math.PI / 2, 0);                // front-right
  pts.push({ x: x1, z: g });
  return pts;
}

// One leaf of the little gate: a frame of the same fading wood with a cross brace, hinged at x = 0
// and reaching to x = width (in its own group, so it can swing about the hinge).
function gateLeaf(width, theme = FRAME_LEVELS[1]) {
  const vox = new Voxels();
  const fade = theme.fade, colorAt = (t) => fadeAt(fade, t);
  const n = fade.length, h = POST_H / n;
  for (const x of [0.35, width - 0.35]) for (let k = 0; k < n; k++) vox.box(x, k * h, 0, 0.6, h + 0.01, 0.6, fade[k]);
  for (const y of RAILS) {
    const t = (y + 0.4) / POST_H;
    vox.box(width / 2, y, 0, width, 0.75, 0.45, colorAt(t));
    vox.box(width / 2, y + 0.6, 0, width, 0.18, 0.5, colorAt(t + 0.2));
  }
  const diag = Math.hypot(width - 0.7, RAILS[1] - RAILS[0]);
  vox.box(width / 2, (RAILS[0] + RAILS[1]) / 2 - 0.1, 0, diag, 0.5, 0.4, colorAt(0.6), { rz: Math.atan2(RAILS[1] - RAILS[0], width - 0.7) });
  // a little latch at the free end
  vox.box(width - 0.2, 2.1, 0, 0.3, 0.6, 0.7, theme.flag);
  const leaf = new THREE.Group();
  leaf.add(vox.mesh({ flat: true }));
  return leaf;
}

// The dumbbell, by its level (DUMBBELLS in shopData): it grows bigger, gains more plates and changes
// shape as it is upgraded: round plates at first, then hexagons, then octagons with spikes, and at
// the top glowing crystal plates. Its colours are that level's (Desert orange, Snow ice, ...).
export function buildDumbbell(level = 0) {
  const d = DUMBBELLS[Math.min(level, DUMBBELLS.length - 1)];
  const tier = level < 3 ? 0 : level < 6 ? 1 : level < 9 ? 2 : 3;
  const sides = [24, 6, 8, 4][tier];
  const glow = tier === 3 ? { emissive: d.plates, emissiveIntensity: 0.45 } : {};
  const g = new THREE.Group();
  const m = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
  const len = 4.4 + level * 0.15;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.16 + tier * 0.03, 0.16 + tier * 0.03, len, 12), m(level ? d.bar : '#b8d6f2'));
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.75;
  g.add(bar);
  const plates = 1 + Math.floor(level / 3);
  const plateCol = level ? d.plates : '#1f2a66';
  for (const sx of [-1, 1]) {
    const add = (geo, mat, x) => { const o = new THREE.Mesh(geo, mat); o.rotation.z = Math.PI / 2; o.position.set(sx * x, 0.75, 0); o.castShadow = true; g.add(o); return o; };
    for (let p = 0; p < plates; p++) {
      const r = 0.75 - p * 0.1;
      const x = len * 0.3 + p * 0.42;
      const plate = add(new THREE.CylinderGeometry(r, r, 0.38, sides), m(p % 2 ? '#ffffff' : plateCol, glow), x);
      if (tier === 3) plate.rotation.y = Math.PI / 4;
    }
    const outer = len * 0.3 + (plates - 1) * 0.42 + 0.22;
    add(new THREE.TorusGeometry(0.66, 0.07, 6, sides).rotateY(Math.PI / 2), m('#ffc928', { emissive: '#6a4a00', emissiveIntensity: 0.3 }), outer); // gold rim
    if (tier >= 2) for (let k = 0; k < 6; k++) { // spikes round the outer plate
      const a = (k / 6) * Math.PI * 2;
      const sp = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.45, 6), m('#e8e8f0'));
      sp.position.set(sx * outer, 0.75 + Math.cos(a) * 0.78, Math.sin(a) * 0.78);
      sp.lookAt(sp.position.x, 0.75 + Math.cos(a) * 3, Math.sin(a) * 3);
      sp.rotateX(Math.PI / 2);
      g.add(sp);
    }
    add(new THREE.CylinderGeometry(0.22, 0.22, 0.4, 10), m('#e6eef6'), outer + 0.3);
  }
  g.scale.setScalar(1 + level * 0.06);
  return g;
}

// The lifting spot: a slightly raised square of lighter grass, a white shining ring (with its light
// rising), a circle of small flowers round it, bushes with flowers, mushrooms and grass tufts.
export const LIFT_RADIUS = 7.6; // stand inside the shining ring to lift

function liftingSpot(scene, vox, decor, spot, facing, seed) {
  const rand = rng(seed);
  const P = 11; // half size of the pad (big enough to stand on and lift)
  const c = Math.cos(facing), s = Math.sin(facing);
  const at = (lx, lz) => ({ x: spot.x + lx * c + lz * s, z: spot.z - lx * s + lz * c });
  vox.box(spot.x, 0, spot.z, P * 2, 0.12, P * 2, '#a8f05a', { ry: facing });
  vox.box(spot.x, 0, spot.z, P * 2 + 0.4, 0.08, P * 2 + 0.4, '#5fd83a', { ry: facing });
  const ring = shineRing(LIFT_RADIUS, '#fff6b0', '#ffffff', { beamHeight: 11, beamOpacity: 0.4 });
  ring.position.set(spot.x, 0.06, spot.z);
  scene.add(ring);
  return ring;
}

// The colours of the dumbbell spot's light at each dumbbell level: the level's own colours (its plates
// outside, its bar inside); the Basic dumbbell keeps the soft gold and white.
export function liftLightColors(level) {
  if (!level) return ['#fff6b0', '#ffffff'];
  const d = DUMBBELLS[Math.min(level, DUMBBELLS.length - 1)];
  return [d.plates, d.bar];
}

function liftingDecor(vox, decor, spot, facing, seed) {
  const rand = rng(seed);
  const P = 11;
  const c = Math.cos(facing), s = Math.sin(facing);
  const at = (lx, lz) => ({ x: spot.x + lx * c + lz * s, z: spot.z - lx * s + lz * c });
  // flowers in a circle round the ring
  const n = 34;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand() * 0.1;
    const r = LIFT_RADIUS + 1.2 + rand() * 0.6;
    addSmallFlower(vox, spot.x + Math.cos(a) * r, spot.z + Math.sin(a) * r, PETALS[Math.floor(rand() * PETALS.length)], 0.9, rand);
  }
  // round the pad's edge: bushes, mushrooms and grass
  for (const [lx, lz] of [[-P, P], [P, -P]]) { const p = at(lx, lz); addFlowerBush(decor, p.x, p.z, 1.1 + rand() * 0.3, rand); }
  for (const [lx, lz] of [[-P + 1, -P + 0.5], [P - 0.5, P - 1], [P * 0.2, P + 0.3]]) { const p = at(lx, lz); addMushroom(vox, p.x, p.z, 1 + rand() * 0.5); }
  for (let i = 0; i < 10; i++) {
    const t = rand() * 4, side = Math.floor(t), u = (t % 1) * 2 - 1;
    const [lx, lz] = [[u * P, -P], [P, u * P], [u * P, P], [-P, u * P]][side];
    const p = at(lx, lz);
    addGrassTuft(vox, p.x, p.z, 1 + rand() * 0.6, rand);
  }
}

function flag(vox, p, y0 = 0, color = '#22306e') {
  vox.box(p.x, y0, p.z, 0.35, 6.2, 0.35, '#d7dde3');
  vox.box(p.x, y0 + 4.4, p.z, 2.2, 1.5, 2.2, color);
  vox.box(p.x, y0 + 5.9, p.z, 0.6, 0.6, 0.6, '#ffd21f');
}

// The stage a levelled-up frame stands on: layers of mixed-colour blocks (each layer one step high),
// a checkered top the pets stand on, and a flight of stairs down from the gate, one stair per step.
function frameBase(vox, phys, W, theme) {
  const H = theme.steps * STEP_H;
  if (!H) return 0;
  const { penMinX: x0, penMaxX: x1, penHalfZ: hz, gateHalf: g } = PLOT;
  const S = PLOT_SCALE, cols = theme.base, pick = (k) => cols[((k % cols.length) + cols.length) % cols.length];
  const ax0 = x0 - 3, ax1 = x1 + 1.5, az = hz + 3;
  // plots are turned by multiples of 90 degrees: on a turned one, local x runs along world z
  const o = W(0, 0), ex = W(1, 0);
  const swap = Math.abs(ex.z - o.z) > Math.abs(ex.x - o.x);
  const box = (lx, lz, y, w, h, d, c) => {
    const p = W(lx, lz);
    if (swap) vox.box(p.x, y, p.z, d * S, h, w * S, c);
    else vox.box(p.x, y, p.z, w * S, h, d * S, c);
  };
  const rect = (lx0, lx1, lz0, lz1, h) => {
    const a = W(lx0, lz0), b = W(lx1, lz1);
    phys.push(['surface', a.x, b.x, a.z, b.z, h]);
  };
  // the body: one solid block per layer, ringed by a band of mixed-colour bricks
  const T = 6;
  for (let k = 0; k < theme.steps; k++) {
    const y = k * STEP_H;
    const inset = 0.4;
    box((ax0 + ax1) / 2, 0, y, ax1 - ax0 - 0.2, STEP_H, az * 2 - 0.2, pick(k + 2));
    let n = 0;
    for (let x = ax0; x < ax1 - 0.01; x += T, n++) {
      const w = Math.min(T, ax1 - x);
      box(x + w / 2, -az - inset, y, w, STEP_H, 0.8, pick(n + k));
      box(x + w / 2, az + inset, y, w, STEP_H, 0.8, pick(n + k + 1));
    }
    n = 0;
    for (let z = -az; z < az - 0.01; z += T, n++) {
      const d = Math.min(T, az - z);
      box(ax0 - inset, z + d / 2, y, 0.8, STEP_H, d, pick(n + k + 2));
      box(ax1 + inset, z + d / 2, y, 0.8, STEP_H, d, pick(n + k + 3));
    }
  }
  // a checkered top
  const tile = 8;
  let r = 0;
  for (let x = ax0; x < ax1 - 0.01; x += tile, r++) {
    const w = Math.min(tile, ax1 - x);
    let c = 0;
    for (let z = -az; z < az - 0.01; z += tile, c++) {
      const d = Math.min(tile, az - z);
      box(x + w / 2, z + d / 2, H - 0.02, w - 0.15, 0.1, d - 0.15, (r + c) % 2 ? pick(r + c) : '#ffffff');
    }
  }
  rect(ax0, ax1, -az, az, H);
  // the stairs out of the gate: the top stair is one step below the stage, each one further out lower
  const half = g + 2;
  for (let j = theme.steps - 1, n = 0; j >= 1; j--, n++) {
    const sx0 = ax1 + n * TREAD, sx1 = sx0 + TREAD;
    box((sx0 + sx1) / 2, 0, 0, TREAD, j * STEP_H, half * 2, pick(j));
    box((sx0 + sx1) / 2, 0, j * STEP_H - 0.02, TREAD - 0.2, 0.12, half * 2 - 0.4, j % 2 ? '#ffffff' : pick(j + 2)); // a pale tread
    // gold rails up either side
    for (const sd of [-1, 1]) box((sx0 + sx1) / 2, sd * (half + 0.6), j * STEP_H, TREAD, 0.5, 1.2, '#ffd23a');
    rect(sx0, sx1, -half - 1.2, half + 1.2, j * STEP_H);
  }
  return H;
}

export class Pens {
  constructor(scene, physics) {
    this.scene = scene;
    this.physics = physics;
    this.signs = [];
    this.pens = [];
    this.gates = [];
    const vox = new Voxels();
    const decor = new THREE.Group();
    scene.add(decor);
    const { penMinX: x0, penMaxX: x1 } = PLOT;
    for (const [i, plot] of PLOTS.entries()) {
      const W = (lx, lz) => plotToWorld(plot, lx, lz);
      // the board faces out of the entrance (the plot's local +x)
      const c = Math.round(Math.cos(plot.rot)), s = Math.round(Math.sin(plot.rot));
      const facing = Math.atan2(c, -s);

      const penSign = makeSignBoard('Upgrade Frame', 'Empty plot', { width: 8, button: true });
      const ps = W(PLOT.penSign.x, PLOT.penSign.z);
      penSign.position.set(ps.x, 0, ps.z);
      penSign.rotation.y = facing;
      scene.add(penSign);
      penSign.userData.upgrade = { kind: 'pen', pen: i };
      this.signs.push(penSign);

      // the dumbbell on its lifting spot, with its board
      const spot = W(PLOT.dumbbell.x, PLOT.dumbbell.z);
      const liftRing = liftingSpot(scene, vox, decor, spot, facing, 31 + i * 7);
      liftingDecor(vox, decor, spot, facing, 31 + i * 7);
      const bellSign = makeSignBoard('Upgrade Dumbbell', 'Empty plot', { width: 8.4, button: true });
      const bs = W(PLOT.bellSign.x, PLOT.bellSign.z);
      bellSign.position.set(bs.x, 0, bs.z);
      bellSign.rotation.y = facing;
      scene.add(bellSign);
      bellSign.userData.upgrade = { kind: 'dumbbell', pen: i };
      this.signs.push(bellSign);

      // the owner's name, painted on the floor in the middle of the pen (empty until claimed)
      const mid = W((x0 + x1) / 2, 0);
      const label = makeTextPlane([{ text: 'Empty Pen', size: 64, fill: '#ffffff', stroke: 'rgba(0,0,0,0.35)' }], 5);
      label.rotation.order = 'YXZ';
      label.rotation.set(-Math.PI / 2, facing + Math.PI, 0); // lying flat, read from the gate
      label.position.set(mid.x, 0.08, mid.z);
      scene.add(label);

      const pen = { id: i, plot, spot, facing, liftRing, bell: null, label, penSign, bellSign, spawn: W(PLOT.spawn.x, PLOT.spawn.z), level: 0, height: 0, frame: null, phys: [] };
      this.pens.push(pen);
      this.setLevel(i, 1);
      this.setDumbbell(i, 0);
    }
    scene.add(vox.mesh({ flat: true }));
  }

  // How high the pen's floor is (its pets stand there).
  heightOf(i) { return this.pens[i]?.height || 0; }

  // Rebuild a pen's frame for a level (1..MAX_FRAME_LEVEL): its stage, stairs, fence, flags and gate
  // take that level's mixed colours, and the frame stands 2 steps higher for every level.
  setLevel(i, level) {
    const pen = this.pens[i];
    level = Math.max(1, Math.min(MAX_FRAME_LEVEL, Math.floor(level) || 1));
    if (!pen || pen.level === level) return;
    pen.level = level;
    const theme = FRAME_LEVELS[level];
    const { plot } = pen;
    const W = (lx, lz) => plotToWorld(plot, lx, lz);
    const { penMinX: x0, penMaxX: x1, penHalfZ: hz, gateHalf: g } = PLOT;
    // take the old frame away
    if (pen.frame) {
      this.scene.remove(pen.frame);
      pen.frame.traverse((o) => { o.geometry?.dispose(); if (o.material && !Array.isArray(o.material)) o.material.dispose?.(); });
    }
    this.physics.remove(pen.phys);
    pen.phys = [];
    const rec = {
      addBox: (...a) => { const b = this.physics.addBox(...a); pen.phys.push(b); return b; },
    };
    const group = new THREE.Group();
    const vox = new Voxels();
    const surfaces = [];
    const H = frameBase(vox, surfaces, W, theme);
    for (const [, ax, bx, az, bz, h] of surfaces) pen.phys.push(this.physics.addSurface(ax, bx, az, bz, h));
    // the fence with rounded corners, open at the gate in the middle of the front
    fencePath(vox, rec, penOutline(x0, x1, hz, g, PLOT.cornerRadius).map((p) => W(p.x, p.z)), H, theme);
    flag(vox, W(x1, -hz + PLOT.cornerRadius), H, theme.flag);
    flag(vox, W(x1, hz - PLOT.cornerRadius), H, theme.flag);
    group.add(vox.mesh({ flat: true }));

    // the two-leaf gate across the entrance; it swings open (inwards) when someone comes near
    const leaves = [-1, 1].map((side) => {
      const hinge = W(x1, side * g);
      const pivot = new THREE.Group();
      pivot.position.set(hinge.x, H, hinge.z);
      const mid = W(x1, 0);
      pivot.rotation.y = Math.atan2(-(mid.z - hinge.z), mid.x - hinge.x);
      const leaf = gateLeaf(Math.hypot(mid.x - hinge.x, mid.z - hinge.z) - 0.1, theme);
      pivot.add(leaf);
      group.add(pivot);
      const inward = W(x1 - 4, side * g);
      const turn = Math.sign((mid.x - hinge.x) * (inward.z - hinge.z) - (mid.z - hinge.z) * (inward.x - hinge.x)) || 1;
      return { leaf, closed: 0, turn: -turn };
    });
    const old = this.gates[i];
    this.gates[i] = { at: W(x1, 0), leaves, open: old?.open || 0 };
    this.scene.add(group);
    pen.frame = group;
    pen.height = H;
    pen.label.position.y = H + 0.08;
    this.placePin(pen);
  }

  // The owner's location pin over the front of the frame (their picture and name), or none.
  setOwner(i, owner) {
    const pen = this.pens[i];
    if (!pen) return;
    if (!pen.pin && owner) { pen.pin = new OwnerPin(this.scene); this.placePin(pen); }
    pen.pin?.set(owner);
  }

  placePin(pen) {
    if (!pen.pin) return;
    const p = plotToWorld(pen.plot, PLOT.penMaxX + 4, 0); // just out in front of the gate
    pen.pin.place(p.x, pen.height + 8, p.z);
  }

  // The dumbbell on the pen's lifting spot, by its level.
  setDumbbell(i, level) {
    const pen = this.pens[i];
    if (!pen || pen.bellLevel === level) return;
    pen.bellLevel = level;
    pen.liftRing?.userData.setColors?.(...liftLightColors(level)); // the light rises in the new dumbbell's colours
    if (pen.bell) this.scene.remove(pen.bell);
    const bell = buildDumbbell(level);
    bell.scale.multiplyScalar(1.5);
    bell.position.set(pen.spot.x, 0.12, pen.spot.z);
    bell.rotation.y = pen.facing + 0.3;
    this.scene.add(bell);
    pen.bell = bell;
  }

  // near: the player's position (or null). A gate opens when they are within GATE_RANGE of it.
  update(dt, time, near) {
    for (const pen of this.pens) pen.pin?.update(time + pen.id);
    for (const s of this.signs) {
      if (s.userData.arrow) bobArrow(s.userData.arrow, time);
      const b = s.userData.button;
      if (b) b.scale.setScalar(1 + Math.sin(time * 5) * 0.05);
    }
    const GATE_RANGE = 12;
    for (const gate of this.gates) {
      const want = near && Math.hypot(near.x - gate.at.x, near.z - gate.at.z) < GATE_RANGE ? 1 : 0;
      gate.open += Math.sign(want - gate.open) * Math.min(Math.abs(want - gate.open), dt * 3.5);
      const ease = gate.open * gate.open * (3 - 2 * gate.open);
      for (const l of gate.leaves) l.leaf.rotation.y = l.turn * ease * (Math.PI / 2) * 0.95;
    }
  }
}
