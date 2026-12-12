// The 7 frames (pens) in the Starting Place, one per player, placed like Grow and Steal an Egg's plots
// (five along the back wall facing the track, one by each side wall facing the middle) and looking
// like the reference video's: a wooden fence with an opening at the front, navy flags at the front
// corners and an "Upgrade Frame" board at the gate. Pets you bring home stand inside the pen.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { PLOTS, PLOT, PLOT_SCALE, plotToWorld } from '../../shared/gameData.js';
import { makeSignBoard, bobArrow } from './Signs.js';
import { makeTextPlane } from '../util/canvasText.js';
import { OwnerPin } from './OwnerPin.js';
import { Treadmill } from './Treadmill.js';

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
  // upgrade 1: gold and white
  { steps: 2, fade: ['#7a4e00', '#a87408', '#d4a017', '#f0c030', '#ffd84a', '#ffeaa0', '#ffffff'], cap: '#ffffff', flag: '#d4a017', base: ['#ffd23a', '#ffffff', '#e0a81a', '#fff4c8', '#c8901a', '#ffffff'] },
  // upgrade 2: dark blue, black and white
  { steps: 4, fade: ['#05070f', '#0a1230', '#0f1f5a', '#14307f', '#1c44a8', '#7a90c8', '#ffffff'], cap: '#ffffff', flag: '#0f1f5a', base: ['#0f1f5a', '#ffffff', '#08080e', '#1c44a8', '#f0f0f0', '#14307f'] },
  // upgrade 3: purple, white and black
  { steps: 6, fade: ['#0a0610', '#2a0a4a', '#4a1580', '#6a20b0', '#8a3ad8', '#c8a0f0', '#ffffff'], cap: '#ffffff', flag: '#6a20b0', base: ['#6a20b0', '#ffffff', '#0a0610', '#8a3ad8', '#f4ecff', '#4a1580'] },
  // upgrade 4: red, black and white
  { steps: 8, fade: ['#0c0505', '#3a0808', '#7a0f0f', '#b01818', '#e02424', '#f08a8a', '#ffffff'], cap: '#ffffff', flag: '#b01818', base: ['#c81e1e', '#ffffff', '#0c0505', '#e02424', '#f4f4f4', '#7a0f0f'] },
  // upgrade 5: green, white and black
  { steps: 10, fade: ['#040a05', '#0a3a14', '#0f6a24', '#16983a', '#22c24e', '#a0eab4', '#ffffff'], cap: '#ffffff', flag: '#16983a', base: ['#16983a', '#ffffff', '#040a05', '#22c24e', '#f0fff4', '#0f6a24'] },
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
  const posts = [];
  const post = (p) => {
    posts.push(p);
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
  return posts; // where every post stands (lanterns go on top of some)
}

// The pen's outline in plot units, from one side of the gate round the back to the other, with
// each corner rounded off in a quarter circle of radius r.
function penOutline(x0, x1, hz, g, r) {
  const pts = [{ x: x1, z: -g }];
  const arc = (cx, cz, from, to) => {
    if (r <= 0) { pts.push({ x: cx, z: cz }); return; } // a square corner: just the corner point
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
    const vox = new Voxels();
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
      // the treadmill's own upgrade board, on the other side of the gate
      const millSign = makeSignBoard('Upgrade Treadmill', 'Empty plot', { width: 8, button: true });
      const ms = W(PLOT.penSign.x, -PLOT.penSign.z);
      millSign.position.set(ms.x, 0, ms.z);
      millSign.rotation.y = facing;
      scene.add(millSign);
      millSign.userData.upgrade = { kind: 'mill', pen: i };
      this.signs.push(millSign);

      // the owner's name, painted on the floor in the middle of the pen (empty until claimed)
      const mid = W((x0 + x1) / 2, 0);
      const label = makeTextPlane([{ text: 'Empty Frame', size: 64, fill: '#ffffff', stroke: 'rgba(0,0,0,0.35)' }], 5);
      label.rotation.order = 'YXZ';
      label.rotation.set(-Math.PI / 2, facing + Math.PI, 0); // lying flat, read from the gate
      label.position.set(mid.x, 0.08, mid.z);
      scene.add(label);

      const pen = { id: i, plot, facing, label, penSign, millSign, spawn: W(PLOT.spawn.x, PLOT.spawn.z), level: 0, height: 0, frame: null, phys: [] };
      pen.mill = new Treadmill(scene, physics, plot);
      pen.mill.setLevel(1);
      this.pens.push(pen);
      this.setLevel(i, 1);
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
    const posts = fencePath(vox, rec, penOutline(x0, x1, hz, g, PLOT.cornerRadius).map((p) => W(p.x, p.z)), H, theme);
    flag(vox, W(x1, -hz + PLOT.cornerRadius), H, theme.flag);
    flag(vox, W(x1, hz - PLOT.cornerRadius), H, theme.flag);
    // lanterns on top of the fence's own posts (none stand inside the frame): 4 more with every level,
    // glowing in its colours, spread evenly round the fence
    const glow = new Voxels();
    const lanterns = Math.min(posts.length, (level - 1) * 4);
    if (lanterns > 0) {
      // the lanterns glow in the level's bright colours (never its black)
      const bright = theme.base.filter((c) => new THREE.Color(c).getHSL({}).l > 0.3);
      const lamp = bright.length ? bright : ['#ffd23a'];
      const top = H + POST_H + 0.45;
      for (let k = 0; k < lanterns; k++) {
        const p = posts[Math.floor(((k + 0.5) / lanterns) * posts.length)];
        vox.box(p.x, top, p.z, 1.3, 0.3, 1.3, '#2a2a34');
        glow.box(p.x, top + 0.3, p.z, 1.0, 1.3, 1.0, lamp[k % lamp.length]);
        vox.box(p.x, top + 1.6, p.z, 1.4, 0.3, 1.4, '#2a2a34');
        vox.box(p.x, top + 1.9, p.z, 0.35, 0.4, 0.35, '#ffd23a');
      }
    }
    group.add(vox.mesh({ flat: true }));
    if (lanterns > 0) group.add(glow.mesh({ flat: true, castShadow: false, material: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }) }));

    // no gate: the way in stays open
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

  // near: the player's position (or null).
  update(dt, time, near) {
    for (const pen of this.pens) pen.pin?.update(time + pen.id);
    for (const s of this.signs) {
      if (s.userData.arrow) bobArrow(s.userData.arrow, time);
      const b = s.userData.button;
      if (b) b.scale.setScalar(1 + Math.sin(time * 5) * 0.05);
    }
    // the treadmills: yours runs while you train on it; far ones rest their smoke and lightning
    for (const pen of this.pens) {
      const m = pen.mill;
      if (!m) continue;
      const run = this.millRun && this.millRun.pen === pen.id ? this.millRun : null;
      const close = !near || Math.hypot(near.x - m.center.x, near.z - m.center.z) < 280;
      m.update(dt, !!run?.running, run?.mult || 1, close, this.fx ?? 1);
    }
  }
}
