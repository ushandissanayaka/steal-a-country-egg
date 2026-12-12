// The trail a player wears (from the Trail Shop): a glowing ribbon streaming out behind them as they
// run, in the trail's colours (fading from the first to the last along its length, and out at its
// tail), with a few sparkles. Same shape as AuraFx: new TrailFx(colors), .root (added to the player's
// root), update(dt), dispose(). The ribbon itself lives in the world, so it stays where you ran.

import * as THREE from 'three';

const POINTS = 26;      // how many places along the ribbon
const EVERY = 0.03;     // seconds between them
const LOW = 0.6, HIGH = 3.4;

export class TrailFx {
  constructor(colors) {
    this.root = new THREE.Group();
    this.cols = colors.map((c) => new THREE.Color(c));
    this.pts = [];
    this.t = 0;
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(POINTS * 2 * 3);
    this.col = new Float32Array(POINTS * 2 * 4);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 4));
    const idx = [];
    for (let i = 0; i < POINTS - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setIndex(idx);
    this.mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.mesh.frustumCulled = false;
    this.world = new THREE.Vector3();
  }

  colorAt(f) {
    const n = this.cols.length - 1;
    if (n <= 0) return this.cols[0];
    const x = Math.min(n - 1e-6, f * n), i = Math.floor(x);
    return this.cols[i].clone().lerp(this.cols[i + 1], x - i);
  }

  update(dt) {
    const scene = this.root.parent?.parent;
    if (!scene) return;
    if (this.mesh.parent !== scene) scene.add(this.mesh);
    this.root.getWorldPosition(this.world);
    this.t += dt;
    // a new point every little while; the oldest drop off
    if (this.t >= EVERY || !this.pts.length) {
      this.t = 0;
      this.pts.unshift(this.world.clone());
      if (this.pts.length > POINTS) this.pts.pop();
    } else this.pts[0].copy(this.world);
    const n = this.pts.length;
    for (let i = 0; i < POINTS; i++) {
      const p = this.pts[Math.min(i, n - 1)];
      const f = i / (POINTS - 1);
      const shrink = (HIGH - LOW) * f * 0.35;
      this.pos.set([p.x, p.y + LOW + shrink, p.z, p.x, p.y + HIGH - shrink, p.z], i * 6);
      const c = this.colorAt(f);
      const a = i < n ? (1 - f) * 0.85 : 0;
      this.col.set([c.r, c.g, c.b, a, c.r, c.g, c.b, a], i * 8);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }

  dispose() {
    this.mesh.parent?.remove(this.mesh);
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
    this.root.parent?.remove(this.root);
  }
}
