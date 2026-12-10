// Navy notice boards in a wooden frame on two legs ("Upgrade Pen / Empty plot"), with an optional
// bouncing green arrow above them, and the hanging banner signs of the archways.

import * as THREE from 'three';
import { Voxels } from '../util/bake.js';
import { canvasTexture, drawOutlinedText, FONT_UI } from '../util/canvasText.js';

const FRAME = '#e8973a';
const FRAME_DARK = '#b8682a';

function boardTexture(title, subtitle, button) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#1d2b6b';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = 'rgba(255,255,255,0.05)';
  g.fillRect(0, 0, c.width, c.height / 2);
  drawOutlinedText(g, title, 256, button ? 62 : subtitle ? 100 : 128, { size: 64, font: FONT_UI, weight: 700, fill: '#ffffff', stroke: '#0b1030', strokeWidth: 7 });
  if (subtitle) drawOutlinedText(g, subtitle, 256, button ? 130 : 176, { size: 46, font: FONT_UI, weight: 700, fill: '#b6ff4a', stroke: '#0b1030', strokeWidth: 6 });
  return canvasTexture(c);
}

// A board facing +Z (rotate the group to face elsewhere). width in world units.
// The green button on an upgrade board: "UPGRADE" over the price, or "MAX".
function buttonTexture(text, sub) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 160;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 160);
  grad.addColorStop(0, '#8cff5a'); grad.addColorStop(0.5, '#3fd83a'); grad.addColorStop(1, '#1f9a2a');
  g.fillStyle = '#0d4a14';
  g.beginPath(); g.roundRect(0, 0, 512, 160, 40); g.fill();
  g.fillStyle = grad;
  g.beginPath(); g.roundRect(10, 8, 492, 138, 34); g.fill();
  g.fillStyle = 'rgba(255,255,255,0.28)';
  g.beginPath(); g.roundRect(28, 16, 456, 46, 22); g.fill();
  drawOutlinedText(g, text, 256, sub ? 62 : 80, { size: sub ? 56 : 70, font: FONT_UI, weight: 800, fill: '#ffffff', stroke: '#0d4a14', strokeWidth: 8 });
  if (sub) drawOutlinedText(g, sub, 256, 120, { size: 44, font: FONT_UI, weight: 800, fill: '#fff36a', stroke: '#0d4a14', strokeWidth: 7 });
  return canvasTexture(c);
}

export function makeSignBoard(title, subtitle = '', { width = 6.4, legHeight = 1.6, arrow = true, button = false } = {}) {
  const group = new THREE.Group();
  const h = width / 2;
  const vox = new Voxels();
  vox.box(-width / 2 + 0.5, 0, 0, 0.45, legHeight + 0.4, 0.45, '#cfd6de');   // legs
  vox.box(width / 2 - 0.5, 0, 0, 0.45, legHeight + 0.4, 0.45, '#cfd6de');
  vox.box(0, 0, 0, width * 0.35, 0.25, 1.4, '#e4e9ee');                       // little foot
  vox.box(0, legHeight, -0.12, width + 0.7, h + 0.7, 0.5, FRAME);              // frame
  vox.box(0, legHeight + h + 0.55, -0.12, width + 0.9, 0.3, 0.6, FRAME_DARK);
  group.add(vox.mesh({ flat: true }));

  const material = new THREE.MeshBasicMaterial({ map: boardTexture(title, subtitle, button) });
  const face = new THREE.Mesh(new THREE.PlaneGeometry(width, h), material);
  face.position.set(0, legHeight + 0.35 + h / 2, 0.15);
  group.add(face);
  group.userData.setText = (t, s) => {
    material.map.dispose();
    material.map = boardTexture(t, s, button);
  };

  if (button) {
    // a raised green button on the lower part of the board: click it to upgrade
    const bw = width * 0.62, bh = bw * (160 / 512);
    const bmat = new THREE.MeshBasicMaterial({ map: buttonTexture('UPGRADE', ''), transparent: true });
    const btn = new THREE.Group();
    const back = new THREE.Mesh(new THREE.BoxGeometry(bw * 0.96, bh * 0.9, 0.3), new THREE.MeshLambertMaterial({ color: '#1f9a2a' }));
    const front = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), bmat);
    front.position.z = 0.16;
    btn.add(back, front);
    btn.position.set(0, legHeight + 0.35 + bh / 2 + 0.2, 0.3);
    group.add(btn);
    back.userData.isButton = front.userData.isButton = true;
    group.userData.button = btn;
    group.userData.setButton = (t, sub) => {
      bmat.map.dispose();
      bmat.map = buttonTexture(t, sub);
    };
  }

  if (arrow) {
    const a = makeArrow('#3fe04a');
    a.position.set(0, legHeight + h + 2.6, 0);
    group.add(a);
    group.userData.arrow = a;
  }
  return group;
}

// A fat 3D arrow pointing down, which bobs (call bobArrows each frame).
export function makeArrow(color) {
  const group = new THREE.Group();
  const mat = new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.25 });
  const head = new THREE.Mesh(new THREE.ConeGeometry(1.3, 1.6, 4), mat);
  head.rotation.y = Math.PI / 4;
  head.position.y = 1.6;
  const shaft = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.6, 0.6), mat);
  shaft.position.y = 0.4;
  group.add(head, shaft);
  group.userData.baseY = null;
  return group;
}

export function bobArrow(arrow, time) {
  if (arrow.userData.baseY === null) arrow.userData.baseY = arrow.position.y;
  arrow.position.y = arrow.userData.baseY + Math.sin(time * 3) * 0.35;
}
