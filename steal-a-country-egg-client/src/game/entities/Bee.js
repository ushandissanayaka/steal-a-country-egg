// Stage 1's giant bee, on the near side of the canal: a huge honeybee built of blocks, like the
// reference video's. A golden thorax, a dark head with big glossy compound eyes, elbowed antennae
// and mandibles, an abdomen of stacked golden and black blocks ending in a sting, six jointed legs
// (the back pair carrying balls of pollen) and four veined, see-through wings with an oily shimmer
// that beat too fast to follow.
//
// It drifts round the field between the archway and the canal, bobbing as it flies; when a player
// comes near it flies over and circles them, watching. It never crosses the canal.

import * as THREE from 'three';
import { canalZ } from '../../shared/gameData.js';
import { V, wingTexture } from '../util/realistic.js';

const BEE_GLSL = /* glsl */ `
  varying vec3 vB;
  varying float vPart;
  float bHash(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
  vec3 beeColor() {
    vec3 p = vB;
    vec3 q = floor(vB * 3.0);
    float part = floor(vPart + 0.5);
    vec3 gold = vec3(0.80, 0.45, 0.04);
    vec3 amber = vec3(0.55, 0.28, 0.03);
    vec3 dark = vec3(0.025, 0.017, 0.01);
    vec3 col;
    if (part < 0.5) {          // thorax: golden fuzz, darker on top
      col = mix(gold, amber, smoothstep(0.3, 1.0, p.y));
    } else if (part < 1.5) {   // head: dark, with golden hair on the face
      col = mix(dark * 2.0, amber, smoothstep(2.4, 2.75, p.z) * 0.6);
    } else if (part < 2.5) {   // abdomen: golden and black bands, darker towards the tip
      col = mix(gold, amber, smoothstep(0.6, 1.3, p.y) * 0.5);
    } else {                   // legs and the black bands
      col = dark * 3.0;
    }
    col *= 0.88 + 0.24 * bHash(q);
    return col;
  }
`;

// The body material: the shader below paints it, in square pixels like the blocks.
function beeMaterial() {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.8 });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = `attribute vec3 aB;\nattribute float aPart;\nvarying vec3 vB;\nvarying float vPart;\n${sh.vertexShader}`
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = aB; vPart = aPart;');
    sh.fragmentShader = `${BEE_GLSL}\n${sh.fragmentShader}`
      .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = beeColor();');
  };
  m.customProgramCacheKey = () => 'bee-blocks';
  return m;
}

const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

export class Bee {
  constructor(scene, zone) {
    this.zone = zone;
    this.root = new THREE.Group();
    this.body = new THREE.Group();
    this.root.add(this.body);
    const parts = [];
    const base = beeMaterial();
    const add = (parent, geo, part, pos = V(), mat = null) => {
      const m = new THREE.Mesh(geo, mat || base);
      m.position.copy(pos);
      m.castShadow = true;
      parent.add(m);
      if (!mat) parts.push({ mesh: m, part });
      return m;
    };
    const group = (parent, pos) => { const g = new THREE.Group(); g.position.copy(pos); parent.add(g); return g; };

    // the thorax: a fuzzy block with a ruff of fuzz round its front
    add(this.body, box(2.2, 2.1, 2.3), 0, V(0, 0, 0.6));
    add(this.body, box(2.5, 1.6, 0.6), 0, V(0, -0.05, 1.55));
    // the head, with big glossy compound eyes, elbowed antennae and mandibles
    this.head = group(this.body, V(0, -0.1, 2.05));
    add(this.head, box(1.7, 1.6, 1.3), 1, V(0, 0, 0.1));
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#1c120a', roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05 });
    for (const s of [-1, 1]) {
      add(this.head, box(0.42, 1.15, 0.95), -1, V(s * 0.9, 0.15, 0.2), eyeMat);
      const ant = group(this.head, V(s * 0.3, 0.75, 0.55));
      add(ant, box(0.16, 1.1, 0.16), 3, V(0, 0.5, 0));
      const tip = group(ant, V(0, 1.0, 0));
      tip.rotation.x = 1.1;
      add(tip, box(0.16, 1.1, 0.16), 3, V(0, 0.5, 0));
      add(this.head, box(0.22, 0.5, 0.22), 3, V(s * 0.3, -0.9, 0.55)); // mandible
    }
    // the abdomen hangs from a narrow waist and pumps as it breathes: stacked blocks, golden and
    // black bands, tapering to the sting
    this.abdomen = group(this.body, V(0, -0.15, -0.4));
    this.abdomen.rotation.x = 0.22;
    [[1.0, 0.95], [2.4, 2.3], [2.8, 2.6], [2.8, 2.6], [2.5, 2.3], [1.9, 1.8], [1.1, 1.0]].forEach(([w, h], i) => {
      add(this.abdomen, box(w, h, 0.72), i % 2 || i === 6 ? 3 : 2, V(0, 0, -0.3 - i * 0.7)); // gold and black bands
    });
    add(this.abdomen, box(0.2, 0.2, 0.8), 3, V(0, 0, -5.1)); // sting

    // legs: three pairs under the thorax, each a chain (hip, knee) so they can dangle and swing
    this.legs = [];
    [[1.2, 0.6], [0.6, 0.0], [0.0, -0.6]].forEach(([z, splay], i) => {
      for (const s of [-1, 1]) {
        const hip = group(this.body, V(s * 0.7, -0.9, z));
        hip.rotation.y = s * splay * 0.4;
        hip.rotation.z = s * 0.6;
        add(hip, box(0.28, 1.2, 0.28), 3, V(0, -0.55, 0));
        const knee = group(hip, V(0, -1.1, 0));
        knee.rotation.z = -s * 0.8;
        add(knee, box(0.22, 1.4, 0.22), 3, V(0, -0.65, 0));
        if (i === 2) add(knee, box(0.6, 0.7, 0.6), -1, V(0, -0.6, 0), new THREE.MeshStandardMaterial({ color: '#f0a21c', roughness: 0.9 })); // pollen
        this.legs.push({ hip, knee, i, s });
      }
    });

    // wings: two pairs, hinged at the top of the thorax
    const wingMat = new THREE.MeshPhysicalMaterial({
      map: wingTexture(), transparent: true, side: THREE.DoubleSide, depthWrite: false,
      roughness: 0.15, iridescence: 1, iridescenceIOR: 1.35, metalness: 0, opacity: 0.95,
    });
    this.wings = [];
    for (const [len, wid, z, fore] of [[4.2, 1.6, 0.95, true], [2.9, 1.05, 0.3, false]]) {
      for (const s of [-1, 1]) {
        const hinge = group(this.body, V(s * 0.6, 1.05, z));
        const g = new THREE.PlaneGeometry(len, wid).rotateX(-Math.PI / 2).translate(len / 2 - 0.1, 0, -wid * 0.2);
        if (s < 0) g.scale(-1, 1, 1);
        const w = new THREE.Mesh(g, wingMat);
        w.renderOrder = 2;
        hinge.add(w);
        hinge.rotation.y = s * (fore ? -0.35 : -0.6);
        this.wings.push({ hinge, s, fore });
      }
    }

    // bake rest positions in bee space for the colours
    this.root.updateMatrixWorld(true);
    for (const { mesh, part } of parts) {
      const P = mesh.geometry.getAttribute('position');
      const aB = new Float32Array(P.count * 3);
      const v = V();
      for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(mesh.matrixWorld); aB.set([v.x, v.y, v.z], i * 3); }
      mesh.geometry.setAttribute('aB', new THREE.BufferAttribute(aB, 3));
      mesh.geometry.setAttribute('aPart', new THREE.BufferAttribute(new Float32Array(P.count).fill(part), 1));
    }

    this.root.scale.setScalar(2.8);
    scene.add(this.root);
    this.pos = V(-40, 14, -110);
    this.vel = V();
    this.heading = 0;
    this.target = this.pickTarget();
    this.time = Math.random() * 10;
  }

  bankZ(x) { return canalZ(this.zone, x) + this.zone.canal.width / 2 + 10; } // the near bank (it stays south of it)

  pickTarget() {
    const x = (Math.random() * 2 - 1) * 120;
    const zMin = this.bankZ(x), zMax = this.zone.maxZ - 25;
    return V(x, 12 + Math.random() * 8, zMin + Math.random() * (zMax - zMin));
  }

  update(dt, time, player) {
    const p = this.pos;
    let goal = this.target;
    let speed = 9;
    let face = null;
    const nearSide = player && player.z > canalZ(this.zone, player.x) + this.zone.canal.width / 2 && player.z < this.zone.maxZ + 5;
    if (nearSide && Math.hypot(player.x - p.x, player.z - p.z) < 55) {
      // circle round the player, a little above head height, watching them
      const a = time * 0.55;
      goal = V(player.x + Math.cos(a) * 16, 13 + Math.sin(time * 1.3) * 1.5, player.z + Math.sin(a) * 16);
      speed = 11;
      face = player;
    } else if (Math.hypot(goal.x - p.x, goal.z - p.z) < 5) {
      this.target = this.pickTarget();
    }
    // keep south of the canal and inside the walls
    goal = goal.clone();
    goal.z = Math.max(goal.z, this.bankZ(goal.x));
    goal.x = Math.max(-135, Math.min(135, goal.x));

    // smooth flight: steer the velocity towards the goal
    const want = goal.clone().sub(p);
    const dist = want.length();
    want.multiplyScalar(dist > 0.01 ? Math.min(speed, dist * 1.5) / dist : 0);
    this.vel.lerp(want, Math.min(1, dt * 1.8));
    p.addScaledVector(this.vel, dt);
    p.y += Math.sin(time * 2.3) * 0.6 * dt * 2; // a gentle bob
    p.z = Math.max(p.z, this.bankZ(p.x) - 2);

    const flat = Math.hypot(this.vel.x, this.vel.z);
    const desired = face ? Math.atan2(face.x - p.x, face.z - p.z) : flat > 0.5 ? Math.atan2(this.vel.x, this.vel.z) : this.heading;
    let dh = Math.atan2(Math.sin(desired - this.heading), Math.cos(desired - this.heading));
    this.heading += dh * Math.min(1, dt * 2.5);

    this.root.position.copy(p);
    this.root.rotation.set(0, this.heading, 0);
    // tilt: nose down when flying forward, bank into turns
    const fwd = this.vel.x * Math.sin(this.heading) + this.vel.z * Math.cos(this.heading);
    this.body.rotation.x += (Math.min(0.35, fwd * 0.03) - this.body.rotation.x) * Math.min(1, dt * 3);
    this.body.rotation.z += (Math.max(-0.4, Math.min(0.4, -dh * 0.6)) - this.body.rotation.z) * Math.min(1, dt * 3);

    this.animate(dt, time);
  }

  animate(dt, time) {
    // the wings beat very fast (a blur); fore and hind wings beat together
    const beat = Math.sin(time * 62);
    for (const w of this.wings) {
      w.hinge.rotation.z = w.s * (beat * 0.85 + 0.25);
      w.hinge.rotation.x = Math.cos(time * 62) * 0.15;
    }
    // the abdomen pumps, the legs dangle and swing, the head turns a little
    this.abdomen.rotation.x = 0.22 + Math.sin(time * 3.1) * 0.06;
    for (const l of this.legs) {
      l.hip.rotation.x = 0.35 + Math.sin(time * 1.9 + l.i + l.s) * 0.12;
      l.knee.rotation.x = 0.3 + Math.sin(time * 2.4 + l.i * 1.3) * 0.15;
    }
    this.head.rotation.y = Math.sin(time * 0.9) * 0.18;
  }
}
