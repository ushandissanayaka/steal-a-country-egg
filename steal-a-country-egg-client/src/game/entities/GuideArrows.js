// The guide arrows that lead the player to their next goal:
//   - a trail of chunky 3D chevrons, glowing from green to yellow, flowing along the ground from the
//     player towards the goal (each lifts and swells as it passes, with a soft glow under it)
//   - over the goal: a big bevelled arrow with a dark outline, bouncing and turning, a halo of light
//     behind it and a beam of light down to the goal
//   - on the ground round the goal: a glowing ring with ripples spreading out from it
// set(target) moves them; set(null) hides them.

import * as THREE from 'three';

const TRAIL = 8, GAP = 6;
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
    this.set(null);
  }

  // target: { x, z, y (ground there), h (how high over it the arrow floats), r (ring size) } or null
  set(target) {
    this.target = target;
    const on = !!target;
    for (const o of [this.trail, this.marker, this.beam, this.ring, ...this.ripples]) o.visible = on;
  }

  update(dt, from, groundAt) {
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
    // the trail: chevrons flowing from just ahead of the player towards the goal
    const dx = g.x - from.x, dz = g.z - from.z, d = Math.hypot(dx, dz);
    const near = d < 14;
    this.trail.visible = !near;
    if (near) return;
    const ux = dx / d, uz = dz / d, yaw = Math.atan2(ux, uz);
    const flow = (t * 1.4) % 1;
    const len = Math.min(TRAIL, Math.floor((d - 6) / GAP));
    this.chevrons.forEach((c, i) => {
      const k = i + flow;
      const dist = 5 + k * GAP;
      c.holder.visible = i < len;
      const x = from.x + ux * dist, z = from.z + uz * dist;
      const fade = Math.min(1, k) * Math.min(1, (len - k) / 1.5);
      const wave = Math.sin((k / TRAIL) * Math.PI * 2 - t * 6) * 0.5 + 0.5; // a ripple running along the trail
      c.holder.position.set(x, (groundAt ? groundAt(x, z) : 0) + 0.3 + wave * 0.45, z);
      c.holder.rotation.y = yaw;
      c.holder.scale.setScalar(1.55 * (0.9 + wave * 0.2));
      c.m.material.opacity = 0.95 * fade;
      c.m.material.emissiveIntensity = 0.45 + wave * 0.45;
      c.glow.material.opacity = 0.55 * fade;
      c.edge.material.opacity = 0.85 * fade;
    });
  }
}
