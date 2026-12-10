// Stage 2's egg guardian: a giant scorpion built of blocks, as in the reference video. A golden
// armoured body (a broad head-plate and a row of overlapping abdomen plates, each with a darker
// ridge), small black eyes, two big pincers on jointed arms, four jointed legs a side and a long
// segmented tail curled up over its back ending in a bulb and a dark sting.
//
// It scuttles about the far side of the canal, round the temple, the pyramid and the eggs there,
// stopping to wave its pincers. When a player comes over the bridge onto its side it rushes at them
// and, close up, rears and strikes with its tail. It never crosses the canal.

import * as THREE from 'three';
import { canalZ } from '../../shared/gameData.js';
import { V } from '../util/realistic.js';

const GOLD = '#e8a42a', GOLD_D = '#c8841a', JOINT = '#6a3e1c', STING = '#141010';
const RED = '#d8282a', RED_D = '#a81a1e', YELLOW = '#ffd23a', BROWN = '#7a4a22', BLACK = '#1e1616';
// the armour plates, front to back, and the tail's segments: the colours mixed in bands
const PLATES = [RED, GOLD, BLACK, YELLOW, BROWN];
const TAIL = [RED, BLACK, GOLD, RED_D, YELLOW, BROWN];
const mats = new Map();
const mat = (c) => {
  if (!mats.has(c)) mats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.05 }));
  return mats.get(c);
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class Scorpion {
  constructor(scene, zone, avoid = () => false) {
    this.zone = zone;
    this.avoid = avoid;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.body.position.y = 3.4;
    this.root.add(this.body);
    const add = (parent, geo, color, pos = V(), rot = null) => {
      const m = new THREE.Mesh(geo, mat(color));
      m.position.copy(pos);
      if (rot) m.rotation.set(rot.x, rot.y, rot.z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };
    const group = (parent, pos) => { const g = new THREE.Group(); g.position.copy(pos); parent.add(g); return g; };

    // the head-plate and the abdomen plates
    add(this.body, box(5.6, 1.9, 5), GOLD, V(0, 0, 3.2));
    add(this.body, box(4.4, 0.5, 4), RED, V(0, 1.1, 3.0));
    add(this.body, box(2.4, 0.4, 3.4), BLACK, V(0, 1.4, 3.0));
    add(this.body, box(3.6, 1.4, 1.6), BROWN, V(0, -0.1, 6.2));
    for (const s of [-1, 1]) {
      add(this.body, box(0.6, 0.6, 0.6), '#111111', V(s * 0.9, 0.9, 5.8));
      add(this.body, box(0.4, 0.4, 0.4), '#111111', V(s * 1.6, 0.8, 6.3));
    }
    [[5.6, 0.4], [5.4, -1.8], [5.0, -4.0], [4.4, -6.0], [3.6, -7.8]].forEach(([w, z], i) => {
      add(this.body, box(w, 1.7 - i * 0.08, 2.4), PLATES[i], V(0, -0.05, z));
      add(this.body, box(w * 0.7, 0.35, 1.8), i % 2 ? RED : BLACK, V(0, 0.95 - i * 0.04, z));
      for (const sd of [-1, 1]) add(this.body, box(0.5, 0.6, 1.6), YELLOW, V(sd * (w / 2 + 0.1), 0.3, z)); // yellow spots down its sides
    });

    // the pincers: an arm, a forearm, and a claw whose finger opens and shuts
    this.claws = [];
    for (const s of [-1, 1]) {
      const arm = group(this.body, V(s * 2.4, 0.2, 5.4));
      arm.rotation.y = s * 0.55;
      add(arm, box(1.3, 1.1, 4), BROWN, V(0, 0, 2));
      const fore = group(arm, V(0, 0, 4));
      fore.rotation.y = -s * 0.9;
      add(fore, box(1.3, 1.1, 3.6), GOLD, V(0, 0, 1.8));
      const claw = group(fore, V(0, 0, 3.6));
      claw.rotation.y = s * 0.25;
      add(claw, box(2.6, 1.8, 3), RED, V(0, 0, 1.3));
      add(claw, box(2.7, 0.5, 1.2), YELLOW, V(0, 0.7, 0.4));
      add(claw, box(0.9, 0.9, 3), BLACK, V(-s * 0.6, 0, 4.1));       // the fixed finger
      const finger = group(claw, V(s * 0.8, 0, 2.6));
      add(finger, box(0.9, 0.9, 3), RED_D, V(0, 0, 1.4));
      add(finger, box(0.5, 0.5, 0.8), STING, V(0, 0, 3.1));
      this.claws.push({ arm, fore, finger, s });
    }

    // four legs a side: hip (up and out), knee (down to the ground)
    this.legs = [];
    [3.8, 2.2, 0.6, -1.0].forEach((z, i) => {
      for (const s of [-1, 1]) {
        const hip = group(this.body, V(s * 2.6, 0, z));
        hip.rotation.y = s * (0.35 - i * 0.25);
        add(hip, box(3.4, 0.7, 0.7), JOINT, V(s * 1.5, 0.6, 0), V(0, 0, s * 0.42));
        const knee = group(hip, V(s * 3.0, 1.3, 0));
        add(knee, box(0.6, 5.0, 0.6), i % 2 ? GOLD : RED, V(s * 0.75, -2.3, 0), V(0, 0, s * 0.3));
        add(knee, box(0.4, 0.7, 0.4), STING, V(s * 1.45, -4.7, 0));
        this.legs.push({ hip, knee, i, s });
      }
    });

    // the tail: a chain of segments curling up and forward over the back, then the bulb and sting
    this.tail = [];
    let parent = group(this.body, V(0, 0.2, -9));
    const rest = [0.5, 0.6, 0.6, 0.55, 0.5, 0.45];
    rest.forEach((rx, i) => {
      const seg = group(parent, i === 0 ? V() : V(0, 0, -2.4));
      seg.rotation.x = rx;
      const w = 2.2 - i * 0.18;
      add(seg, box(w, w * 0.85, 2.6), TAIL[i], V(0, 0, -1.2));
      add(seg, box(w * 0.6, 0.3, 1.8), i % 2 ? YELLOW : BLACK, V(0, w * 0.45, -1.2));
      seg.userData.rest = rx;
      this.tail.push(seg);
      parent = seg;
    });
    const stinger = group(parent, V(0, 0, -2.4));
    stinger.rotation.x = 0.5;
    add(stinger, box(1.8, 1.8, 2.4), YELLOW, V(0, 0, -1.2));
    add(stinger, box(1.9, 0.6, 1.4), RED, V(0, 0.4, -1.2));
    add(stinger, box(0.8, 0.8, 1.6), STING, V(0, -0.5, -2.8), V(0.6, 0, 0));
    add(stinger, box(0.35, 0.35, 1.2), STING, V(0, -1.3, -3.6), V(1.1, 0, 0));
    this.stinger = stinger;

    this.root.scale.setScalar(1.9);
    scene.add(this.root);

    this.pos = V(-40, 0, -560);
    this.heading = Math.PI;
    this.speed = 0;
    this.phase = 0;
    this.target = this.pickTarget();
    this.wait = 0;
    this.strike = 0;
    this.cooldown = 0;
    this.mode = 'patrol';
  }

  bankZ(x) { return canalZ(this.zone, x) - this.zone.canal.width / 2 - 16; }

  inside(x, z) {
    return Math.abs(x) < 130 && z > this.zone.minZ + 14 && z < this.bankZ(x) && !this.avoid(x, z, 12);
  }

  pickTarget() {
    for (let i = 0; i < 40; i++) {
      const x = (Math.random() * 2 - 1) * 125;
      const z = this.zone.minZ + 20 + Math.random() * (this.bankZ(x) - this.zone.minZ - 20);
      if (this.inside(x, z)) return V(x, 0, z);
    }
    return V(0, 0, this.zone.minZ + 60);
  }

  update(dt, time, player) {
    const p = this.pos;
    let want = 0;
    let goal = this.target;
    const onMySide = player && player.z < canalZ(this.zone, player.x) - this.zone.canal.width / 2 - 2 && player.z > this.zone.minZ - 10;
    const toPlayer = player ? Math.hypot(player.x - p.x, player.z - p.z) : Infinity;
    this.cooldown = Math.max(0, this.cooldown - dt);

    if (this.strike > 0) {
      this.strike -= dt;
    } else if (onMySide && toPlayer < 120) {
      this.mode = 'chase';
      goal = player;
      want = 18;
      if (toPlayer < 20 && this.cooldown <= 0) { this.strike = 1.1; this.cooldown = 2.6; }
      else if (toPlayer < 15) want = 0;
    } else if (this.mode === 'chase') {
      this.mode = 'patrol';
      if (toPlayer < 60) { this.strike = 1.1; this.cooldown = 2.6; }
      this.target = this.pickTarget();
    } else if (this.wait > 0) {
      this.wait -= dt;
    } else {
      want = 7;
      if (Math.hypot(goal.x - p.x, goal.z - p.z) < 6) { this.wait = 1.5 + Math.random() * 3; this.target = this.pickTarget(); want = 0; }
    }

    const desired = Math.atan2(goal.x - p.x, goal.z - p.z);
    const dh = Math.atan2(Math.sin(desired - this.heading), Math.cos(desired - this.heading));
    const rate = this.mode === 'chase' ? 3 : 1.6;
    this.heading += Math.max(-rate * dt, Math.min(rate * dt, dh));
    if (Math.abs(dh) > 1.1) want *= 0.3;
    this.speed += (want - this.speed) * Math.min(1, dt * 4);
    const nx = p.x + Math.sin(this.heading) * this.speed * dt;
    const nz = p.z + Math.cos(this.heading) * this.speed * dt;
    if (this.inside(nx, nz)) { p.x = nx; p.z = nz; }
    else { this.speed *= 0.4; if (this.mode !== 'chase') this.target = this.pickTarget(); }

    this.root.position.set(p.x, 0, p.z);
    this.root.rotation.y = this.heading;
    this.animate(dt, time);
  }

  animate(dt, time) {
    const sp = this.speed;
    const moving = Math.min(1, sp / 5);
    this.phase += dt * (sp * 0.35 + 0.3);
    // legs: alternating sets (1st and 3rd on one side with 2nd and 4th on the other)
    for (const l of this.legs) {
      const ph = (this.phase + ((l.i + (l.s > 0 ? 1 : 0)) % 2) * 0.5) * Math.PI * 2;
      l.hip.rotation.y = l.s * (0.35 - l.i * 0.25) + Math.sin(ph) * 0.35 * moving;
      l.hip.rotation.z = Math.max(0, Math.cos(ph)) * 0.25 * moving * l.s;
    }
    this.body.position.y = 3.4 + Math.abs(Math.sin(this.phase * Math.PI * 2)) * 0.12 * moving;

    // the tail: sways, and on a strike rears back then whips forward
    const st = this.strike > 0 ? 1.1 - this.strike : -1;
    const whip = st >= 0 ? (st < 0.45 ? -0.25 * (st / 0.45) : Math.sin(Math.min(1, (st - 0.45) / 0.25) * Math.PI / 2) * 0.35 * Math.max(0, 1 - (st - 0.7) / 0.4)) : 0;
    this.tail.forEach((seg, i) => {
      seg.rotation.x = seg.userData.rest + Math.sin(time * 1.4 - i * 0.5) * 0.04 + whip;
      seg.rotation.y = Math.sin(time * 0.9 - i * 0.4) * 0.05;
    });
    this.body.rotation.x = st >= 0 ? -0.08 * Math.sin(Math.min(1, st / 0.4) * Math.PI) : 0;

    // the pincers open and shut, faster when it is hunting
    const snap = this.mode === 'chase' ? 6 : 2;
    for (const c of this.claws) {
      c.finger.rotation.y = c.s * (0.15 + 0.35 * Math.max(0, Math.sin(time * snap + c.s)));
      c.arm.rotation.x = Math.sin(time * 1.2 + c.s) * 0.08;
    }
  }
}
