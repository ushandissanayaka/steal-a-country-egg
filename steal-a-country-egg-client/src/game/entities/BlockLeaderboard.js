// The Starting Place's leaderboards, in the toy-brick look of the reference stills: a thick frame
// of studded blocks in the board's colour (green for money, blue for strength) on a studded plinth,
// a big 3D icon standing on top (a stack of cash, or a dumbbell), and a dark slate screen with the
// title, the seconds to the next update, Global / Friends tabs and the top 10 (rank, avatar circle,
// @name, value). Same API as Leaderboard: setRows, setYou, setNext, update, footprint.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { shade } from '../util/geometry.js';
import { canvasTexture, drawOutlinedText, FONT_TITLE, FONT_UI } from '../util/canvasText.js';

const W = 12;    // screen width
const H = 13;    // screen height
const F = 1.3;   // frame thickness
const BASE = 2.4;

function compact(n) {
  if (n >= 1e15) return `${(n / 1e15).toFixed(1)}Qa`;
  if (n >= 1e12) return `${(n / 1e12).toFixed(1)}T`;
  if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${(n / 1e3).toFixed(1)}K`;
  return `${Math.floor(n)}`;
}
const AVATAR = ['#ff6a5a', '#5ab0ff', '#8cff5a', '#ffd23a', '#c87aff', '#ff8ad8', '#5ae8d8', '#ffa83a'];
const hue = (name) => AVATAR[[...String(name)].reduce((a, ch) => a + ch.charCodeAt(0), 0) % AVATAR.length];

function drawBoard(canvas, { title, color, unit }, rows, updatesIn, you) {
  const g = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  g.fillStyle = '#2b3448';
  g.fillRect(0, 0, w, h);
  drawOutlinedText(g, title, w / 2, 52, { size: 54, font: FONT_TITLE, weight: 400, fill: '#ffffff', stroke: '#141a26', strokeWidth: 9 });
  drawOutlinedText(g, updatesIn, w / 2, 98, { size: 28, font: FONT_UI, weight: 800, fill: '#ff4a4a', stroke: '#141a26', strokeWidth: 4 });
  // the tabs: Global (lit in the board's colour) and Friends
  const tab = (x, label, on) => {
    g.fillStyle = on ? color : '#1e2534';
    g.beginPath(); g.roundRect(x - 75, 118, 150, 40, 14); g.fill();
    drawOutlinedText(g, label, x, 139, { size: 26, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#141a26', strokeWidth: 4 });
  };
  tab(w / 2 - 85, 'Global', true);
  tab(w / 2 + 85, 'Friends', false);

  const top = 178, bottom = h - 74, rowH = (bottom - top) / 10;
  const RANK = ['#ffd21f', '#e8eef4', '#ff9a3a'];
  const value = (v) => `${unit === '/s' ? '$' : ''}${compact(v)}${unit}`;
  for (let i = 0; i < 10; i++) {
    const cy = top + i * rowH + rowH / 2;
    const r = rows[i];
    if (r?.me) { g.fillStyle = 'rgba(95,240,74,0.25)'; g.fillRect(16, cy - rowH / 2 + 2, w - 32, rowH - 4); }
    drawOutlinedText(g, `#${i + 1}`, 52, cy, { size: 28, font: FONT_UI, weight: 800, fill: RANK[i] || '#ffffff', stroke: '#141a26', strokeWidth: 4 });
    g.fillStyle = r ? hue(r.name) : '#3a4458';
    g.beginPath(); g.arc(112, cy, 19, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#141a26'; g.lineWidth = 3; g.stroke();
    if (r) drawOutlinedText(g, (r.name || '?').trim().charAt(0).toUpperCase(), 112, cy + 1, { size: 22, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#141a26', strokeWidth: 3 });
    let name = r ? `@${r.name}` : '---';
    if (name.length > 15) name = name.slice(0, 14) + '…';
    drawOutlinedText(g, name, 142, cy, { size: 28, font: FONT_UI, weight: 800, fill: r?.me ? '#b6ff7a' : '#ffffff', stroke: '#141a26', strokeWidth: 4, align: 'left' });
    if (r) drawOutlinedText(g, value(r.value), w - 30, cy, { size: 28, font: FONT_UI, weight: 800, fill: color, stroke: '#141a26', strokeWidth: 4, align: 'right' });
  }
  // your own place at the bottom
  g.fillStyle = 'rgba(255,255,255,0.08)';
  g.fillRect(16, h - 64, w - 32, 48);
  drawOutlinedText(g, `You: ${you?.rank ? `#${you.rank}` : 'unranked'}`, 34, h - 40, { size: 26, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#141a26', strokeWidth: 4, align: 'left' });
  drawOutlinedText(g, value(you?.value || 0), w - 30, h - 40, { size: 26, font: FONT_UI, weight: 800, fill: color, stroke: '#141a26', strokeWidth: 4, align: 'right' });
}

// A chunky stack of green bills held by a yellow band (the money board's icon), in blocks.
function cashStack() {
  const v = new Voxels();
  for (let i = 0; i < 5; i++) {
    v.box(0, i * 0.7, 0, 6.6, 0.62, 3.6, i % 2 ? '#3fd84a' : '#5ae85a');
    v.box(0, i * 0.7 + 0.6, 0, 6.4, 0.06, 3.4, '#2aa83a');
  }
  v.box(0, 3.5, 0, 6.6, 0.4, 3.6, '#7aff6a');
  v.box(0, 3.9, 0, 1.6, 0.25, 0.9, '#2aa83a');           // a "$" mark: a dark patch on the top bill
  v.box(0, -0.05, 0, 1.6, 4.05, 3.75, '#ffd21f');         // the band
  v.box(0, -0.05, 0, 1.7, 0.4, 3.8, '#e8b81a');
  const m = v.mesh({ flat: true });
  m.rotation.set(-0.25, 0.35, 0.12);
  return m;
}

// A dumbbell (the strength board's icon): two big plates and a bar, in blocks.
function dumbbell() {
  const v = new Voxels();
  v.box(0, 1.6, 0, 6, 0.7, 0.7, '#c8d0da');
  for (const s of [-1, 1]) {
    v.box(s * 2.6, 0, 0, 1.1, 3.9, 3.9, '#2f6bff');
    v.box(s * 3.3, 0.5, 0, 0.5, 2.9, 2.9, '#1f4fd0');
    v.box(s * 2.6, 0.2, 2, 0.8, 3.5, 0.06, '#5fa8ff');
  }
  const m = v.mesh({ flat: true });
  m.rotation.set(-0.2, 0.4, 0.15);
  return m;
}

export class BlockLeaderboard {
  // facing: the y rotation (0 = the screen looks towards +Z); icon: 'cash' | 'dumbbell'
  constructor(scene, { x, z, title, color, unit = '', facing = 0, icon = 'cash' }) {
    this.info = { title, color, unit };
    this.root = new THREE.Group();
    this.root.position.set(x, 0, z);
    this.root.rotation.y = facing;
    scene.add(this.root);

    const v = new Voxels();
    const C = color, dark = shade(color, 0.78), light = shade(color, 1.15);
    const OW = W + 2 * F;
    // the plinth: two stepped slabs, studs on top and along the front
    v.box(0, 0, 0, OW + 2, 1.2, 4.4, dark);
    v.box(0, 1.2, -0.3, OW + 1, 1.2, 3.4, C);
    for (let i = 0; i <= 16; i++) {
      const sx = -(OW + 1) / 2 + 0.5 + i * ((OW) / 16);
      v.box(sx, 2.4, 0.9, 0.5, 0.22, 0.5, light);
      v.box(sx, 0.35, 2.2, 0.5, 0.5, 0.2, light);
    }
    // the frame: block columns and beams with studs on their faces
    const y0 = BASE, y1 = BASE + H + 2 * F;
    for (const s of [-1, 1]) v.box(s * (W / 2 + F / 2), y0, -0.4, F, y1 - y0, 1.6, C);
    for (const y of [y0, y1 - F]) v.box(0, y, -0.4, OW, F, 1.6, C);
    for (let y = y0 + 0.5; y < y1 - 0.3; y += 0.9) for (const s of [-1, 1]) v.box(s * (W / 2 + F / 2), y, 0.45, 0.45, 0.45, 0.2, light);
    for (let x = -OW / 2 + 0.5; x <= OW / 2 - 0.4; x += 0.9) for (const y of [y0 + 0.4, y1 - F + 0.4]) v.box(x, y, 0.45, 0.45, 0.45, 0.2, light);
    for (let x = -OW / 2 + 0.5; x <= OW / 2 - 0.4; x += 0.9) v.box(x, y1, -0.4, 0.45, 0.22, 0.45, light); // studs along the top
    v.box(0, y0 + F, -0.6, W, H, 0.6, '#1e2534'); // the screen's back
    this.root.add(v.mesh({ flat: true }));

    const ic = icon === 'dumbbell' ? dumbbell() : cashStack();
    ic.position.set(-1, y1 + 0.6, -0.2);
    this.root.add(ic);
    this.icon = ic;

    this.canvas = document.createElement('canvas');
    this.canvas.width = 600;
    this.canvas.height = 650;
    this.texture = canvasTexture(this.canvas);
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W, H), new THREE.MeshBasicMaterial({ map: this.texture }));
    screen.position.set(0, y0 + F + H / 2, -0.25);
    this.root.add(screen);

    this.rows = [];
    this.nextRefresh = 60;
    this.t = 0;
    this.redraw();
  }

  setRows(rows) { this.rows = rows.slice(0, 10); this.redraw(); }

  setYou(you) {
    const k = `${you?.rank}|${Math.floor(you?.value || 0)}`;
    if (k === this.youKey) return;
    this.youKey = k;
    this.you = you;
    this.redraw();
  }

  setNext(s) { this.nextRefresh = s; this.redraw(); }

  redraw() {
    drawBoard(this.canvas, this.info, this.rows, `${Math.max(0, Math.ceil(this.nextRefresh))}s`, this.you);
    this.texture.needsUpdate = true;
  }

  update(dt) {
    this.t += dt;
    this.icon.position.y = BASE + H + 2 * F + 0.6 + Math.sin(this.t * 1.8) * 0.25; // the icon bobs
    const before = Math.ceil(this.nextRefresh);
    this.nextRefresh -= dt;
    if (this.nextRefresh <= 0) this.nextRefresh = 60;
    if (Math.ceil(this.nextRefresh) !== before) this.redraw();
  }

  footprint() {
    const p = this.root.position;
    const across = W / 2 + F + 1, deep = 2.2;
    const sideways = Math.abs(Math.sin(this.root.rotation.y)) > 0.5;
    const hx = sideways ? deep : across, hz = sideways ? across : deep;
    return { minX: p.x - hx, maxX: p.x + hx, minZ: p.z - hz, maxZ: p.z + hz };
  }
}
