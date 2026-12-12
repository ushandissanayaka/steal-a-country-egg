// The archways across the world: a thick brick beam resting on the two walls, high above the ground.
// The first one (between the plaza and Stage 1 (Europe)) carries a big sign with the giant egg timers
// ("??? Gargantuan Egg · Spawns in 3:54"); the next ones say which zone starts there.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { WORLD } from '../../shared/gameData.js';
import { canvasTexture, drawOutlinedText, measure, FONT_UI, FONT_TITLE, RAINBOW } from '../util/canvasText.js';
import { shade } from '../util/geometry.js';

const BRICK = '#a8524a';
const BEAM_H = 9;
const BEAM_D = 10;
// the beam rests on the walls either side of the opening, its top level with theirs
const SPAN = WORLD.openingHalf + WORLD.wallThickness;

function beam(vox, z, top) {
  const y = top - BEAM_H;
  vox.box(0, y, z, SPAN * 2, BEAM_H, BEAM_D, BRICK);
  vox.box(0, y - 1, z, SPAN * 2, 1, BEAM_D + 1, shade(BRICK, 0.8));
  vox.box(0, top, z, SPAN * 2, 1, BEAM_D + 1, shade(BRICK, 0.85));
  return y;
}

const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function drawTimers(canvas, timers) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.fillStyle = '#9a4842';
  g.fillRect(0, 0, w, h);
  // brick pattern
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < h; y += 24) for (let x = (y / 24) % 2 ? 0 : 24; x < w; x += 48) g.fillRect(x, y, 44, 20);
  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, h / 2 - 3, w, 6);
  timers.forEach((t, i) => {
    const cy = h * (0.25 + 0.5 * i);
    const q = '??? ';
    const qw = measure(q, 70, FONT_TITLE, 400);
    const nameW = measure(t.name, 70, FONT_TITLE, 400) + 2 * t.name.length;
    const start = w / 2 - (qw + nameW) / 2;
    drawOutlinedText(g, q, start, cy - 18, { size: 70, font: FONT_TITLE, weight: 400, fill: ['#ff3f6c', '#ffd21f', '#3fb6ff'], stroke: '#2a0e0a', strokeWidth: 8, align: 'left' });
    drawOutlinedText(g, t.name, start + qw, cy - 18, { size: 70, font: FONT_TITLE, weight: 400, fill: RAINBOW, stroke: '#2a0e0a', strokeWidth: 8, align: 'left', letterSpacing: 2 });
    drawOutlinedText(g, `Spawns in: ${fmt(t.left)}`, w / 2, cy + 44, { size: 38, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#2a0e0a', strokeWidth: 5 });
  });
}

// The first archway, with the timers sign hanging from its middle.
export class EggTimerGate {
  constructor(scene, z, timers) {
    this.timers = timers.map((t) => ({ ...t, left: t.every * (0.25 + Math.random() * 0.6) }));
    const vox = new Voxels();
    // the archway over the way out to the track stands high on two brick towers rising from the wall
    // tops, so even a titan with its rider walks under it easily
    const RAISE = 62;
    const beamY = beam(vox, z, WORLD.wallHeight + RAISE);
    const TW = 16;
    for (const sx of [-1, 1]) {
      const x = sx * (WORLD.openingHalf + WORLD.wallThickness / 2);
      vox.box(x, WORLD.wallHeight, z, TW, RAISE - BEAM_H, BEAM_D + 4, BRICK);
      vox.box(x, WORLD.wallHeight, z, TW + 2, 2, BEAM_D + 6, shade(BRICK, 0.7));                   // foot
      for (let y = WORLD.wallHeight + 8; y < WORLD.wallHeight + RAISE - BEAM_H - 2; y += 9) {
        vox.box(x, y, z, TW + 0.6, 1, BEAM_D + 4.6, shade(BRICK, 0.82));                          // brick courses
      }
      vox.box(x, WORLD.wallHeight + RAISE - BEAM_H - 2, z, TW + 2, 2, BEAM_D + 6, shade(BRICK, 0.7)); // cap under the beam
    }
    // the sign stands on top of the beam, above it: a thick brick panel with a darker frame, on two
    // short brick feet that sit on the beam's top
    const SW = 96, SH = SW * (266 / 1024);
    const beamTop = beamY + BEAM_H + 1;
    const bottom = beamTop + 2.2;
    const top = bottom + SH;
    const depth = BEAM_D + 1.4;
    vox.box(0, bottom - 1.2, z, SW + 3, SH + 2.4, depth, shade(BRICK, 0.75));
    for (const sx of [-1, 1]) vox.box(sx * SW * 0.32, beamTop, z, 6, 1.2, depth - 1, shade(BRICK, 0.65));
    scene.add(vox.mesh({ flat: true }));

    this.canvas = document.createElement('canvas');
    this.canvas.width = 1024;
    this.canvas.height = 266;
    this.texture = canvasTexture(this.canvas);
    const mat = new THREE.MeshBasicMaterial({ map: this.texture });
    for (const side of [1, -1]) {   // readable from both sides
      const face = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), mat);
      face.position.set(0, top - SH / 2, z + side * (depth / 2 + 0.05));
      if (side < 0) face.rotation.y = Math.PI;
      scene.add(face);
    }
    this.lastDrawn = -1;
    this.update(0);
  }

  update(dt) {
    for (const t of this.timers) {
      t.left -= dt;
      if (t.left <= 0) t.left += t.every;
    }
    const key = this.timers.map((t) => Math.floor(t.left)).join(',');
    if (key === this.lastDrawn) return;
    this.lastDrawn = key;
    drawTimers(this.canvas, this.timers);
    this.texture.needsUpdate = true;
  }
}

// A later archway with the zone's name and how strong you should be.
export function buildZoneArch(scene, z, zone) {
  const vox = new Voxels();
  const beamY = beam(vox, z, WORLD.trackWallHeight);
  scene.add(vox.mesh({ flat: true }));
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 160;
  const g = c.getContext('2d');
  drawOutlinedText(g, `ZONE ${zone.id} · ${zone.name.toUpperCase()}`, 512, 56, { size: 72, font: FONT_TITLE, weight: 400, fill: '#ffe11a', stroke: '#2a0e0a', strokeWidth: 8 });
  drawOutlinedText(g, `Recommended: ${zone.strength} Strength`, 512, 124, { size: 40, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#2a0e0a', strokeWidth: 5 });
  const mat = new THREE.MeshBasicMaterial({ map: canvasTexture(c), transparent: true });
  for (const side of [1, -1]) {
    const face = new THREE.Mesh(new THREE.PlaneGeometry(56, 8.75), mat);
    face.position.set(0, beamY + BEAM_H / 2, z + side * (BEAM_D / 2 + 0.6));
    if (side < 0) face.rotation.y = Math.PI;
    scene.add(face);
  }
}

// The red line across the plaza: carry a pet over it and the pet is yours.
export function buildRedLine(scene) {
  const W = WORLD.openingHalf * 2;
  const line = new THREE.Mesh(new THREE.BoxGeometry(W, 0.12, 1.1), new THREE.MeshBasicMaterial({ color: '#ff2a5a' }));
  line.position.set(0, 0.06, WORLD.lineZ);
  scene.add(line);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W, 4), new THREE.MeshBasicMaterial({ color: '#ff2a5a', transparent: true, opacity: 0.18, depthWrite: false }));
  glow.rotation.x = -Math.PI / 2;
  glow.position.set(0, 0.04, WORLD.lineZ);
  scene.add(glow);
  return line;
}
