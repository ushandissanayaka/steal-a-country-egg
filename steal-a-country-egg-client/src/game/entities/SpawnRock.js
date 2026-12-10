// The spawn rock in the middle of the Starting Place: a great block of weathered blue-grey stone,
// laid in courses of uneven blocks with moss along its top, with a giant carved stone face on each of
// its four sides (the same face as Stage 1's, but bigger: heavy brow, glowing amber eyes, broad nose,
// thick lips, ear spools and a crowned headdress band) and the golden spawn ring on its flat top.
// It is low enough to jump back up onto.

import * as THREE from 'three';
import { rng } from '../util/geometry.js';
import { V, C, Geo, UNIT_BOX, place, stoneTextures, glowSprite } from '../util/realistic.js';

// low enough to jump up onto (a jump reaches about 6.5)
export const ROCK = { half: 12, height: 5.4, faceScale: 0.5 };

const STONES = ['#a9bcc6', '#9cb1bd', '#b5c5cc', '#93a8b3', '#a3b4b8', '#8ea3ad'];
const MOSS = ['#6f8f3a', '#5f8232', '#7d9a42'];
function stoneColor(rand, mossy = 0) {
  const c = C(STONES[Math.floor(rand() * STONES.length)]).multiplyScalar(0.92 + rand() * 0.14);
  if (mossy > 0 && rand() < mossy) c.lerp(C(MOSS[Math.floor(rand() * MOSS.length)]), 0.55 + rand() * 0.3);
  return c;
}

// The four sides: n points out of the side, r runs along it (left to right as you face it).
const SIDES = [
  { n: V(0, 0, 1), r: V(1, 0, 0), ry: 0 },
  { n: V(1, 0, 0), r: V(0, 0, -1), ry: Math.PI / 2 },
  { n: V(0, 0, -1), r: V(-1, 0, 0), ry: Math.PI },
  { n: V(-1, 0, 0), r: V(0, 0, 1), ry: -Math.PI / 2 },
];

export function buildSpawnRock(scene, physics, { x, z }) {
  const rand = rng(4040);
  const g = new Geo(), glow = new Geo();
  const sprites = [];
  const { half: R, height: H, faceScale: s } = ROCK;
  const off = () => [rand() * 10, rand() * 10];
  const center = V(x, 0, z);

  // the block: a core, then courses of uneven stone blocks round all four sides, mossy at the top
  g.add(UNIT_BOX, place(V(x, H / 2, z), V(R * 2 - 0.6, H, R * 2 - 0.6)), () => C('#6d7f88'), 7);
  const course = 1.4;
  const rows = Math.round(H / course);
  for (let row = 0; row < rows; row++) {
    const y = row * (H / rows), ch = H / rows;
    const mossy = row === rows - 1 ? 0.5 : row === 0 ? 0.3 : 0.05;
    for (const sd of SIDES) {
      let u = -R - (row % 2 ? 1.6 : 0);
      while (u < R) {
        const len = Math.min(R - u, 3 + rand() * 3.4);
        const u0 = Math.max(u, -R), L = Math.min(u + len, R) - u0;
        if (L > 0.4) {
          const out = rand() * 0.25;
          const c = center.clone().addScaledVector(sd.r, u0 + L / 2).addScaledVector(sd.n, R - 0.6 + out / 2);
          const size = Math.abs(sd.n.x) ? V(1.3 + out, ch - 0.08, L - 0.1) : V(L - 0.1, ch - 0.08, 1.3 + out);
          g.add(UNIT_BOX, place(c.setY(y + ch / 2), size), () => stoneColor(rand, mossy), 7, off());
        }
        u += len;
      }
    }
  }
  // flagstones over the top
  for (let i = -R + 0.4; i < R - 0.4; i += 2.6) {
    for (let k = -R + 0.4; k < R - 0.4; k += 2.6) {
      const w = Math.min(2.5, R - 0.4 - i), d = Math.min(2.5, R - 0.4 - k);
      const edge = Math.abs(i) > R - 5 || Math.abs(k) > R - 5;
      g.add(UNIT_BOX, place(V(x + i + w / 2, H + 0.1, z + k + d / 2), V(w - 0.1, 0.25, d - 0.1)), () => stoneColor(rand, edge ? 0.45 : 0.08), 7, off());
    }
  }
  physics.addSurface(x - R, x + R, z - R, z + R, H);

  // a giant stone face on each side
  for (const sd of SIDES) {
    // ly / lz are in the Stage 1 face's own units: the head runs from ly 2.2 to 12.2 and its front
    // is at lz 3.8; here the front of the head stands out from the block's side
    const at = (lx, ly, lz) => center.clone()
      .addScaledVector(sd.r, lx * s).setY((ly - 2.2) * s + 0.6)
      .addScaledVector(sd.n, R + (lz - 2.3) * s);
    const put = (lx, ly, lz, w, h, d, color, rx = 0, target = g) =>
      target.add(UNIT_BOX, place(at(lx, ly, lz), V(w * s, h * s, d * s), rx, sd.ry, 0), () => color, 7, off());
    const stone = () => stoneColor(rand, 0.08).lerp(C('#dce6ea'), 0.35);
    put(0, 7.2, 3.0, 9.8, 10.4, 1.0, C('#c2d0d6'));                // the face's slab, lighter than the block
    put(0, 12.3, 3.4, 10.2, 2, 1.2, stoneColor(rand, 0.3));       // headdress band
    put(0, 12.3, 4.05, 9.8, 0.45, 0.2, C('#c3cfd3'));              // carved line on it
    for (let k = -2; k <= 2; k++) put(k * 2, 13.9, 3.4, 1.5, 1.3 + (k % 2 === 0 ? 0.7 : 0), 1.2, stoneColor(rand, 0.4)); // crown
    for (const e of [-1, 1]) {
      put(e * 5.2, 8, 3.3, 1.4, 4.5, 1.2, stone());                 // ear flaps
      put(e * 5.2, 8, 4.0, 1.8, 1.8, 0.5, C('#c0ccd1'));            // ear spools
      put(e * 2.1, 9.7, 3.75, 3.2, 1.2, 1.3, stone());              // the brow over each eye
      put(e * 2.1, 8.5, 3.72, 2.6, 1.3, 0.6, C('#2a2624'));         // eye socket
      put(e * 2.1, 8.5, 3.95, 1.6, 0.9, 0.5, C('#bfcbd0'));         // the eyeball
      put(e * 2.1, 8.5, 4.22, 0.55, 0.55, 0.12, C('#ffb347'), 0, glow); // a glowing pupil
      put(e * 3.2, 5.6, 3.5, 2, 2.6, 0.8, stone());                 // cheeks
      const sp = glowSprite('#ffb347', 3.4 * s, 0.6);
      sp.position.copy(at(e * 2.1, 8.5, 4.7));
      sprites.push(sp);
    }
    put(0, 6.7, 4.2, 2.3, 3.4, 1.4, stone(), -0.12);               // nose
    put(0, 5.15, 4.6, 3, 0.9, 0.7, stone());                        // its base
    for (const e of [-1, 1]) put(e * 0.75, 5.1, 4.92, 0.5, 0.4, 0.2, C('#2a2624')); // nostrils
    put(0, 4.1, 4.05, 4.8, 0.9, 1.2, stone());                      // upper lip
    put(0, 3.45, 4.0, 3.8, 0.35, 1.0, C('#262220'));                // the mouth
    put(0, 2.9, 3.95, 4.4, 0.85, 1.1, stone());                     // lower lip
    // keep players from walking into the face
    const fA = center.clone().addScaledVector(sd.r, -6.2 * s).addScaledVector(sd.n, R);
    const fB = center.clone().addScaledVector(sd.r, 6.2 * s).addScaledVector(sd.n, R + 2.4 * s);
    physics.addBox(Math.min(fA.x, fB.x), Math.max(fA.x, fB.x), Math.min(fA.z, fB.z), Math.max(fA.z, fB.z), H);

  }

  const { map, bump } = stoneTextures();
  const mesh = new THREE.Mesh(g.build(), new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 2.2, vertexColors: true, roughness: 0.93 }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  scene.add(new THREE.Mesh(glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true })));
  sprites.forEach((sp) => scene.add(sp));
  return {
    top: H,
    update(dt, time) {
      sprites.forEach((sp, i) => { sp.material.opacity = sp.userData.base * (0.75 + 0.25 * Math.sin(time * 2 + i)); });
    },
  };
}
