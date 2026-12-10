// Stage 7, the Underworld Zone, as in the reference video: a red floor, walls of red and purple with
// a jagged black top, iron chains hanging down them and white skull and ribcage plaques, a canal of
// lava across the start of the zone with a dark purple bridge, and past it dark castles of purple
// stone with red spikes on their towers and glowing windows, a portal gate (a purple frame with
// fangs, great red horns, a skull on top, fire burning on its corners and a swirling portal inside),
// fire braziers on skull pedestals, twisted dead trees and skulls on poles. A giant three-headed lion
// with a burning mane guards the eggs.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { rng, shade } from '../util/geometry.js';
import { Flames, glowSprite } from '../util/realistic.js';
import { canalAndBridge, sheenFor, tileSheet, wallPictures, tileMesh, spotter, Guardian, part, partMat, joint, Geo, V } from '../util/stageKit.js';

const STONE = ['#3a2a8a', '#2e2070', '#4a36a0', '#33257c'];
const SPIKE = '#e8282e';

export const UNDER_PLACES = {
  castles: [[-100, -3060, 1.8], [104, -3320, 1.6], [-106, -3520, 1.5]],
  portal: { x: 90, z: -3030 },
  braziers: [[60, -3010], [120, -3010], [-30, -3120], [30, -3120], [-30, -3400], [30, -3400]],
};

// ------------------------------------------------------------------ props

// A dark castle: a keep and four corner towers of purple stone with battlements, each tower capped
// with a red spike, orange-lit windows, a dark gate, and chains strung between the towers.
function castle(vox, physics, x, z, s, rand) {
  const W = 28 * s, D = 22 * s, KH = 26 * s;
  const stone = () => STONE[Math.floor(rand() * 4)];
  for (let y = 0; y < KH; y += 2.6 * s) vox.box(x, y, z, W, 2.6 * s, D, stone()); // the keep, course by course
  for (let i = 0; i < 6; i++) vox.box(x - W / 2 + (i + 0.5) * (W / 6), KH, z + D / 2 - 0.8 * s, 2.6 * s, 2.6 * s, 1.6 * s, STONE[0]); // battlements
  vox.box(x, 0, z + D / 2 + 0.2, 7 * s, 11 * s, 0.6, '#140c24'); // the gate
  vox.box(x, 11 * s, z + D / 2 + 0.3, 9 * s, 1.4 * s, 0.8, SPIKE);
  for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const tx = x + dx * W / 2, tz = z + dz * D / 2, TH = (36 + rand() * 8) * s;
    vox.box(tx, 0, tz, 9 * s, TH, 9 * s, stone());
    vox.box(tx, TH, tz, 10.4 * s, 1.6 * s, 10.4 * s, STONE[2]);
    // the spike: a red cone of shrinking blocks
    for (let k = 0; k < 6; k++) vox.box(tx, TH + 1.6 * s + k * 2.2 * s, tz, (8 - k * 1.3) * s, 2.2 * s, (8 - k * 1.3) * s, k % 2 ? SPIKE : '#c81a22');
    for (let w = 0; w < 3; w++) vox.box(tx + dx * 4.6 * s, 8 * s + w * 9 * s, tz, 0.5, 2.4 * s, 1.6 * s, '#ff9a1a'); // lit windows
  }
  for (let w = 0; w < 4; w++) vox.box(x - W / 2 + 5 * s + w * 6 * s, 15 * s, z + D / 2 + 0.2, 1.8 * s, 3 * s, 0.5, '#ff9a1a');
  physics.addBox(x - W / 2 - 4.5 * s, x + W / 2 + 4.5 * s, z - D / 2 - 4.5 * s, z + D / 2 + 4.5 * s);
}

// The portal gate: a frame of purple stone with a row of white fangs along its top, a skull between
// two great curved red horns, braziers on its top corners, and a spinning portal in the opening.
function portal(scene, vox, flames, sprites, physics, { x, z }) {
  const W = 26, H = 30, T = 6;
  vox.box(x - W / 2 + T / 2, 0, z, T, H, 8, STONE[0]);
  vox.box(x + W / 2 - T / 2, 0, z, T, H, 8, STONE[0]);
  vox.box(x, H - 7, z, W, 7, 8, STONE[2]);
  vox.box(x, 0, z - 1, W - 2 * T, H - 7, 2, '#1a0c2a');
  for (let i = 0; i < 6; i++) vox.box(x - W / 2 + T + 1.2 + i * 2.4, H - 9, z + 3.2, 1.2, 2.2, 1, '#ffffff'); // fangs
  for (const sd of [-1, 1]) { // horns: rising and curling outward
    for (let k = 0; k < 7; k++) {
      const a = k * 0.32;
      vox.box(x + sd * (W / 2 - 3 + Math.sin(a) * 6), H + Math.cos(a) * 2 + k * 2.2, z, (3 - k * 0.3), 2.6, 3 - k * 0.3, k > 4 ? '#f4f0e6' : '#c81a22');
    }
    vox.box(x + sd * (W / 2 - 1.5), H, z + 2.5, 3, 2.6, 3, '#4a36a0');               // braziers
    flames.add(V(x + sd * (W / 2 - 1.5), H + 2.8, z + 2.5), 3);
    const g = glowSprite('#ff8a2a', 12, 0.6); g.position.set(x + sd * (W / 2 - 1.5), H + 4, z + 2.5); sprites.push(g);
  }
  vox.box(x, H, z + 2, 6, 6, 5, '#f8f6f0');                                          // the skull
  for (const sd of [-1, 1]) vox.box(x + sd * 1.4, H + 2.8, z + 4.6, 1.6, 1.8, 0.5, '#1a1a1a');
  vox.box(x, H + 1.4, z + 4.6, 0.8, 1, 0.5, '#1a1a1a');
  // the portal: a disc with a spinning spiral
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0, '#ffe0ff'); grad.addColorStop(0.3, '#ff4fd8'); grad.addColorStop(0.7, '#a020e0'); grad.addColorStop(1, '#4a0a8a');
  g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = 'rgba(255,200,255,0.55)'; g.lineWidth = 6;
  for (let arm = 0; arm < 3; arm++) {
    g.beginPath();
    for (let k = 0; k < 80; k++) { const a = arm * 2.09 + k * 0.08, r = k * 1.6; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); }
    g.stroke();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const disc = new THREE.Mesh(new THREE.CircleGeometry((W - 2 * T) / 2 - 0.5, 40), new THREE.MeshBasicMaterial({ map: tex }));
  disc.position.set(x, (H - 7) / 2, z + 0.1);
  disc.scale.y = (H - 7) / (W - 2 * T);
  scene.add(disc);
  const pg = glowSprite('#ff4fd8', 30, 0.45); pg.position.set(x, (H - 7) / 2, z + 3); sprites.push(pg);
  physics.addBox(x - W / 2, x + W / 2, z - 4, z + 4);
  return disc;
}

// A brazier: a purple pedestal with a skull on its face, an iron bowl, and fire.
function brazier(vox, flames, sprites, physics, x, z) {
  vox.box(x, 0, z, 4.4, 1, 4.4, STONE[1]);
  vox.box(x, 1, z, 3.2, 6, 3.2, STONE[2]);
  vox.box(x, 3, z + 1.7, 2, 2, 0.4, '#f8f6f0');
  for (const sd of [-1, 1]) vox.box(x + sd * 0.5, 3.9, z + 1.95, 0.5, 0.6, 0.2, '#1a1a1a');
  vox.box(x, 7, z, 4.6, 1.4, 4.6, '#2a2a3a');
  vox.box(x, 8.2, z, 3.6, 0.6, 3.6, '#ff7a1a');
  flames.add(V(x, 8.6, z), 3.4);
  const g = glowSprite('#ff8a2a', 12, 0.6); g.position.set(x, 10, z); sprites.push(g);
  physics.addCircle(x, z, 2.4);
}

function twistedTree(vox, x, z, s, rand) {
  const c = ['#2e1d48', '#3a2860'][Math.floor(rand() * 2)];
  let px = x, pz = z, y = 0;
  for (let k = 0; k < 14; k++) { // a tall trunk that twists as it rises
    vox.box(px, y, pz, (2.6 - k * 0.12) * s, 2.6 * s, (2.6 - k * 0.12) * s, c, { ry: k * 0.4 });
    px += Math.sin(k * 1.3) * 0.5 * s; pz += Math.cos(k * 1.1) * 0.5 * s; y += 2.4 * s;
  }
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rand(), by = y * (0.4 + rand() * 0.55), len = (5 + rand() * 4) * s;
    vox.box(px + Math.cos(a) * len * 0.45, by, pz + Math.sin(a) * len * 0.45, len, 0.8 * s, 0.8 * s, c, { ry: -a, rz: 0.7 });
    vox.box(px + Math.cos(a) * len * 0.9, by + len * 0.5, pz + Math.sin(a) * len * 0.9, 0.6 * s, 1.6 * s, 0.6 * s, '#5a3a90', { ry: -a }); // a thorn
  }
}

function skullPole(vox, x, z, s) {
  vox.box(x, 0, z, 0.8 * s, 9 * s, 0.8 * s, '#3a2a3a');
  vox.box(x, 9 * s, z, 3 * s, 3 * s, 3 * s, '#f8f6f0');
  for (const sd of [-1, 1]) vox.box(x + sd * 0.7 * s, 10.4 * s, z + 1.55 * s, 0.8 * s, 0.9 * s, 0.1, '#d81a1a');
}

// Iron chains hanging down the wall's face from its top.
function chain(vox, side, z, len) {
  const X = 150;
  for (let k = 0; k * 2.4 < len; k++) {
    const y = 46 - k * 2.4;
    if (k % 2) vox.box(side * (X - 1), y - 2.4, z, 0.5, 2.6, 1.6, '#3a4a7a');
    else vox.box(side * (X - 1.2), y - 2.4, z, 1.2, 2.6, 0.5, '#4a5a8a');
  }
}

const UNDER_TILES = () => tileSheet(2, (g, i, S) => {
  g.fillStyle = '#f8f6f0'; g.fillRect(0, 0, S, S);
  g.fillStyle = '#1a1a1a'; g.strokeStyle = '#1a1a1a';
  const cx = S / 2;
  if (i === 0) { // a skull
    g.fillStyle = '#e8e4dc'; g.fillRect(cx - 34, 22, 68, 56); g.fillRect(cx - 24, 78, 48, 24);
    g.fillStyle = '#1a1a1a'; g.fillRect(cx - 24, 42, 16, 16); g.fillRect(cx + 8, 42, 16, 16); g.fillRect(cx - 5, 66, 10, 10);
    for (let t = 0; t < 4; t++) g.fillRect(cx - 18 + t * 11, 90, 3, 12);
  } else { // a ribcage
    g.lineWidth = 6; g.beginPath(); g.moveTo(cx, 16); g.lineTo(cx, S - 16); g.stroke();
    for (let r = 0; r < 5; r++) {
      const y = 28 + r * 17, w = 40 - Math.abs(r - 2) * 4;
      g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx - w, y + 2, cx - w + 6, y + 14); g.stroke();
      g.beginPath(); g.moveTo(cx, y); g.quadraticCurveTo(cx + w, y + 2, cx + w - 6, y + 14); g.stroke();
    }
  }
});

// ------------------------------------------------------------------ the three-headed lion

// A giant beast of blocks, dark blue, with three lion heads side by side on thick necks (pale faces,
// red eyes, open jaws with fangs), a great mane of yellow and orange flame spikes round the heads and
// all along its back, four heavy legs with white claws and a flaming tail. All three heads look about;
// when it attacks it rears and all three lunge and roar.
export class ThreeHeadedLion extends Guardian {
  constructor(scene, zone, avoid) {
    super(scene, zone, { avoid, walk: 8, run: 20, reach: 60, room: 40, attackTime: 1.4, start: { x: -20, z: -3250 } });
    const BLUE = '#2e3a8a', BLUE2 = '#3a4aa8', FACE = '#e8ecf6', FIRE = ['#ffd23a', '#ffa31a', '#ff6a10', '#ffe680'];
    const fire = (i) => ({ emissive: '#ff8a10', emissiveIntensity: 0.5 + (i % 3) * 0.15 });
    const b = this.body;
    part(b, 10, 8, 16, BLUE, V(0, 13, 0));
    part(b, 8, 3, 13, BLUE2, V(0, 9, 0));
    for (let i = 0; i < 12; i++) { // the burning mane along the back
      const h = 3 + (i % 3) * 1.6;
      part(b, 2.2, h, 2.2, FIRE[i % 4], V((i % 2 ? 1 : -1) * 1.8, 17 + h / 2 - 0.5, 6 - i * 1.3), V(-0.4, 0, (i % 2 ? 1 : -1) * 0.3), 0.5, fire(i));
    }
    // two rows of spikes down its back, red and yellow mixed, tallest over the shoulders
    const SPIKES = ['#e8141e', '#ffd23a', '#ff6a10', '#c8101a', '#ffe14a'];
    const spike = (parent, r, h, c, pos, rot) => {
      const m = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), partMat(c, 0.4, { emissive: c, emissiveIntensity: 0.25 }));
      m.position.copy(pos); m.rotation.set(rot.x, rot.y, rot.z); m.castShadow = true;
      parent.add(m);
    };
    for (let i = 0; i < 9; i++) {
      const h = 5 - Math.abs(i - 2) * 0.45;
      for (const sd of [-1, 1]) spike(b, 1.1, h, SPIKES[(i + (sd > 0 ? 1 : 0)) % 5], V(sd * 2.6, 17 + h / 2 - 0.3, 6.5 - i * 1.6), V(-0.35, 0, sd * 0.35));
      spike(b, 0.9, h * 0.8, SPIKES[(i + 2) % 5], V(0, 17 + h * 0.4, 5.8 - i * 1.6), V(-0.35, 0, 0));
    }
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) spike(b, 0.8, 2.6, SPIKES[(i + 1) % 5], V(sd * 5.2, 12 + i * 1.2, 3 - i * 3), V(0, 0, -sd * 1.2)); // and down its flanks
    // three heads
    this.heads = [];
    [-1, 0, 1].forEach((k) => {
      const neck = joint(b, V(k * 4.2, 15, 7));
      neck.rotation.y = k * 0.35;
      neck.rotation.x = -0.35;
      part(neck, 3.6, 3.6, 5, BLUE, V(0, 0, 2));
      const head = joint(neck, V(0, 0.6, 5));
      head.rotation.x = 0.35;
      part(head, 4.6, 4.2, 4.4, FACE, V(0, 0.6, 1.4));
      part(head, 3.2, 2, 2.4, FACE, V(0, -0.3, 4.4));
      part(head, 1.4, 0.9, 0.6, '#2a2a3a', V(0, 0.6, 5.6));                                   // nose
      for (const sd of [-1, 1]) {
        part(head, 1, 1, 0.3, '#d81a1a', V(sd * 1.2, 1.8, 3.65), null, 0.3, { emissive: '#ff1a1a', emissiveIntensity: 0.8 });
        part(head, 1.4, 0.5, 0.4, '#1a1a3a', V(sd * 1.2, 2.6, 3.6), V(0, 0, sd * 0.3));        // brows
        part(head, 1.2, 1.6, 0.8, BLUE, V(sd * 1.8, 3.4, 0));                                    // ears
        part(head, 0.5, 1, 0.5, '#ffffff', V(sd * 1.0, -1.5, 4.8));                              // fangs
      }
      for (let m = 0; m < 10; m++) { // the flaming mane round the face
        const a = (m / 10) * Math.PI * 2;
        part(head, 2, 3 + (m % 2), 1.6, FIRE[m % 4], V(Math.cos(a) * 3.2, 0.8 + Math.sin(a) * 3, -0.6), V(0, 0, a - Math.PI / 2), 0.5, fire(m));
      }
      const jaw = joint(head, V(0, -1, 2.6));
      part(jaw, 3, 0.9, 2.8, FACE, V(0, -0.6, 1.2));
      part(jaw, 2.4, 0.3, 2.2, '#ff6a8a', V(0, -0.05, 1.2));
      for (const sd of [-1, 1]) part(jaw, 0.4, 0.8, 0.4, '#ffffff', V(sd * 0.9, 0.2, 2.2));
      // the fire it breathes: glowing puffs streaming out of the mouth
      const fireG = joint(head, V(0, -0.6, 5.8));
      const puffs = [];
      for (let p = 0; p < 22; p++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: ['#fff2a0', '#ffd23a', '#ffa31a', '#ff6a10', '#ff3a10'][p % 5], transparent: true, opacity: 0.9, depthWrite: false }));
        m.userData = { off: p / 22, sx: (Math.random() - 0.5) * 2, sy: (Math.random() - 0.5) * 2, spin: Math.random() * 6 };
        fireG.add(m); puffs.push(m);
      }
      const glowS = glowSprite('#ff7a1a', 14, 0.6); glowS.position.set(0, 0, 4); fireG.add(glowS);
      this.heads.push({ neck, head, jaw, k, fireG, puffs, glowS });
    });
    // legs
    this.legs = [];
    for (const [z, front] of [[5, true], [-5.5, false]]) {
      for (const sd of [-1, 1]) {
        const hip = joint(b, V(sd * 4, 10.5, z));
        part(hip, 3.4, 5.4, 3.8, BLUE, V(0, -2, 0));
        const knee = joint(hip, V(0, -4.8, 0));
        part(knee, 2.6, 5, 2.8, BLUE2, V(0, -2.4, 0));
        part(knee, 3.4, 1.2, 4, BLUE, V(0, -5, 0.6));
        for (let c = -1; c <= 1; c++) part(knee, 0.6, 0.7, 1, '#ffffff', V(c * 1.1, -5.2, 2.9));
        this.legs.push({ hip, knee, sd, front });
      }
    }
    // a tail ending in a flame
    this.tail = joint(b, V(0, 15, -8));
    this.tail.rotation.x = 0.7;
    part(this.tail, 1.6, 1.6, 7, BLUE, V(0, 0, -3.5));
    for (let f = 0; f < 4; f++) part(this.tail, 1.8, 2.6, 1.8, FIRE[f], V((f % 2 - 0.5) * 1.2, 0.6 + f * 0.6, -7.5 - f * 0.4), V(0.3, 0, f * 0.3), 0.5, fire(f));
    for (let i = 0; i < 4; i++) spike(this.tail, 0.7, 2.4, SPIKES[i % 5], V(0, 1.4, -1 - i * 1.6), V(-0.4, 0, 0)); // spikes on the tail
    this.root.scale.setScalar(2.8); // as tall as the walls
  }

  animate(dt, time, player) {
    const move = Math.min(1, this.speed / 5);
    const ph = this.phase * Math.PI * 2;
    for (const l of this.legs) {
      const w = Math.sin(ph + (l.sd > 0 ? Math.PI : 0) + (l.front ? 0 : Math.PI));
      l.hip.rotation.x = w * 0.45 * move;
      l.knee.rotation.x = Math.max(0, -w) * 0.55 * move;
    }
    const st = this.strike;
    this.body.position.y = Math.abs(Math.sin(ph)) * 0.45 * move + st * 2.5 + Math.sin(time * 1.4) * 0.12;
    this.body.rotation.x = -st * 0.3;
    for (const h of this.heads) {
      // each head looks about on its own; all turn to the player when hunting, and lunge on an attack
      let yaw = Math.sin(time * 0.7 + h.k * 2) * 0.35;
      if (player && this.mode === 'chase') {
        const a = Math.atan2(player.x - this.pos.x, player.z - this.pos.z) - this.heading;
        yaw = Math.max(-0.5, Math.min(0.5, Math.atan2(Math.sin(a), Math.cos(a)))) - h.k * 0.3;
      }
      h.head.rotation.y += (yaw - h.head.rotation.y) * Math.min(1, dt * 4);
      h.neck.rotation.x = -0.35 + st * 0.45 + Math.sin(time * 1.1 + h.k) * 0.05;
      h.jaw.rotation.x = 0.1 + st * 0.7 + (this.mode === 'chase' ? 0.2 : 0) + Math.max(0, Math.sin(time * 2 + h.k * 1.7)) * 0.1;
    }
    this.tail.rotation.y = Math.sin(time * 2) * 0.35;

    // all three heads breathe fire: when it attacks, in bursts while it hunts, and now and then
    const breathing = st > 0 || (this.mode === 'chase' && Math.sin(time * 1.2) > 0) || Math.sin(time * 0.33) > 0.93;
    this.fireAmt = Math.max(0, Math.min(1, (this.fireAmt || 0) + (breathing ? dt * 4 : -dt * 3)));
    for (const h of this.heads) {
      h.fireG.visible = this.fireAmt > 0.01;
      if (!h.fireG.visible) continue;
      h.jaw.rotation.x = Math.max(h.jaw.rotation.x, 0.6 * this.fireAmt);
      for (const p of h.puffs) {
        const u = p.userData;
        const t = (time * 1.7 + u.off + h.k * 0.13 + 1) % 1;
        const spread = 0.5 + t * 5;
        p.position.set(u.sx * spread * 0.6, u.sy * spread * 0.5 + t * 1.5, t * 20);
        p.scale.setScalar((0.8 + t * 4) * this.fireAmt);
        p.rotation.set(u.spin + time * 3, u.spin, time * 2);
        p.material.opacity = Math.min(1, (1 - t) * 1.3) * this.fireAmt;
      }
      h.glowS.material.opacity = 0.6 * this.fireAmt * (0.8 + 0.2 * Math.sin(time * 20 + h.k));
    }
  }
}

// ------------------------------------------------------------------ all of it

export function buildUnderworld(scene, physics, zone) {
  const rand = rng(7771);
  const vox = new Voxels();
  const tiles = new Geo();
  const flames = new Flames();
  const sprites = [];
  const water = canalAndBridge(vox, zone, physics, rand);
  const { castles, portal: PT, braziers } = UNDER_PLACES;

  for (const [x, z, s] of castles) castle(vox, physics, x, z, s, rand);
  const disc = portal(scene, vox, flames, sprites, physics, PT);
  for (const [x, z] of braziers) brazier(vox, flames, sprites, physics, x, z);

  const avoid = (x, z, pad = 0) => water.nearBridge(x, z, pad)
    || castles.some(([cx, cz, s]) => Math.abs(cx - x) < 19 * s + pad && Math.abs(cz - z) < 16 * s + pad)
    || (Math.abs(x - PT.x) < 15 + pad && Math.abs(z - PT.z) < 6 + pad)
    || braziers.some(([bx, bz]) => Math.hypot(bx - x, bz - z) < 3 + pad);
  const spots = spotter(zone, rand, avoid);

  for (const sd of [-1, 1]) {
    for (let z = zone.maxZ - 25; z > zone.minZ + 20; z -= 24 + rand() * 22) chain(vox, sd, z, 14 + rand() * 24);
  }
  for (let i = 0; i < 18; i++) { const p = spots.find(5); if (p) twistedTree(vox, p[0], p[1], 1.3 + rand() * 0.6, rand); }
  for (let i = 0; i < 12; i++) { const p = spots.find(3); if (p) skullPole(vox, p[0], p[1], 1 + rand() * 0.3); }
  for (let i = 0; i < 14; i++) { // scattered bones
    const p = spots.find(2); if (!p) continue;
    vox.box(p[0], 0, p[1], 4, 0.8, 0.8, '#f4f0e6', { ry: rand() * 3 });
  }

  const sheet = UNDER_TILES();
  wallPictures(vox, tiles, sheet, zone, rand, { frame: '#1a1a1a', inner: '#f8f6f0', every: 34 });

  const mesh = vox.mesh({ flat: true });
  scene.add(mesh);
  scene.add(tileMesh(tiles, sheet));
  const fire = flames.mesh();
  scene.add(fire);
  sprites.forEach((sp) => scene.add(sp));
  const sheen = sheenFor(zone, water.rects);
  scene.add(sheen.mesh);
  return {
    avoid,
    inWater: water.inWater,
    update(dt, time) {
      sheen.update(dt);
      fire.userData.update(time);
      disc.rotation.z -= dt * 1.2;
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.8 + 0.2 * Math.sin(time * 4 + i)); });
    },
  };
}
