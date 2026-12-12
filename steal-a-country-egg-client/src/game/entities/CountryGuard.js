// The guard of a stage's egg paddock: a Bloxity character dressed for its country (an alpine outfit
// for Europe, a cowboy for North America, a football kit for South America, a ninja for East Asia) with that country's flag
// floating just above its head. While nobody takes an egg it lies asleep in the paddock, "Z z"
// drifting up from it; when someone rides off with a pet from its stage it jumps up and chases them
// (EggHunt drives it, as it does every guardian: pos, heading, speed, strike, root, animate()), then
// walks home and lies down again.

import * as THREE from 'three';
import { addShopkeeper } from './Shopkeeper.js';
import { WORLD } from '../../shared/gameData.js';

// Each flag drawn on a canvas w x h.
const FLAGS = {
  germany(g, w, h) {
    ['#1a1a1a', '#dd0000', '#ffce00'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (h / 3) * i, w, h / 3 + 1); });
  },
  usa(g, w, h) {
    for (let i = 0; i < 13; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#b22234'; g.fillRect(0, (h / 13) * i, w, h / 13 + 1); }
    const cw = w * 0.4, ch = (h / 13) * 7;
    g.fillStyle = '#3c3b6e';
    g.fillRect(0, 0, cw, ch);
    g.fillStyle = '#ffffff';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 6; c++) {
      g.beginPath();
      g.arc(cw * (c + 0.5 + (r % 2) * 0.25) / 6.3, ch * (r + 0.5) / 5, Math.max(2, w * 0.012), 0, Math.PI * 2);
      g.fill();
    }
  },
  japan(g, w, h) {
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#bc002d';
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.3, 0, Math.PI * 2); g.fill();
  },
  thailand(g, w, h) {
    [['#a51931', 0, 1], ['#f4f5f8', 1, 1], ['#2d2a4a', 2, 2], ['#f4f5f8', 4, 1], ['#a51931', 5, 1]].forEach(([c, y, n]) => {
      g.fillStyle = c; g.fillRect(0, (h / 6) * y, w, (h / 6) * n + 1);
    });
  },
  egypt(g, w, h) {
    ['#ce1126', '#ffffff', '#000000'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (h / 3) * i, w, h / 3 + 1); });
    g.fillStyle = '#c09300';
    g.fillRect(w / 2 - h * 0.08, h / 2 - h * 0.1, h * 0.16, h * 0.2);
    g.beginPath(); g.moveTo(w / 2 - h * 0.15, h / 2 - h * 0.08); g.lineTo(w / 2, h / 2 - h * 0.02); g.lineTo(w / 2 + h * 0.15, h / 2 - h * 0.08); g.lineTo(w / 2, h / 2 + h * 0.1); g.closePath(); g.fill();
  },
  southafrica(g, w, h) {
    g.fillStyle = '#e03c31'; g.fillRect(0, 0, w, h / 2);
    g.fillStyle = '#001489'; g.fillRect(0, h / 2, w, h / 2);
    const Y = (band, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, -band * 0.9); g.lineTo(w * 0.42 - band * 0.4, h / 2 - band / 2); g.lineTo(w, h / 2 - band / 2);
      g.lineTo(w, h / 2 + band / 2); g.lineTo(w * 0.42 - band * 0.4, h / 2 + band / 2); g.lineTo(0, h + band * 0.9);
      g.lineTo(0, h - band * 0.6); g.lineTo(w * 0.33, h / 2); g.lineTo(0, band * 0.6); g.closePath(); g.fill();
    };
    Y(h * 0.34, '#ffffff');
    Y(h * 0.2, '#007749');
    g.fillStyle = '#ffb612';
    g.beginPath(); g.moveTo(0, h * 0.16); g.lineTo(w * 0.3, h / 2); g.lineTo(0, h * 0.84); g.closePath(); g.fill();
    g.fillStyle = '#000000';
    g.beginPath(); g.moveTo(0, h * 0.24); g.lineTo(w * 0.24, h / 2); g.lineTo(0, h * 0.76); g.closePath(); g.fill();
  },
  australia(g, w, h) {
    g.fillStyle = '#012169'; g.fillRect(0, 0, w, h);
    const cw = w / 2, ch = h / 2;
    g.save(); g.beginPath(); g.rect(0, 0, cw, ch); g.clip();
    g.strokeStyle = '#ffffff'; g.lineWidth = ch * 0.2;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(cw, ch); g.moveTo(cw, 0); g.lineTo(0, ch); g.stroke();
    g.strokeStyle = '#c8102e'; g.lineWidth = ch * 0.07;
    g.beginPath(); g.moveTo(0, 0); g.lineTo(cw, ch); g.moveTo(cw, 0); g.lineTo(0, ch); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(cw * 0.4, 0, cw * 0.2, ch); g.fillRect(0, ch * 0.4, cw, ch * 0.2);
    g.fillStyle = '#c8102e'; g.fillRect(cw * 0.45, 0, cw * 0.1, ch); g.fillRect(0, ch * 0.45, cw, ch * 0.1);
    g.restore();
    const star = (x, y, r) => {
      g.beginPath();
      for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      g.closePath(); g.fill();
    };
    g.fillStyle = '#ffffff';
    star(cw / 2, h * 0.76, h * 0.12);
    for (const [x, y, r] of [[0.75, 0.2, 0.06], [0.62, 0.45, 0.06], [0.88, 0.4, 0.06], [0.75, 0.8, 0.06], [0.81, 0.55, 0.035]]) star(w * x, h * y, h * r);
  },
  india(g, w, h) {
    ['#ff9933', '#ffffff', '#138808'].forEach((c, i) => { g.fillStyle = c; g.fillRect(0, (h / 3) * i, w, h / 3 + 1); });
    g.strokeStyle = '#000080'; g.lineWidth = h * 0.025;
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.13, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(a) * h * 0.13, h / 2 + Math.sin(a) * h * 0.13); g.lineWidth = h * 0.008; g.stroke();
    }
  },
  saudiarabia(g, w, h) {
    g.fillStyle = '#006c35'; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineCap = 'round';
    g.lineWidth = h * 0.035;
    for (let i = 0; i < 6; i++) {
      const x = w * (0.25 + i * 0.1);
      g.beginPath(); g.moveTo(x, h * 0.42); g.quadraticCurveTo(x + w * 0.04, h * 0.28, x + w * 0.07, h * 0.4); g.stroke();
    }
    g.beginPath(); g.moveTo(w * 0.22, h * 0.45); g.lineTo(w * 0.8, h * 0.45); g.stroke();
    g.lineWidth = h * 0.03;
    g.beginPath(); g.moveTo(w * 0.25, h * 0.66); g.lineTo(w * 0.72, h * 0.66); g.stroke();
    g.beginPath(); g.moveTo(w * 0.72, h * 0.62); g.lineTo(w * 0.72, h * 0.7); g.stroke();
    g.beginPath(); g.moveTo(w * 0.25, h * 0.66); g.quadraticCurveTo(w * 0.2, h * 0.6, w * 0.24, h * 0.58); g.stroke();
  },
  norway(g, w, h) {
    g.fillStyle = '#ba0c2f'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff'; g.fillRect(w * 0.28, 0, w * 0.18, h); g.fillRect(0, h * 0.37, w, h * 0.26);
    g.fillStyle = '#00205b'; g.fillRect(w * 0.32, 0, w * 0.1, h); g.fillRect(0, h * 0.43, w, h * 0.14);
  },
  brazil(g, w, h) {
    g.fillStyle = '#009c3b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffdf00';
    g.beginPath(); g.moveTo(w * 0.08, h / 2); g.lineTo(w / 2, h * 0.1); g.lineTo(w * 0.92, h / 2); g.lineTo(w / 2, h * 0.9); g.closePath(); g.fill();
    g.fillStyle = '#002776';
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.24, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#ffffff'; g.lineWidth = h * 0.05;
    g.beginPath(); g.arc(w / 2, h * 0.95, h * 0.5, Math.PI * 1.32, Math.PI * 1.68); g.stroke();
  },
};

function sprite(draw, w, h, worldW) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  s.scale.set(worldW, (worldW * h) / w, 1);
  return s;
}

// The flag on a white border with a soft shadow, as a sprite.
function flagSprite(country, worldW) {
  return sprite((g, w, h) => {
    const p = 10;
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(p + 4, p + 6, w - 2 * p, h - 2 * p);
    g.fillStyle = '#ffffff'; g.fillRect(p - 5, p - 5, w - 2 * p + 10, h - 2 * p + 10);
    g.save(); g.translate(p, p);
    (FLAGS[country] || FLAGS.germany)(g, w - 2 * p, h - 2 * p);
    g.restore();
  }, 240, 168, worldW);
}

function zzzSprite(worldW) {
  return sprite((g, w, h) => {
    g.font = '900 64px sans-serif';
    g.lineWidth = 10; g.strokeStyle = '#1a2a4a'; g.fillStyle = '#ffffff';
    for (const [t, x, y, s] of [['Z', 30, 120, 1], ['z', 100, 70, 0.75]]) {
      g.save(); g.translate(x, y); g.scale(s, s);
      g.strokeText(t, 0, 0); g.fillText(t, 0, 0);
      g.restore();
    }
  }, 160, 140, worldW);
}

// a big red "!" over an angry guard's head
function angrySprite(worldW) {
  return sprite((g) => {
    g.font = '900 120px sans-serif';
    g.lineWidth = 14; g.strokeStyle = '#3a0000'; g.fillStyle = '#ff2a1a';
    g.textAlign = 'center';
    g.strokeText('!', 80, 120); g.fillText('!', 80, 120);
  }, 160, 140, worldW);
}

// A comic speech bubble (white, a thick dark outline, a tail pointing down at the speaker) with the
// words in big bold letters, red for a shout. Redrawn for each line.
function drawBubble(c, text) {
  const g = c.getContext('2d'), W = c.width, H = c.height;
  g.clearRect(0, 0, W, H);
  let size = 92;
  g.font = `900 ${size}px "Arial Black", sans-serif`;
  while (g.measureText(text).width > W - 120 && size > 40) { size -= 4; g.font = `900 ${size}px "Arial Black", sans-serif`; }
  const tw = Math.min(W - 60, g.measureText(text).width + 90), bh = size + 70;
  const x = (W - tw) / 2, y = 14, r = 46;
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + tw - r, y); g.quadraticCurveTo(x + tw, y, x + tw, y + r);
  g.lineTo(x + tw, y + bh - r); g.quadraticCurveTo(x + tw, y + bh, x + tw - r, y + bh);
  g.lineTo(W / 2 + 34, y + bh); g.lineTo(W / 2 - 6, H - 8); g.lineTo(W / 2 - 22, y + bh); // the tail
  g.lineTo(x + r, y + bh); g.quadraticCurveTo(x, y + bh, x, y + bh - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath();
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.save(); g.translate(6, 8); g.fill(); g.restore();
  g.fillStyle = '#ffffff'; g.fill();
  g.lineWidth = 12; g.strokeStyle = '#1a1022'; g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = 10; g.strokeStyle = '#4a0000'; g.fillStyle = '#ff2a1a';
  g.strokeText(text, W / 2, y + bh / 2 + 4); g.fillText(text, W / 2, y + bh / 2 + 4);
}

export class CountryGuard {
  // x, z: where it lies; facing: which way its head points while it sleeps (0 = +z).
  constructor(scene, { x, z, facing = 0, country = 'germany', costume = 'alpine', scale = 2 }) {
    this.keeper = addShopkeeper(scene, { x, z, facing, scale, costume });
    this.root = this.keeper.root;
    this.avatar = this.keeper.avatar;
    this.pos = new THREE.Vector3(x, 0, z);
    this.home = this.pos.clone();
    this.restFacing = facing;
    this.heading = facing;
    this.speed = 0;
    this.strike = 0;
    this.hunted = false;
    this.mode = 'rest';
    this.lie = 1; // 1 = lying down, 0 = standing
    this.punched = false;
    this.headTop = 6.5 * WORLD.avatarScale; // in the root's units
    this.flag = flagSprite(country, 2.6);
    this.root.add(this.flag);
    this.zzz = zzzSprite(1.4);
    this.root.add(this.zzz);
    this.t = Math.random() * 10;
    this.pose(0);
  }

  // Shout a line: a speech bubble pops up over its head (and the voice says it, see EggHunt).
  say(text, secs = 2.2) {
    if (!this.bubble) {
      const c = document.createElement('canvas');
      c.width = 1024; c.height = 260;
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, depthTest: false }));
      this.bubble.renderOrder = 20;
      this.bubble.userData.canvas = c;
      this.root.add(this.bubble);
    }
    drawBubble(this.bubble.userData.canvas, text);
    this.bubble.material.map.needsUpdate = true;
    this.bubble.visible = true;
    this.sayT = 0;
    this.sayFor = secs;
  }

  // the bubble pops in with a bounce, wobbles a little, and fades away
  updateBubble(dt) {
    const b = this.bubble;
    if (!b?.visible) return;
    this.sayT += dt;
    const k = this.sayT, pop = k < 0.18 ? 0.4 + 0.75 * (k / 0.18) : 1 + 0.15 * Math.exp(-(k - 0.18) * 9) * Math.cos((k - 0.18) * 30);
    const w = 10 * pop;
    b.scale.set(w, (w * 260) / 1024, 1);
    b.position.set(0, this.headTop + 4.9 + Math.sin(k * 7) * 0.15, 0);
    b.material.rotation = Math.sin(k * 9) * 0.03;
    b.material.opacity = k > this.sayFor - 0.3 ? Math.max(0, (this.sayFor - k) / 0.3) : 1;
    if (k >= this.sayFor) b.visible = false;
  }

  // Woken by a thief: it turns red with rage (a red glow over all of it and a red "!" over its head),
  // grows a little, and stays that way until it walks home. on = false: calm again.
  setAngry(on) {
    if (!!this.angry === !!on) return;
    this.angry = !!on;
    if (!this.redMats) {
      this.redMats = [];
      this.avatar.root.traverse((o) => {
        if (!o.isMesh || !o.material) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        const own = list.map((m) => { const c = m.clone(); if (c.emissive) this.redMats.push({ m: c, e: c.emissive.clone(), k: c.emissiveIntensity ?? 1 }); return c; });
        o.material = Array.isArray(o.material) ? own : own[0];
      });
      this.bang = angrySprite(2.2);
      this.root.add(this.bang);
    }
    for (const r of this.redMats) {
      if (on) { r.m.emissive.set('#ff1a0a'); r.m.emissiveIntensity = 0.55; } else { r.m.emissive.copy(r.e); r.m.emissiveIntensity = r.k; }
    }
    this.bang.visible = !!on;
    this.flag.visible = !on;
    this.rage = on ? 1 : 0;
  }

  // Lying (lie = 1) or standing (0): the body tips over backwards onto the ground, the flag stays
  // just above its head.
  pose(dt) {
    const a = this.avatar.root;
    a.rotation.x = -Math.PI / 2 * this.lie;
    a.position.y = 0.45 * this.lie;
    a.position.z = -0.2 * this.lie;
    this.flag.position.set(0, (this.headTop + 1.6) * (1 - this.lie) + 2.4 * this.lie, -this.headTop * 0.85 * this.lie);
    this.zzz.visible = this.lie > 0.9;
    if (this.zzz.visible) {
      const k = (this.t * 0.5) % 1;
      this.zzz.position.set(0.6, 1.4 + k * 2.2, -this.headTop * 0.85);
      this.zzz.material.opacity = Math.sin(k * Math.PI);
    }
    if (this.bang?.visible) {
      this.bang.position.set(0, this.headTop + 2.2 + Math.abs(Math.sin(this.t * 6)) * 0.5, 0);
      for (const r of this.redMats) r.m.emissiveIntensity = 0.4 + 0.25 * Math.abs(Math.sin(this.t * 5));
    }
    this.updateBubble(dt);
    this.keeper.update(dt);
  }

  // Chasing or walking home (EggHunt calls this): up on its feet, running, punching on a strike.
  animate(dt) {
    this.t += dt;
    this.lie = Math.max(0, this.lie - dt * 4);
    this.avatar.speed = this.speed;
    this.avatar.anim = this.speed > 9 ? 'run' : this.speed > 0.5 ? 'walk' : 'idle';
    if (this.strike > 0.4 && !this.punched) { this.avatar.punch(); this.punched = true; }
    if (this.strike <= 0) this.punched = false;
    this.pose(dt);
  }

  // At home and left alone: it turns back and lies down to sleep again.
  rest(dt) {
    this.t += dt;
    this.mode = 'rest';
    this.speed = 0;
    this.avatar.speed = 0;
    this.avatar.anim = 'idle';
    const dh = Math.atan2(Math.sin(this.restFacing - this.heading), Math.cos(this.restFacing - this.heading));
    this.heading += dh * Math.min(1, dt * 3);
    this.root.rotation.y = this.heading;
    this.lie = Math.min(1, this.lie + dt * 1.5);
    this.pose(dt);
  }
}
