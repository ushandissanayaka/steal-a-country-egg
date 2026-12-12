// The guide arrows that lead the player to their next goal:
//   - a long trail of chunky 3D chevrons, glowing from green to yellow, flowing along the ground from the
//     player towards the goal along a walking route round the walls, fences, stalls and trees (see
//     PathFinder), turning at its corners; the far ones are drawn bigger so the way shows from afar
//   - over the goal: a big bevelled arrow with a dark outline, bouncing and turning, a halo of light
//     behind it and a beam of light down to the goal
//   - on the ground round the goal: a glowing ring with ripples spreading out from it
// set(target) moves them; set(null) hides them.

import * as THREE from 'three';
import { findPath } from '../systems/PathFinder.js';

const TRAIL = 36, GAP = 6;   // up to ~220 units of trail ahead
const C1 = new THREE.Color('#5ff04a'), C2 = new THREE.Color('#ffe14a');

let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}

// a fat chevron "V" pointing along +z, extruded so it has thickness and bevelled edges
function chevronGeometry() {
  const sh = new THREE.Shape();
  sh.moveTo(-1.7, -1.0); sh.lineTo(0, 0.55); sh.lineTo(1.7, -1.0); sh.lineTo(1.7, 0.25); sh.lineTo(0, 1.8); sh.lineTo(-1.7, 0.25); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.28, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.12, bevelSegments: 2 });
  geo.rotateX(-Math.PI / 2);   // lying flat (its tip along -z)…
  geo.rotateY(Math.PI);        // …then turned to point along +z
  return geo;
}

// the big arrow over the goal: shaft and head pointing down, extruded and bevelled
function arrowGeometry(grow = 0) {
  const sh = new THREE.Shape();
  const s = 1 + grow;
  sh.moveTo(-0.7 * s, 2.4 * s); sh.lineTo(0.7 * s, 2.4 * s); sh.lineTo(0.7 * s, 0.4 * s); sh.lineTo(1.6 * s, 0.4 * s);
  sh.lineTo(0, -1.6 * s); sh.lineTo(-1.6 * s, 0.4 * s); sh.lineTo(-0.7 * s, 0.4 * s); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.6 + grow, bevelEnabled: true, bevelThickness: 0.18, bevelSize: 0.16, bevelSegments: 3 });
  geo.translate(0, 0, -(0.6 + grow) / 2);
  return geo;
}

export class GuideArrows {
  constructor(scene) {
    this.scene = scene;
    const tex = glowTexture();
    // the trail
    this.trail = new THREE.Group();
    this.chevrons = [];
    const cgeo = chevronGeometry();
    const outlineMat = new THREE.MeshBasicMaterial({ color: '#16131f', transparent: true, opacity: 0.85 });
    for (let i = 0; i < TRAIL; i++) {
      const col = C1.clone().lerp(C2, i / (TRAIL - 1));
      const m = new THREE.Mesh(cgeo, new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.1, transparent: true }));
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
      glow.rotation.x = -Math.PI / 2;
      glow.position.y = -0.15;
      // a dark outline under it, so it stands out on any ground
      const edge = new THREE.Mesh(cgeo, outlineMat.clone());
      edge.scale.set(1.22, 0.6, 1.22);
      edge.position.set(0, -0.05, -0.12);
      const holder = new THREE.Group();
      holder.add(glow, edge, m);
      this.trail.add(holder);
      this.chevrons.push({ holder, m, glow, edge });
    }
    scene.add(this.trail);

    // the marker over the goal
    this.marker = new THREE.Group();
    this.arrow = new THREE.Group();
    const outline = new THREE.Mesh(arrowGeometry(0.16), new THREE.MeshBasicMaterial({ color: '#16131f', side: THREE.BackSide }));
    const body = new THREE.Mesh(arrowGeometry(), new THREE.MeshStandardMaterial({ color: '#5ff04a', emissive: '#3fd83a', emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.15 }));
    const shine = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.6), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 }));
    shine.position.set(-0.25, 1.4, 0.56);
    this.arrow.add(outline, body, shine);
    this.arrow.scale.setScalar(1.6);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color: '#8cff5a', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.scale.setScalar(9);
    this.halo = halo;
    this.marker.add(halo, this.arrow);
    // the beam of light down to the goal
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 1, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#8cff5a', transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    // the ring and its ripples
    this.ring = new THREE.Mesh(new THREE.RingGeometry(3.0, 4.2, 48), new THREE.MeshBasicMaterial({ color: '#8cff5a', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    this.ring.rotation.x = -Math.PI / 2;
    this.ripples = [0, 0.5].map((phase) => {
      const r = new THREE.Mesh(new THREE.RingGeometry(3.9, 4.3, 48), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      r.rotation.x = -Math.PI / 2;
      r.userData.phase = phase;
      return r;
    });
    scene.add(this.marker, this.beam, this.ring, ...this.ripples);
    for (const o of [this.trail, this.marker, this.beam, this.ring, ...this.ripples]) o.traverse((x) => { x.renderOrder = 4; x.frustumCulled = false; });
    this.target = null;
    this.t = 0;
    this.path = null;   // the walking route: points, and the distance along it to each
    this.planT = 0;
    this.set(null);
  }

  // target: { x, z, y (ground there), h (how high over it the arrow floats), r (ring size) } or null
  set(target) {
    if (!target) this.path = null;
    if (!target || !this.target || Math.hypot(target.x - this.target.x, target.z - this.target.z) > 4) this.stale = true; // a new goal: a new route (as soon as one may be worked out)
    this.target = target;
    const on = !!target;
    for (const o of [this.trail, this.marker, this.beam, this.ring, ...this.ripples]) o.visible = on;
  }

  // the route from (x, z) to the goal, worked out again when the player strays from it (or now and then)
  plan(from, physics) {
    const g = this.target;
    const pts = findPath(physics, from.x, from.z, g.x, g.z);
    const at = [0];
    for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z));
    this.path = { pts, at, gx: g.x, gz: g.z };
    this.planT = 3; // again every few seconds (things move: other players, the night wall), or sooner if you stray
    this.coolT = 0.8; // but never more often than this: a route can take a few ms, and running fast you stray all the time
    this.stale = false;
  }

  // how far along the route the point nearest (x, z) is, and how far (x, z) is from the route
  along(x, z) {
    const { pts, at } = this.path;
    let best = 0, bd = Infinity;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (L * L)));
      const d = Math.hypot(a.x + dx * t - x, a.z + dz * t - z);
      if (d < bd) { bd = d; best = at[i] + L * t; }
    }
    return { s: best, off: bd };
  }

  // the point and the heading at distance s along the route
  pointAt(s) {
    const { pts, at } = this.path;
    let i = 0;
    while (i < pts.length - 2 && at[i + 1] < s) i++;
    const a = pts[i], b = pts[i + 1], L = (at[i + 1] - at[i]) || 1, t = Math.max(0, Math.min(1, (s - at[i]) / L));
    return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: Math.atan2(b.x - a.x, b.z - a.z) };
  }

  update(dt, from, groundAt, physics) {
    this.t += dt;
    const g = this.target;
    if (!g || !from) return;
    const t = this.t, y0 = g.y || 0, h = g.h ?? 10, r = g.r ?? 1;
    // the marker: bouncing (a quick drop and a soft rise), turning, its halo pulsing
    const bounce = Math.abs(Math.sin(t * 2.6));
    const top = y0 + h + bounce * 2.2;
    this.marker.position.set(g.x, top, g.z);
    this.arrow.rotation.y += dt * 1.8;
    this.arrow.scale.setScalar(1.6 * (1 + (1 - bounce) * 0.08));
    this.halo.material.opacity = 0.55 + Math.sin(t * 5) * 0.2;
    // the beam from the ground up to the marker
    const beamH = Math.max(1, top - y0 - 2);
    this.beam.scale.set(r, beamH, r);
    this.beam.position.set(g.x, y0 + beamH / 2, g.z);
    this.beam.material.opacity = 0.16 + Math.sin(t * 3) * 0.06;
    // the ring and the ripples spreading out of it
    this.ring.position.set(g.x, y0 + 0.15, g.z);
    this.ring.scale.setScalar(r * (1 + Math.sin(t * 4) * 0.06));
    this.ring.material.opacity = 0.45 + Math.sin(t * 4) * 0.15;
    for (const rp of this.ripples) {
      const k = (t * 0.8 + rp.userData.phase) % 1;
      rp.position.set(g.x, y0 + 0.12, g.z);
      rp.scale.setScalar(r * (1 + k * 1.2));
      rp.material.opacity = (1 - k) * 0.7;
    }
    // the trail: chevrons flowing from just ahead of the player towards the goal, along the route
    const d = Math.hypot(g.x - from.x, g.z - from.z);
    const near = d < 14;
    this.trail.visible = !near;
    if (near) return;
    this.planT -= dt;
    this.coolT = (this.coolT || 0) - dt;
    let pos = this.path ? this.along(from.x, from.z) : null;
    if (!this.path || (this.coolT <= 0 && (this.stale || this.planT <= 0 || pos.off > 9))) { this.plan(from, physics); pos = this.along(from.x, from.z); }
    const total = this.path.at[this.path.at.length - 1];
    const flow = (t * 1.4) % 1;
    const len = Math.min(TRAIL, Math.floor((total - pos.s - 6) / GAP));
    this.chevrons.forEach((c, i) => {
      const k = i + flow;
      const ahead = 5 + k * GAP;
      c.holder.visible = i < len;
      if (i >= len) return;
      const q = this.pointAt(pos.s + ahead);
      const fade = Math.min(1, k) * Math.min(1, (len - k) / 1.5);
      const wave = Math.sin((k / 8) * Math.PI * 2 - t * 6) * 0.5 + 0.5; // a ripple running along the trail
      const far = 1 + Math.min(1.2, ahead / 120); // the far ones bigger, so they read from afar
      c.holder.position.set(q.x, (groundAt ? groundAt(q.x, q.z) : 0) + 0.3 + wave * 0.45, q.z);
      c.holder.rotation.y = q.yaw;
      c.holder.scale.setScalar(1.55 * far * (0.9 + wave * 0.2));
      c.m.material.opacity = 0.95 * fade;
      c.m.material.emissiveIntensity = 0.45 + wave * 0.45;
      c.glow.material.opacity = 0.55 * fade;
      c.edge.material.opacity = 0.85 * fade;
    });
  }
}
