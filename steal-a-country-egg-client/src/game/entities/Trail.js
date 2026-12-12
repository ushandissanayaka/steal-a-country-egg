// The trail a player wears (from the Trail Shop): a thick, solid band of colour streaming out behind
// them as they run, in the trail's colours (fading from the first to the last along its length),
// tapering and fading out at its tail. It has real thickness (a box-shaped band, not a flat sheet), so
// it looks full from behind, the side or above, and it is sampled by distance, so it never breaks into
// gaps however fast you go. A soft glow around it. Same shape as AuraFx: new TrailFx(colors), .root
// (added to the player's root), update(dt), dispose(). The band lives in the world, so it stays where
// you ran and pulls in behind you when you stop.

import * as THREE from 'three';

const SPACING = 0.6;    // world units between points along the band
const MAXP = 56;        // most points (about 33 units of trail)
const LIFE = 0.75;      // seconds a point lasts: stop running and the trail pulls in behind you
const MID = 2.1;        // height of the band's centre above your feet
const CORE = { w: 0.55, h: 0.95 };   // half width / half height of the solid band at its start
const GLOW = { w: 1.05, h: 1.5 };    // ... of the soft glow round it
const TAPER = 0.85;     // how much thinner the far end gets

function layer(blending, opacity) {
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array(MAXP * 4 * 3);
  const col = new Float32Array(MAXP * 4 * 4);
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
  // four faces (top, sides, bottom) between each ring of four corners and the next
  const idx = [];
  for (let i = 0; i < MAXP - 1; i++) {
    for (let k = 0; k < 4; k++) {
      const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4;
      idx.push(a, c, b, b, c, d);
    }
  }
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide, blending,
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 3;
  return { mesh, pos, col };
}

export class TrailFx {
  // the game camera (set once by Game): the band fades out where it passes close to the lens, so a
  // trail running straight back past the camera never fills the screen
  static camera = null;

  constructor(colors) {
    this.root = new THREE.Group();
    this.cols = colors.map((c) => new THREE.Color(c));
    this.pts = [];           // fixed points, newest first: { p: Vector3, t: seconds }
    this.now = 0;
    this.head = new THREE.Vector3();
    this.side = new THREE.Vector3(1, 0, 0);
    this.core = layer(THREE.NormalBlending, 0.92);
    this.glow = layer(THREE.AdditiveBlending, 0.22);
    this.white = new THREE.Color('#ffffff');
  }

  colorAt(f) {
    const n = this.cols.length - 1;
    if (n <= 0) return this.cols[0].clone();
    const x = Math.min(n - 1e-6, f * n), i = Math.floor(x);
    return this.cols[i].clone().lerp(this.cols[i + 1], x - i);
  }

  update(dt) {
    const scene = this.root.parent?.parent;
    if (!scene) return;
    if (this.core.mesh.parent !== scene) scene.add(this.glow.mesh, this.core.mesh);
    this.now += dt;
    this.root.getWorldPosition(this.head);

    // a teleport (respawn, nightfall): start the band again rather than stretch it across the map
    if (this.pts.length && this.pts[0].p.distanceTo(this.head) > 40) this.pts.length = 0;
    if (!this.pts.length) this.pts.push({ p: this.head.clone(), t: this.now });
    // lay points every SPACING along the way you went, filling in a fast frame so there are no gaps
    for (let guard = 0; guard < 24; guard++) {
      const last = this.pts[0].p, d = last.distanceTo(this.head);
      if (d < SPACING) break;
      const p = last.clone().lerp(this.head, SPACING / d);
      this.pts.unshift({ p, t: this.now });
    }
    while (this.pts.length > MAXP - 1 || (this.pts.length > 1 && this.now - this.pts[this.pts.length - 1].t > LIFE)) this.pts.pop();

    const list = [this.head, ...this.pts.map((x) => x.p)];
    const ages = [0, ...this.pts.map((x) => this.now - x.t)];
    const n = Math.min(list.length, MAXP);
    this.fill(this.core, list, ages, n, CORE, 0);
    this.fill(this.glow, list, ages, n, GLOW, 0);
  }

  // writes one layer's corners and colours; whiten: how much lighter than the trail colour
  fill(L, list, ages, n, size, whiten) {
    const up = MID;
    for (let i = 0; i < MAXP; i++) {
      const j = Math.min(i, n - 1);
      const p = list[j];
      // the band's sideways direction: across the way it runs here
      const a = list[Math.max(0, j - 1)], b = list[Math.min(n - 1, j + 1)];
      const dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz);
      if (l > 1e-4) this.side.set(dz / l, 0, -dx / l);
      const f = n > 1 ? j / (MAXP - 1) : 0;
      const age = Math.min(1, ages[j] / LIFE);
      const k = (1 - f * TAPER) * (1 - age * 0.6);
      const hw = size.w * k, hh = size.h * k;
      const cy = p.y + up;
      const sx = this.side.x * hw, sz = this.side.z * hw;
      L.pos.set([
        p.x + sx, cy + hh, p.z + sz,
        p.x - sx, cy + hh, p.z - sz,
        p.x - sx, cy - hh, p.z - sz,
        p.x + sx, cy - hh, p.z + sz,
      ], i * 12);
      // richer than the shop swatch (pale colours would wash out to white on bright grass)
      const c = this.colorAt(f).offsetHSL(0, 0.25, -0.08).lerp(this.white, whiten);
      // solid most of the way, fading out over the last stretch and as the points age
      const tail = Math.min(1, (1 - f) * 2.2);
      let alpha = i < n ? tail * (1 - age * age) : 0;
      const cam = TrailFx.camera?.position;
      if (cam && alpha > 0) { const dc = Math.hypot(p.x - cam.x, cy - cam.y, p.z - cam.z); alpha *= Math.min(1, Math.max(0, (dc - 5) / 9)); }
      for (let v = 0; v < 4; v++) L.col.set([c.r, c.g, c.b, alpha], (i * 4 + v) * 4);
    }
    const g = L.mesh.geometry;
    g.setDrawRange(0, Math.max(0, n - 1) * 24);
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  }

  dispose() {
    for (const L of [this.core, this.glow]) {
      L.mesh.parent?.remove(L.mesh);
      L.mesh.geometry.dispose();
      L.mesh.material.dispose();
    }
    this.root.parent?.remove(this.root);
  }
}
