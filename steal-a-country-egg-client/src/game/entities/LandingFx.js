// A burst of magic where the player lands after a jump: a glowing ring sweeps out over the ground,
// a soft flash, and sparkles (purple, cyan, gold, pink) scatter outwards and drift up as they fade.
// A small pool is reused, so landing again and again never builds new meshes.

import * as THREE from 'three';

const POOL = 4;
const SPARKS = 34;
const LIFE = 0.9;
const COLORS = ['#b45cff', '#2fd8ff', '#ffd23a', '#ff5ac8', '#7a5cff'].map((c) => new THREE.Color(c));

function sparkTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,0.85)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  // a little four-point star across the glow
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.fillRect(30, 4, 4, 56);
  g.fillRect(4, 30, 56, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function ringTexture() {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 8;
  const g = c.getContext('2d');
  // across the ring's width (u): clear inside, bright rim, soft tail outside
  const l = g.createLinearGradient(0, 0, 256, 0);
  l.addColorStop(0, 'rgba(255,255,255,0)');
  l.addColorStop(0.7, 'rgba(255,255,255,0.35)');
  l.addColorStop(0.88, 'rgba(255,255,255,1)');
  l.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = l;
  g.fillRect(0, 0, 256, 8);
  return new THREE.CanvasTexture(c);
}

export class LandingFx {
  constructor(scene) {
    this.scene = scene;
    this.bursts = [];
    const spark = sparkTexture(), ringTex = ringTexture();
    const ringGeo = new THREE.RingGeometry(0.15, 1, 64, 1);
    // map the texture across the ring's width instead of across the square
    const uv = ringGeo.attributes.uv, pos = ringGeo.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, Math.hypot(pos.getX(i), pos.getY(i)), 0.5);
    ringGeo.rotateX(-Math.PI / 2);
    const flashGeo = new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2);
    for (let b = 0; b < POOL; b++) {
      const group = new THREE.Group();
      group.visible = false;
      const ringMat = new THREE.MeshBasicMaterial({ map: ringTex, color: '#a24bff', transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      const ring2 = new THREE.Mesh(ringGeo, ringMat.clone());
      ring2.material.color.set('#22d4ff');
      const flashMat = new THREE.MeshBasicMaterial({ map: spark, color: '#d9a8ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
      const flash = new THREE.Mesh(flashGeo, flashMat);
      ring.position.y = 0.12; ring2.position.y = 0.14; flash.position.y = 0.1;
      ring.renderOrder = ring2.renderOrder = flash.renderOrder = 5;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3));
      const col = new Float32Array(SPARKS * 3);
      for (let i = 0; i < SPARKS; i++) COLORS[i % COLORS.length].toArray(col, i * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: spark, size: 2, vertexColors: true, transparent: true, alphaTest: 0.02, depthWrite: false, sizeAttenuation: true }));
      pts.frustumCulled = false;
      pts.renderOrder = 6;
      group.add(ring, ring2, flash, pts);
      scene.add(group);
      this.bursts.push({ group, ring, ring2, flash, pts, t: LIFE, power: 1, vel: new Float32Array(SPARKS * 3), base: new Float32Array(SPARKS * 3) });
    }
  }

  // power: 0..1, how hard the landing was (a bigger fall, a bigger burst)
  spawn(x, y, z, power = 1) {
    const b = this.bursts.reduce((a, c) => (c.t > a.t ? c : a));
    b.t = 0;
    b.power = 0.6 + 0.4 * Math.min(1, power);
    b.group.position.set(x, y, z);
    b.group.visible = true;
    const p = b.pts.geometry.attributes.position.array;
    for (let i = 0; i < SPARKS; i++) {
      const a = (i / SPARKS) * Math.PI * 2 + Math.random() * 0.4;
      const r = 0.6 + Math.random() * 0.8;
      p[i * 3] = Math.cos(a) * r; p[i * 3 + 1] = 0.3 + Math.random() * 0.6; p[i * 3 + 2] = Math.sin(a) * r;
      const s = (9 + Math.random() * 9) * b.power;
      b.vel[i * 3] = Math.cos(a) * s; b.vel[i * 3 + 1] = (4 + Math.random() * 9) * b.power; b.vel[i * 3 + 2] = Math.sin(a) * s;
    }
    b.pts.geometry.attributes.position.needsUpdate = true;
  }

  update(dt) {
    for (const b of this.bursts) {
      if (b.t >= LIFE) continue;
      b.t += dt;
      if (b.t >= LIFE) { b.group.visible = false; continue; }
      const k = b.t / LIFE, out = 1 - Math.pow(1 - k, 3); // eases out
      const R = (2.5 + 11 * out) * b.power;
      b.ring.scale.setScalar(R);
      b.ring2.scale.setScalar(R * 0.72);
      b.ring.material.opacity = (1 - k) * 0.95;
      b.ring2.material.opacity = (1 - k) * 0.7;
      b.flash.scale.setScalar((1.5 + 3 * out) * b.power);
      b.flash.material.opacity = Math.max(0, 1 - k * 2.2) * 0.8;
      const p = b.pts.geometry.attributes.position.array, v = b.vel;
      const drag = Math.exp(-dt * 3.2);
      for (let i = 0; i < SPARKS; i++) {
        v[i * 3] *= drag; v[i * 3 + 2] *= drag; v[i * 3 + 1] = v[i * 3 + 1] * drag + dt * 2.5; // they float up
        p[i * 3] += v[i * 3] * dt; p[i * 3 + 1] += v[i * 3 + 1] * dt; p[i * 3 + 2] += v[i * 3 + 2] * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = k < 0.6 ? 1 : 1 - (k - 0.6) / 0.4;
      b.pts.material.size = 2 * (1 - k * 0.45) * b.power;
    }
  }
}
